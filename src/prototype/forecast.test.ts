import { describe, expect, it } from "vitest";
import fixture from "./__fixtures__/forecast.json";
import { forecastUrl, parseForecast, weatherSummary, withinHorizon } from "./forecast";

describe("forecast (real Open-Meteo response)", () => {
  it("parses 16 days with temperatures, rain chance and a summary", () => {
    const days = parseForecast(fixture as Parameters<typeof parseForecast>[0]);
    expect(days.size).toBe(16);
    const first = [...days.values()][0]!;
    expect(first.temp_max_c).toBeGreaterThanOrEqual(first.temp_min_c);
    expect(first.rain_chance === null || (first.rain_chance >= 0 && first.rain_chance <= 1)).toBe(true);
    expect(first.summary).not.toBe("—");
  });

  it("only asks for the forecast when the trip is within 16 days", () => {
    expect(withinHorizon(["2026-11-20", "2026-11-21"], "2026-11-06")).toBe(true);
    expect(withinHorizon(["2026-11-21"], "2026-11-06")).toBe(true); // day 16
    expect(withinHorizon(["2026-11-22"], "2026-11-06")).toBe(false);
    expect(withinHorizon(["2026-12-15"], "2026-11-06")).toBe(false);
  });

  it("groups WMO codes", () => {
    expect(weatherSummary(0)).toContain("limpo");
    expect(weatherSummary(63)).toContain("Chuva");
    expect(weatherSummary(95)).toContain("Tempestade");
  });

  it("builds a cache-friendly URL", () => {
    expect(forecastUrl({ lat: -27.67, lng: -48.5 }, "America/Sao_Paulo")).toContain("forecast_days=16");
  });
});
