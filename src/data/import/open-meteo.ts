import type { ClimateMonth, RegionId } from "../schemas";
import { round } from "./geo";
import { fetchJson, type Fetcher } from "./http";

export const ARCHIVE_URL = "https://archive-api.open-meteo.com/v1/archive";
export const MARINE_URL = "https://marine-api.open-meteo.com/v1/marine";
export const RAINY_DAY_MM = 1;

export type ArchiveDaily = {
  time: string[];
  temperature_2m_max: (number | null)[];
  temperature_2m_min: (number | null)[];
  precipitation_sum: (number | null)[];
  wind_direction_10m_dominant: (number | null)[];
  wind_speed_10m_max: (number | null)[];
};
export type ArchiveResponse = { daily: ArchiveDaily };
export type MarineResponse = { daily: { time: string[]; sea_surface_temperature_mean: (number | null)[] } };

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
const present = (values: (number | null)[]): number[] => values.filter((v): v is number => v !== null);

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

/** Mean sea surface temperature per month; months without data are absent from the map. */
export function aggregateSea(marine: MarineResponse): Map<number, number> {
  const byMonth = new Map<number, number[]>();
  marine.daily.time.forEach((date, i) => {
    const value = marine.daily.sea_surface_temperature_mean[i];
    if (value === null || value === undefined) return;
    const month = Number(date.slice(5, 7));
    byMonth.set(month, [...(byMonth.get(month) ?? []), value]);
  });
  return new Map([...byMonth.entries()].map(([month, values]) => [month, round(mean(present(values)), 1)]));
}

export type ClimateRequest = {
  region: RegionId;
  at: { lat: number; lng: number };
  /** null inland: no sea temperature. */
  sea: { lat: number; lng: number } | null;
  timezone: string;
  from: string;
  to: string;
  seaFrom: string;
};

export function archiveUrl(r: Pick<ClimateRequest, "at" | "timezone" | "from" | "to">): string {
  return `${ARCHIVE_URL}?${new URLSearchParams({
    latitude: String(r.at.lat),
    longitude: String(r.at.lng),
    start_date: r.from,
    end_date: r.to,
    daily: "temperature_2m_max,temperature_2m_min,precipitation_sum,wind_direction_10m_dominant,wind_speed_10m_max",
    timezone: r.timezone,
  })}`;
}

export function marineUrl(r: Pick<ClimateRequest, "timezone" | "seaFrom" | "to"> & { sea: { lat: number; lng: number } }): string {
  return `${MARINE_URL}?${new URLSearchParams({
    latitude: String(r.sea.lat),
    longitude: String(r.sea.lng),
    start_date: r.seaFrom,
    end_date: r.to,
    daily: "sea_surface_temperature_mean",
    timezone: r.timezone,
  })}`;
}

export async function fetchClimate(fetcher: Fetcher, r: ClimateRequest): Promise<ClimateMonth[]> {
  const air = await fetchJson<ArchiveResponse>(fetcher, archiveUrl(r));
  const seaPoint = r.sea;
  const sea = seaPoint ? await fetchJson<MarineResponse>(fetcher, marineUrl({ ...r, sea: seaPoint })) : null;
  const seaByMonth = sea ? aggregateSea(sea.data) : new Map<number, number>();
  const airSource = { type: "open_meteo" as const, ref: archiveUrl(r), fetched_at: air.fetchedAt };
  const seaSource = seaPoint && sea ? { type: "open_meteo" as const, ref: marineUrl({ ...r, sea: seaPoint }), fetched_at: sea.fetchedAt } : null;

  return aggregateAir(air.data.daily).map((stats) => {
    const seaTemp = seaByMonth.get(stats.month) ?? null;
    return {
      region: r.region,
      ...stats,
      sea_temp_c: seaTemp,
      period: { from: r.from, to: r.to },
      sea_period: seaTemp === null ? null : { from: r.seaFrom, to: r.to },
      sources: seaTemp === null || !seaSource ? [airSource] : [airSource, seaSource],
    };
  });
}
