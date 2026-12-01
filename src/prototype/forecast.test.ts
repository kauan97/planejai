import { describe, expect, it } from "vitest";
import inmet from "./__fixtures__/inmet-avisos.json";
import met from "./__fixtures__/met-forecast.json";
import { alertsOn, forecastUrl, metSymbolCode, parseInmet, parseMet, weatherSummary, withinHorizon, type InmetResponse, type MetResponse } from "./forecast";

describe("forecast (real MET Norway response, 01/12/2026)", () => {
  const days = parseMet(met as MetResponse);

  it("makes one line per local day with temperatures, rain and a summary", () => {
    expect(days.size).toBeGreaterThanOrEqual(8);
    for (const d of days.values()) {
      expect(d.temp_max_c).toBeGreaterThanOrEqual(d.temp_min_c);
      expect(d.precipitation_mm).toBeGreaterThanOrEqual(0);
      expect(d.rain_chance).toBeNull();
      expect(d.summary).not.toBe("—");
    }
  });

  it("uses local dates (UTC−3) and drops a day with no daytime left", () => {
    // The series starts at 22:00Z = 19h local on 01/12: no 9h–18h symbol that day, so it starts on 02/12.
    expect(met.properties.timeseries[0]!.time).toBe("2026-12-01T22:00:00Z");
    expect([...days.keys()][0]).toBe("2026-12-02");
  });

  it("maps MET symbols onto the WMO groups", () => {
    expect(metSymbolCode("clearsky_day")).toBe(0);
    expect(metSymbolCode("partlycloudy_night")).toBe(2);
    expect(weatherSummary(metSymbolCode("heavyrain"))).toContain("Chuva");
    expect(weatherSummary(metSymbolCode("rainandthunder"))).toContain("Tempestade");
    expect(weatherSummary(metSymbolCode("fog"))).not.toBe(weatherSummary(0));
  });

  it("only asks for the forecast when the trip is within 9 days", () => {
    expect(withinHorizon(["2026-11-14"], "2026-11-06")).toBe(true); // day 9
    expect(withinHorizon(["2026-11-15"], "2026-11-06")).toBe(false);
  });

  it("asks our route with rounded coordinates (shared cache)", () => {
    expect(forecastUrl("florianopolis", { lat: -27.5954, lng: -48.548 })).toBe("/api/tempo?destino=florianopolis&lat=-27.60&lng=-48.55");
  });
});

describe("official warnings (real INMET list, 01/12/2026)", () => {
  const alerts = parseInmet(inmet as InmetResponse, ["4205407"], "2026-12-01");

  it("keeps only the warnings for the destination's town", () => {
    expect(alerts.length).toBe(3);
    expect(alerts.map((a) => a.title)).toContain("Ventos Costeiros");
    expect(parseInmet(inmet as InmetResponse, ["0000000"], "2026-12-01")).toEqual([]);
  });

  it("drops warnings that ended before today and matches them to days", () => {
    expect(parseInmet(inmet as InmetResponse, ["4205407"], "2026-12-03").map((a) => a.title)).toEqual(["Ventos Costeiros"]);
    expect(alertsOn(alerts, "2026-12-02").length).toBe(2);
    expect(alertsOn(alerts, "2026-12-05")).toEqual([]);
  });
});
