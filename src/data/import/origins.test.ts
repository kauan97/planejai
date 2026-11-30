import { describe, expect, it } from "vitest";
import { buildOrigins, nearbyAirports, parseAirports, parseCoords, parseCsv, parsePopulation } from "./origins";

const CSV = `"id","ident","type","name","latitude_deg","longitude_deg","elevation_ft","continent","iso_country","iso_region","municipality","scheduled_service","icao_code","iata_code","gps_code","local_code","home_link","wikipedia_link","keywords"
1,"SBFL","large_airport","Hercílio Luz International Airport",-27.6702,-48.5525,16,"SA","BR","BR-SC","Florianópolis","yes","SBFL","FLN","SBFL",,,,
2,"SBLJ","medium_airport","Lages Airport",-27.7821,-50.2815,3076,"SA","BR","BR-SC","Lages","yes","SBLJ","LAJ","SBLJ",,,,
3,"SSXX","small_airport","Pista, ""Fazenda""",-27.0,-49.0,0,"SA","BR","BR-SC","Algum lugar","no",,"XXX",,,,,
4,"SAEZ","large_airport","Ezeiza",-34.8222,-58.5358,67,"SA","AR","AR-B","Ezeiza","yes","SAEZ","EZE","SAEZ",,,,`;

describe("origins import", () => {
  it("parses quoted CSV and keeps only airports with scheduled flights and IATA", () => {
    expect(parseCsv('a,b\n"x, ""y""",2\n')).toEqual([{ a: 'x, "y"', b: "2" }]);
    expect(parseAirports(CSV).map((a) => a.iata)).toEqual(["EZE", "FLN", "LAJ"]);
  });

  it("lists the airports of the same country within range, nearest first", () => {
    const airports = parseAirports(CSV);
    expect(nearbyAirports({ lat: -27.8, lng: -50.3 }, "BR", airports)).toEqual([
      { iata: "LAJ", km: 3 },
      { iata: "FLN", km: 173 },
    ]);
    expect(nearbyAirports({ lat: -27.6, lng: -48.6 }, "BR", airports).map((a) => a.iata)).toEqual(["FLN", "LAJ"]);
    expect(nearbyAirports({ lat: -30, lng: -55 }, "AR", airports)).toEqual([]); // Ezeiza is ~470 km away
  });

  it("reads coordinates deterministically and population of the period", () => {
    const coords = parseCoords({
      results: {
        bindings: [
          { item: { value: "http://www.wikidata.org/entity/Q2" }, code: { value: "4209300" }, coord: { value: "Point(-50.3 -27.8)" } },
          { item: { value: "http://www.wikidata.org/entity/Q1" }, code: { value: "4209300" }, coord: { value: "Point(-50.32 -27.81)" } },
          { item: { value: "http://www.wikidata.org/entity/Q3" }, code: { value: "4205407" }, coord: { value: "Point(10 50)" } }, // outside Brazil
        ],
      },
    });
    expect(coords.get("4209300")).toEqual({ lat: -27.81, lng: -50.32 });
    expect(coords.has("4205407")).toBe(false);
    const pop = parsePopulation([{ resultados: [{ series: [{ localidade: { id: "4209300" }, serie: { "2026": "173278" } }] }] }], "2026");
    expect(pop.get("4209300")).toBe(173278);
  });

  it("fails listing the municipalities without coordinates, unless overridden", () => {
    const base = {
      municipios: [{ "municipio-id": 4209300, "municipio-nome": "Lages", "UF-sigla": "SC" }],
      population: new Map<string, number>(),
      coords: new Map(),
      foreign: new Map(),
      airports: parseAirports(CSV),
    };
    expect(() => buildOrigins({ ...base, overrides: {} })).toThrow(/4209300 Lages/);
    // Foreign cities missing from the (empty) Wikidata answer fail next, after the municipalities pass.
    expect(() => buildOrigins({ ...base, overrides: { "4209300": { lat: -27.81, lng: -50.32 } } })).toThrow(/exterior/);
  });
});
