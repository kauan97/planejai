import { describe, expect, it } from "vitest";
import archiveFixture from "./__fixtures__/open-meteo-archive.json";
import { aggregateAir, aggregateSea, archiveUrl, meanDirection, rainChanceByDay, type ArchiveDaily } from "./open-meteo";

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

  it("aggregates a real Open-Meteo response (62 days of 2016: Jan, leap Feb and 2 days of Mar)", () => {
    const stats = aggregateAir((archiveFixture as { daily: ArchiveDaily }).daily);
    expect(stats.map((s) => s.month)).toEqual([1, 2, 3]);
    for (const s of stats) {
      expect(s.temp_max_c).toBeGreaterThan(s.temp_min_c);
      expect(s.temp_max_c).toBeGreaterThan(20); // summer in Florianópolis
      expect(s.temp_max_c).toBeLessThan(35);
    }
  });
});

describe("aggregateSea", () => {
  it("averages per month and skips days without data", () => {
    const sea = aggregateSea({
      daily: { time: ["2023-01-01", "2023-01-02", "2023-02-01"], sea_surface_temperature_mean: [24, 26, null] },
    });
    expect([...sea.entries()]).toEqual([[1, 25]]);
  });
});

describe("archiveUrl", () => {
  it("asks for daily values in the destination timezone", () => {
    const url = new URL(archiveUrl({ at: { lat: -27.6, lng: -48.5 }, timezone: "America/Sao_Paulo", from: "2016-01-01", to: "2025-12-31" }));
    expect(url.searchParams.get("timezone")).toBe("America/Sao_Paulo");
    expect(url.searchParams.get("daily")).toContain("wind_direction_10m_dominant");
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
