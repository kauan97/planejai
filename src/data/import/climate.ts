/**
 * Historical climate per region, imported offline (03/12/2026: replaced Open-Meteo, whose free API is
 * non-commercial). Both sources allow commercial use with credit:
 * - air (temperature, rain, wind): NASA POWER daily point data (MERRA-2 / GPM IMERG), public;
 * - sea surface temperature: NOAA OISST v2.1 monthly long-term mean 1991–2020 (NOAA PSL), public domain.
 * NASA POWER is a ~50 km grid at the cell's mean altitude: in the mountains (site above MOUNTAIN_M) the
 * temperatures are moved to the site's real altitude (SRTM via OpenTopoData, public domain) with the
 * standard lapse rate. On the coast the cell's altitude says little (land and sea mixed), so no correction.
 */
import type { ClimateMonth, RegionId } from "../schemas";
import { round } from "./geo";
import { fetchJson, type Fetcher } from "./http";

export const POWER_URL = "https://power.larc.nasa.gov/api/temporal/daily/point";
export const OISST_LTM_URL = "https://psl.noaa.gov/thredds/dodsC/Datasets/noaa.oisst.v2.highres/sst.mon.ltm.1991-2020.nc";
export const SEA_PERIOD = { from: "1991-01-01", to: "2020-12-31" } as const;
export const RAINY_DAY_MM = 1;
export const ELEVATION_URL = "https://api.opentopodata.org/v1/srtm90m";
/** Standard environmental lapse rate, °C per metre. */
export const LAPSE_C_PER_M = 0.0065;
/** Sites above this altitude get the lapse-rate correction (serra); below it, the cell value as is. */
export const MOUNTAIN_M = 400;

/** One value per day, in date order (nulls for missing days). */
export type ArchiveDaily = {
  time: string[];
  temperature_2m_max: (number | null)[];
  temperature_2m_min: (number | null)[];
  precipitation_sum: (number | null)[];
  wind_direction_10m_dominant: (number | null)[];
  wind_speed_10m_max: (number | null)[];
};

type PowerParam = "T2M_MAX" | "T2M_MIN" | "PRECTOTCORR" | "WD10M" | "WS10M_MAX";
export type PowerResponse = { properties: { parameter: Record<PowerParam, Record<string, number>> }; header?: { fill_value?: number }; geometry?: { coordinates: [number, number, number] } };
export type ElevationResponse = { results: { elevation: number | null }[] };

/** °C to add to the cell's temperatures for a site at `siteM` (only in the mountains); 0 on the coast. */
export function lapseCorrection(cellM: number | null, siteM: number | null): number {
  if (cellM === null || siteM === null || siteM < MOUNTAIN_M) return 0;
  return round((cellM - siteM) * LAPSE_C_PER_M, 1);
}

export const elevationUrl = (at: { lat: number; lng: number }) => `${ELEVATION_URL}?locations=${at.lat},${at.lng}`;

const COMPASS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;

/** Circular mean of directions in degrees, as an 8-point compass direction. */
export function meanDirection(degrees: number[]): (typeof COMPASS)[number] {
  const rad = Math.PI / 180;
  const x = degrees.reduce((sum, d) => sum + Math.cos(d * rad), 0);
  const y = degrees.reduce((sum, d) => sum + Math.sin(d * rad), 0);
  const mean = ((Math.atan2(y, x) / rad) % 360 + 360) % 360;
  return COMPASS[Math.round(mean / 45) % 8]!;
}

const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;

type MonthAirStats = Omit<ClimateMonth, "region" | "sea_temp_c" | "period" | "sea_period" | "sources">;

/** Days of a leap year as "MM-DD", in calendar order (Feb 29 included). */
const CALENDAR = Array.from({ length: 366 }, (_, i) => new Date(Date.UTC(2024, 0, 1 + i)).toISOString().slice(5, 10));
export const RAIN_SMOOTHING_DAYS = 3;

/**
 * Share of years with rain >= RAINY_DAY_MM on each calendar day, smoothed over ±RAIN_SMOOTHING_DAYS
 * (circular, so Dec 31 sees Jan 1). Ten years per day is noisy; the window keeps it readable.
 */
export function rainChanceByDay(daily: ArchiveDaily): Map<string, number> {
  const counts = new Map<string, { rainy: number; total: number }>();
  daily.time.forEach((date, i) => {
    const mm = daily.precipitation_sum[i];
    if (mm === null || mm === undefined) return;
    const c = counts.get(date.slice(5, 10)) ?? { rainy: 0, total: 0 };
    c.total += 1;
    if (mm >= RAINY_DAY_MM) c.rainy += 1;
    counts.set(date.slice(5, 10), c);
  });
  const result = new Map<string, number>();
  CALENDAR.forEach((day, i) => {
    let rainy = 0;
    let total = 0;
    for (let d = -RAIN_SMOOTHING_DAYS; d <= RAIN_SMOOTHING_DAYS; d++) {
      const c = counts.get(CALENDAR[(i + d + CALENDAR.length) % CALENDAR.length]!);
      if (c) {
        rainy += c.rainy;
        total += c.total;
      }
    }
    if (total) result.set(day, round(rainy / total, 2));
  });
  return result;
}

/**
 * Monthly averages over all years in the series. Precipitation and rainy days are summed per
 * (year, month) first and then averaged across years; the rest is a plain mean of daily values.
 */
export function aggregateAir(daily: ArchiveDaily): MonthAirStats[] {
  type Bucket = { tmax: number[]; tmin: number[]; wdir: number[]; wspeed: number[]; perYear: Map<string, { mm: number; rainy: number }> };
  const buckets = new Map<number, Bucket>();
  const rainChance = rainChanceByDay(daily);

  daily.time.forEach((date, i) => {
    const month = Number(date.slice(5, 7));
    const year = date.slice(0, 4);
    const bucket = buckets.get(month) ?? { tmax: [], tmin: [], wdir: [], wspeed: [], perYear: new Map() };
    buckets.set(month, bucket);
    const push = (target: number[], value: number | null | undefined) => {
      if (value !== null && value !== undefined) target.push(value);
    };
    push(bucket.tmax, daily.temperature_2m_max[i]);
    push(bucket.tmin, daily.temperature_2m_min[i]);
    push(bucket.wdir, daily.wind_direction_10m_dominant[i]);
    push(bucket.wspeed, daily.wind_speed_10m_max[i]);
    const mm = daily.precipitation_sum[i];
    if (mm !== null && mm !== undefined) {
      const y = bucket.perYear.get(year) ?? { mm: 0, rainy: 0 };
      y.mm += mm;
      if (mm >= RAINY_DAY_MM) y.rainy += 1;
      bucket.perYear.set(year, y);
    }
  });

  return [...buckets.entries()]
    .sort(([a], [b]) => a - b)
    .flatMap(([month, b]) => {
      if (!b.tmax.length || !b.tmin.length || !b.wdir.length || !b.wspeed.length || !b.perYear.size) return [];
      const years = [...b.perYear.values()];
      const mm = String(month).padStart(2, "0");
      const known = CALENDAR.filter((d) => d.startsWith(mm)).map((d) => rainChance.get(d));
      const present = known.filter((v): v is number => v !== undefined);
      if (!present.length) return [];
      // Gaps only happen in partial series (tests, short imports): fill with the month's own mean.
      const byDay = known.map((v) => v ?? round(mean(present), 2));
      return [
        {
          month,
          temp_max_c: round(mean(b.tmax), 1),
          temp_min_c: round(mean(b.tmin), 1),
          precipitation_mm: round(mean(years.map((y) => y.mm)), 0),
          rainy_days: round(mean(years.map((y) => y.rainy)), 1),
          wind_from: meanDirection(b.wdir),
          wind_speed_max_kmh: round(mean(b.wspeed), 0),
          rain_chance_by_day: byDay,
        },
      ];
    });
}

/** NASA POWER daily response as a daily series: fill values become null, wind m/s → km/h. */
export function fromPower(r: PowerResponse): ArchiveDaily {
  const fill = r.header?.fill_value ?? -999;
  const p = r.properties.parameter;
  const days = Object.keys(p.T2M_MAX).sort();
  const get = (param: PowerParam, day: string, scale = 1) => {
    const v = p[param][day];
    return v === undefined || v === fill || v <= -990 ? null : round(v * scale, 2);
  };
  return {
    time: days.map((d) => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`),
    temperature_2m_max: days.map((d) => get("T2M_MAX", d)),
    temperature_2m_min: days.map((d) => get("T2M_MIN", d)),
    precipitation_sum: days.map((d) => get("PRECTOTCORR", d)),
    wind_direction_10m_dominant: days.map((d) => get("WD10M", d)),
    wind_speed_10m_max: days.map((d) => get("WS10M_MAX", d, 3.6)),
  };
}

/** OISST 0.25° grid cell (centers at x.125/x.375/…) nearest to a point: index in the 720×1440 lat/lon arrays. */
export function oisstCell(at: { lat: number; lng: number }): { lat: number; lon: number } {
  const lon360 = (at.lng + 360) % 360;
  return { lat: Math.round((at.lat + 89.875) / 0.25), lon: Math.round((lon360 - 0.125) / 0.25) };
}

/** Monthly SST normals from the OPeNDAP ASCII answer ("[m][0], value" lines); missing (≥ 1e30) is dropped. */
export function parseOisstAscii(body: string): Map<number, number> {
  const months = new Map<number, number>();
  for (const line of body.split("\n")) {
    const m = line.match(/^\[(\d+)\]\[0\],\s*(-?[\d.eE+-]+)\s*$/);
    if (!m) continue;
    const v = Number(m[2]);
    if (Number.isFinite(v) && Math.abs(v) < 1e3) months.set(Number(m[1]) + 1, round(v, 1));
  }
  return months;
}

export type ClimateRequest = {
  region: RegionId;
  at: { lat: number; lng: number };
  /** null inland: no sea temperature. */
  sea: { lat: number; lng: number } | null;
  from: string;
  to: string;
};

export function powerUrl(r: Pick<ClimateRequest, "at" | "from" | "to">): string {
  return `${POWER_URL}?${new URLSearchParams({
    parameters: "T2M_MAX,T2M_MIN,PRECTOTCORR,WD10M,WS10M_MAX",
    community: "RE",
    longitude: String(r.at.lng),
    latitude: String(r.at.lat),
    start: r.from.replaceAll("-", ""),
    end: r.to.replaceAll("-", ""),
    format: "JSON",
    "time-standard": "LST",
  })}`;
}

export function oisstUrl(sea: { lat: number; lng: number }): string {
  const c = oisstCell(sea);
  return `${OISST_LTM_URL}.ascii?sst%5B0:11%5D%5B${c.lat}%5D%5B${c.lon}%5D`;
}

export async function fetchClimate(fetcher: Fetcher, r: ClimateRequest): Promise<ClimateMonth[]> {
  const air = await fetchJson<PowerResponse>(fetcher, powerUrl(r));
  const elevation = await fetchJson<ElevationResponse>(fetcher, elevationUrl(r.at));
  const siteM = elevation.data.results[0]?.elevation ?? null;
  const shift = lapseCorrection(air.data.geometry?.coordinates[2] ?? null, siteM);
  // OISST_OPTIONAL=1: when NOAA's THREDDS is down (503 for hours on 05/12/2026), import without the sea
  // temperature (null, never a guess) and fill it later with `data:climate -- --dest=<id>`.
  const sea = r.sea ? await fetcher(oisstUrl(r.sea)).catch((e: unknown) => {
    if (process.env.OISST_OPTIONAL !== "1") throw e;
    console.warn(`  ⚠ OISST indisponível para ${r.region}: temperatura do mar fica vazia`);
    return null;
  }) : null;
  const seaByMonth = sea ? parseOisstAscii(sea.body) : new Map<number, number>();
  if (r.sea && sea && seaByMonth.size !== 12) throw new Error(`OISST sem 12 meses para ${r.region} (célula em terra? ajuste seaPoint)`);
  const airSource = { type: "nasa_power" as const, ref: powerUrl(r), fetched_at: air.fetchedAt };
  const seaSource = r.sea && sea ? { type: "noaa" as const, ref: oisstUrl(r.sea), fetched_at: sea.fetchedAt } : null;

  const altitudeSource = shift !== 0 ? [{ type: "srtm" as const, ref: elevationUrl(r.at), fetched_at: elevation.fetchedAt }] : [];
  return aggregateAir(fromPower(air.data)).map((stats) => {
    const seaTemp = seaByMonth.get(stats.month) ?? null;
    return {
      region: r.region,
      ...stats,
      temp_max_c: round(stats.temp_max_c + shift, 1),
      temp_min_c: round(stats.temp_min_c + shift, 1),
      sea_temp_c: seaTemp,
      period: { from: r.from, to: r.to },
      sea_period: seaTemp === null ? null : { ...SEA_PERIOD },
      sources: [airSource, ...(seaTemp !== null && seaSource ? [seaSource] : []), ...altitudeSource],
    };
  });
}
