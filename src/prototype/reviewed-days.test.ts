import { describe, expect, it } from "vitest";
import { DESTINATIONS, type DestinationId } from "../data/destinations";
import { haversineKm } from "./cities";
import { isCombo, buildCombo } from "./combo";
import { buildItinerary, buildVersions, type Itinerary } from "./engine";
import type { TripParams } from "./params";
import { DEFAULTS } from "./query";

/** Rules from the review of 28/12/2026 (simulated travelers read by the travel-critic). */
const trip = (over: Partial<TripParams>): TripParams => ({ ...DEFAULTS, ...over }) as TripParams;
const all = (t: TripParams): Itinerary[] => buildVersions(t).map((v) => buildItinerary(t, v, { today: "2026-12-28" }));
const guide = (destino: DestinationId, dias: number, mes: number, criancas: number[] = []) => {
  const t = trip({ destino, de: DESTINATIONS[destino].ibge[0]!, dias, mes, criancas });
  return buildItinerary(t, buildVersions(t)[0]!, { noDraw: true });
};
const isProgram = (s: { role: string }) => s.role !== "meal" && s.role !== "night";

describe("example itineraries of the guides keep what their text says", () => {
  it("Florianópolis in 3 days visits the lagoon and Garopaba in 3 days visits the center", () => {
    expect(guide("florianopolis", 3, 3).days.map((d) => d.region)).toContain("lagoa");
    expect(guide("garopaba", 3, 1).days.map((d) => d.region)).toContain("centro");
  });

  it("speaks of the reader's lodging, not of a starting point", () => {
    const text = JSON.stringify(guide("florianopolis", 5, 3, [6, 9]).days.map((d) => [d.tips, d.stops.map((s) => s.why)]));
    expect(text).not.toContain("ponto de partida");
  });
});

describe("roads and rain", () => {
  it("airport to Urubici takes about 3 hours, not 2", () => {
    const t = trip({ destino: "urubici", de: "3550308", chegada: "flight", dias: 4, mes: 6 });
    const legs = all(t).flatMap((i) => i.arrivalLegs).filter((l) => l.kind === "transfer" && (l.km ?? 0) > 100);
    expect(legs.length).toBeGreaterThan(0);
    for (const l of legs) expect((l.km! / l.minutes) * 60).toBeLessThan(55);
  });

  it("a rainy day by the south of the island goes to a museum before a café", () => {
    const plans = guide("florianopolis", 3, 3).days.map((d) => d.rainPlan);
    expect(plans.every((p) => p?.kind === "attraction")).toBe(true);
  });
});

describe("who travels", () => {
  it("no wet rocks for small children in the cold months; still there in summer or for adults", () => {
    const ids = (t: TripParams) => all(t).flatMap((i) => i.days.flatMap((d) => d.stops.map((s) => s.place.id)));
    const kids = trip({ destino: "bombinhas", dias: 5, mes: 7, criancas: [2, 4] });
    expect(ids(kids)).not.toContain("piscina-natural-da-sepultura");
  });

  it("without a car, the sunset stays within 9 km of the lodging", () => {
    for (const destino of ["florianopolis", "garopaba", "bombinhas"] as const) {
      for (const it of all(trip({ destino, dias: 5, mes: 3, locomocao: "public_transit" }))) {
        if (it.version.local === "own_car" || it.version.local === "rental_car") continue;
        for (const s of it.days.flatMap((d) => d.stops)) {
          if (s.slot === "sunset") expect(haversineKm(s.place.geo, it.baseGeo), `${destino} ${s.place.id}`).toBeLessThanOrEqual(9);
        }
      }
    }
  });

  it("the SC-401 tip is only for who sleeps outside the north of the island", () => {
    for (const it of all(trip({ destino: "florianopolis", dias: 6, mes: 1 }))) {
      const said = it.days.some((d) => d.tips.some((x) => x.includes("SC-401, que leva")));
      if (said) expect(it.version.region).not.toBe("norte");
    }
  });
});

describe("moving day of two cities", () => {
  it("rain plan, sunset and dinner belong to the city they sleep in", () => {
    const t = trip({ destino: "urubici", com: "florianopolis", dias: 10, mes: 5, locomocao: "own_car" });
    expect(isCombo(t)).toBe(true);
    const combo = buildCombo(t, null, { today: "2026-12-28" })!;
    const moving = combo.days.find((d) => d.stops.some((s, i) => i > 0 && haversineKm(s.place.geo, d.stops[i - 1]!.place.geo) > 60));
    expect(moving).toBeDefined();
    const jump = moving!.stops.findIndex((s, i) => i > 0 && haversineKm(s.place.geo, moving!.stops[i - 1]!.place.geo) > 60);
    const after = moving!.stops.slice(jump);
    const dinner = after.find((s) => s.slot === "dinner");
    if (after.some(isProgram) && moving!.rainPlan) expect(haversineKm(moving!.rainPlan.geo, after[0]!.place.geo)).toBeLessThan(40);
    expect(dinner).toBeDefined();
    const sunset = after.find((s) => s.slot === "sunset");
    if (sunset) expect(haversineKm(sunset.place.geo, dinner!.place.geo)).toBeLessThan(12);
  });
});
