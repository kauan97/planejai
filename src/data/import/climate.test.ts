import { describe, expect, it } from "vitest";
import powerFixture from "./__fixtures__/nasa-power-daily.json";
import { aggregateAir, fromPower, lapseCorrection, meanDirection, oisstCell, oisstUrl, parseOisstAscii, powerUrl, rainChanceByDay, type ArchiveDaily, type PowerResponse } from "./climate";

const day = (time: string, values: Partial<Record<keyof Omit<ArchiveDaily, "time">, number | null>> = {}) => ({
  time,
  temperature_2m_max: values.temperature_2m_max ?? 30,
  temperature_2m_min: values.temperature_2m_min ?? 20,
  precipitation_sum: values.precipitation_sum === undefined ? 0 : values.precipitation_sum,
  wind_direction_10m_dominant: values.wind_direction_10m_dominant ?? 45,
  wind_speed_10m_max: values.wind_speed_10m_max ?? 20,
});

function series(days: ReturnType<typeof day>[]): ArchiveDaily {
  return {
    time: days.map((d) => d.time),
    temperature_2m_max: days.map((d) => d.temperature_2m_max),
    temperature_2m_min: days.map((d) => d.temperature_2m_min),
    precipitation_sum: days.map((d) => d.precipitation_sum),
    wind_direction_10m_dominant: days.map((d) => d.wind_direction_10m_dominant),
    wind_speed_10m_max: days.map((d) => d.wind_speed_10m_max),
  };
}

describe("meanDirection", () => {
  it("averages around north correctly (350° and 10° is N, not S)", () => {
    expect(meanDirection([350, 10])).toBe("N");
  });

  it("maps to the 8-point compass", () => {
    expect(meanDirection([45])).toBe("NE");
    expect(meanDirection([180, 190])).toBe("S");
    expect(meanDirection([300])).toBe("NW");
  });
});

describe("aggregateAir", () => {
  it("sums rain per year and month before averaging across years", () => {
    const stats = aggregateAir(
      series([
        day("2020-01-01", { precipitation_sum: 10 }),
        day("2020-01-02", { precipitation_sum: 0.5 }),
        day("2021-01-01", { precipitation_sum: 30 }),
        day("2021-01-02", { precipitation_sum: 2 }),
      ]),
    );
    expect(stats).toHaveLength(1);
    expect(stats[0]).toMatchObject({ month: 1, precipitation_mm: 21, rainy_days: 1.5 }); // (10.5 + 32) / 2; (1 + 2) / 2
  });

  it("ignores nulls instead of treating them as zero", () => {
    const [jan] = aggregateAir(series([day("2020-01-01", { temperature_2m_max: 30 }), day("2020-01-02", { temperature_2m_max: null })]));
    expect(jan!.temp_max_c).toBe(30);
  });

  it("aggregates a real NASA POWER response (62 days of 2016: Jan, leap Feb and 2 days of Mar)", () => {
    const stats = aggregateAir(fromPower(powerFixture as PowerResponse));
    expect(stats.map((s) => s.month)).toEqual([1, 2, 3]);
    for (const s of stats) {
      expect(s.temp_max_c).toBeGreaterThan(s.temp_min_c);
      expect(s.temp_max_c).toBeGreaterThan(20); // summer in Florianópolis
      expect(s.temp_max_c).toBeLessThan(36);
    }
  });
});

describe("NASA POWER", () => {
  it("turns fill values into null, dates into ISO and wind m/s into km/h", () => {
    const daily = fromPower({
      header: { fill_value: -999 },
      properties: { parameter: { T2M_MAX: { "20250102": 30, "20250101": -999 }, T2M_MIN: { "20250101": 20, "20250102": 21 }, PRECTOTCORR: { "20250101": 2, "20250102": 0 }, WD10M: { "20250101": 90, "20250102": 180 }, WS10M_MAX: { "20250101": 5, "20250102": 10 } } },
    });
    expect(daily.time).toEqual(["2025-01-01", "2025-01-02"]);
    expect(daily.temperature_2m_max).toEqual([null, 30]);
    expect(daily.wind_speed_10m_max).toEqual([18, 36]);
  });

  it("asks for the daily parameters of the whole period, in local solar time", () => {
    const url = new URL(powerUrl({ at: { lat: -27.6, lng: -48.5 }, from: "2016-01-01", to: "2025-12-31" }));
    expect(url.searchParams.get("start")).toBe("20160101");
    expect(url.searchParams.get("parameters")).toContain("PRECTOTCORR");
    expect(url.searchParams.get("time-standard")).toBe("LST");
  });
});

describe("NOAA OISST", () => {
  it("picks the 0.25° cell around the sea point (Florianópolis: -27.625, 311.625)", () => {
    expect(oisstCell({ lat: -27.6, lng: -48.4 })).toEqual({ lat: 249, lon: 1246 });
    expect(oisstUrl({ lat: -27.6, lng: -48.4 })).toContain("sst%5B0:11%5D%5B249%5D%5B1246%5D");
  });

  it("reads the 12 monthly normals of the OPeNDAP ASCII answer and drops land (missing) cells", () => {
    const body = ["Dataset {", "} x;", "sst.sst[12][1][1]", "[0][0], 25.912", "[1][0], 26.5", "[2][0], -9.96921E36", "", "sst.time[12]", "-657073.0"].join("\n");
    expect([...parseOisstAscii(body)]).toEqual([[1, 25.9], [2, 26.5]]);
  });
});

describe("rainChanceByDay", () => {
  const rainSeries = (days: [string, number][]): ArchiveDaily => ({
    time: days.map(([d]) => d),
    temperature_2m_max: days.map(() => 25),
    temperature_2m_min: days.map(() => 18),
    precipitation_sum: days.map(([, mm]) => mm),
    wind_direction_10m_dominant: days.map(() => 90),
    wind_speed_10m_max: days.map(() => 20),
  });

  it("is the share of years with rain, smoothed over a ±3-day window that wraps the year", () => {
    const chance = rainChanceByDay(rainSeries([["2020-12-31", 5], ["2021-12-31", 0], ["2021-01-01", 0], ["2022-01-01", 0]]));
    expect(chance.get("12-31")).toBe(0.25); // 1 rainy out of 4 observations in the window
    expect(chance.get("01-02")).toBe(0.25);
    expect(chance.get("06-15")).toBeUndefined();
  });

  it("fills every day of the month in the aggregate", () => {
    const [jan] = aggregateAir(rainSeries([["2020-01-01", 3], ["2020-01-02", 0]]));
    expect(jan!.rain_chance_by_day).toHaveLength(31);
    expect(jan!.rain_chance_by_day[0]).toBe(0.5);
    expect(jan!.rain_chance_by_day[4]).toBe(0); // Jan 5 only sees Jan 2 (dry) in its window
    expect(jan!.rain_chance_by_day[30]).toBe(0.4); // gap filled with the mean of the known days
  });
});

describe("altitude correction (serra)", () => {
  it("moves mountain temperatures to the site's altitude with the standard lapse rate", () => {
    expect(lapseCorrection(738, 901)).toBe(-1.1); // Urubici centro
    expect(lapseCorrection(467, 1394)).toBe(-6); // Rio do Rastro viewpoint
  });

  it("leaves the coast alone (mixed land and sea cell) and missing data", () => {
    expect(lapseCorrection(210, 63)).toBe(0);
    expect(lapseCorrection(null, 900)).toBe(0);
    expect(lapseCorrection(700, null)).toBe(0);
  });
});
