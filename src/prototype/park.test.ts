import { describe, expect, it } from "vitest";
import { buildItinerary, buildVersions, placeById, placePrice, type Itinerary } from "./engine";
import type { TripParams } from "./params";
import { DEFAULTS } from "./query";

const PARK = "beto-carrero-world";
const build = (trip: TripParams, version = 0): Itinerary => buildItinerary(trip, buildVersions(trip)[version]!, { today: "2026-11-09" });
const parkStops = (it: Itinerary) => it.days.flatMap((d, i) => d.stops.filter((s) => s.fullDay).map((s) => ({ s, i, d })));
const BC = { ...DEFAULTS, destino: "balneario-camboriu", dias: 4, mes: 3 } as TripParams;

describe("park day (destinations.ts fullDay: Beto Carrero in the BC trip)", () => {
  it("gives a family one full park day, never the arrival or return day, with lunch inside", () => {
    const it = build({ ...BC, criancas: [6, 9] });
    const parks = parkStops(it);
    expect(parks).toHaveLength(1);
    const { s, i, d } = parks[0]!;
    expect(s.place.id).toBe(PARK);
    expect([s.start, s.end]).toEqual(["09:30", "17:00"]);
    expect(i).toBeGreaterThan(0);
    expect(i).toBeLessThan(it.days.length - 1);
    expect(d.stops.map((x) => x.slot).filter((x) => x === "lunch" || x === "afternoon" || x === "sunset")).toEqual([]);
    expect(d.tips.some((tip) => /site oficial/.test(tip))).toBe(true);
    expect(s.why[0]).toMatch(/Dia inteiro no parque/);
    expect(d.tips.some((tip) => /nem sempre abre/.test(tip))).toBe(true);
  });

  it("is not offered to a couple, but goes in when they ask for it", () => {
    expect(parkStops(build(BC))).toHaveLength(0);
    const asked = parkStops(build({ ...BC, quero: [PARK] }));
    expect(asked).toHaveLength(1);
    expect(asked[0]!.s.requested).toBe(true);
  });

  it("needs 3 days or more, and changes nothing elsewhere (Floripa has no park)", () => {
    expect(parkStops(build({ ...BC, dias: 2, criancas: [6] }))).toHaveLength(0);
    expect(parkStops(build({ ...DEFAULTS, destino: "florianopolis", dias: 4, mes: 3, criancas: [6] } as TripParams))).toHaveLength(0);
  });

  it("never shows an example price for the ticket", () => {
    build(BC); // loads the destination context
    const park = placeById("balneario-camboriu", PARK)!;
    expect(placePrice(park, "conforto")).toEqual({ kind: "check", label: "Ingresso: confira no site oficial" });
  });
});
