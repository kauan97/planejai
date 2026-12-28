import { describe, expect, it } from "vitest";
import { buildItinerary, buildVersions, partyNight, type Itinerary } from "./engine";
import type { TripParams } from "./params";
import { DEFAULTS } from "./query";
import { isBeerPlace, isRawHouse, isSimpleHouse, isWheatKitchen } from "./restrictions";
import { TEXT } from "./text";

const CITIES = ["florianopolis", "urubici", "bombinhas", "balneario-camboriu", "blumenau", "garopaba"];
const all = (trip: Partial<TripParams>): Itinerary[] =>
  CITIES.flatMap((destino) => {
    const t = { ...DEFAULTS, dias: 5, mes: 1, ...trip, destino } as TripParams;
    return buildVersions(t).map((v) => buildItinerary(t, v, { today: "2026-12-27" }));
  });
const stops = (its: Itinerary[]) => its.flatMap((i) => i.days.flatMap((d) => d.stops.map((s) => ({ ...s, date: d.date }))));
const X = TEXT.pt;
const place = (name: string, tags: Record<string, string> = {}) => ({ name, tags });

describe("what a name says about a restriction", () => {
  it("reads beer, wheat, raw and simple houses", () => {
    expect(isBeerPlace(place("Choperia do Zé"))).toBe(true);
    expect(isBeerPlace(place("Sushi Bar"))).toBe(false);
    expect(isWheatKitchen(place("Bella", { cuisine: "italian" }))).toBe(true);
    expect(isWheatKitchen(place("Peixaria", { cuisine: "seafood" }))).toBe(false);
    expect(isRawHouse(place("Ostradamus"))).toBe(true);
    expect(isSimpleHouse(place("Buffet da Vila"))).toBe(true);
  });
});

describe("restrictions in the itinerary (simulated users, 27/12/2026)", () => {
  it("no alcohol: no bar, choperia, brewery or winery, not even as a swap night", () => {
    const list = stops(all({ evitar: ["alcohol"], noite: ["party"], lugares: ["gastronomy", "culture"] }));
    expect(list.filter((s) => s.slot === "night" || isBeerPlace(s.place) || /brewery|winery/.test(s.place.tags["roteirosc:experience"] ?? "") || s.place.kind === "bar").map((s) => s.place.name)).toEqual([]);
  });

  it("no gluten: the warning opens the trip, every meal asks, and wheat houses are the exception", () => {
    const its = all({ restricoes: ["gluten_free"] });
    for (const i of its) expect(i.warnings.join("\n")).toContain(X.warnings.gluten);
    const meals = stops(its).filter((s) => s.role === "meal");
    for (const m of meals) expect(m.notes.join("\n")).toContain("glúten");
    expect(meals.filter((m) => isWheatKitchen(m.place)).length / meals.length).toBeLessThan(0.05);
  });

  it("pregnant: raw fish and choperias stay out of the meals", () => {
    const meals = stops(all({ gest: true })).filter((s) => s.role === "meal");
    expect(meals.filter((m) => isRawHouse(m.place) || isBeerPlace(m.place)).length / meals.length).toBeLessThan(0.05);
  });

  it("wheelchair: every stop says the access was not checked, the sand included", () => {
    for (const s of stops(all({ mobilidade: true }))) expect(s.notes).toContain(s.place.kind === "beach" ? X.notes.checkBeachAccess : X.notes.checkAccess);
  });

  it("party trip: the night out falls on a Friday or Saturday when the stay has one", () => {
    // 2027-01-05 is a Tuesday: seven days cover Friday the 8th and Saturday the 9th.
    const at = partyNight({ ...DEFAULTS, noite: ["party"] } as TripParams, 7, "2027-01-05");
    expect([3, 4]).toContain(at);
    expect(partyNight({ ...DEFAULTS, noite: ["party"] } as TripParams, 3, "2027-01-04")).toBeGreaterThanOrEqual(0);
  });
});
