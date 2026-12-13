/** The itinerary's estimate follows its stops (tech lead, 04/12/2026: swapping attractions changed nothing). */
import { describe, expect, it } from "vitest";
import { buildItinerary, buildVersions, itineraryCosts, placePrice, type Itinerary, type Stop } from "./engine";
import { destinationData } from "./registry";
import { EXAMPLE_PRICES } from "./prices";
import type { TripParams } from "./params";
import { DEFAULTS } from "./query";

const FLORIPA = { ...DEFAULTS, destino: "florianopolis", dias: 4, mes: 3, adultos: 2, criancas: [] } as TripParams;
const build = (t: TripParams) => buildItinerary(t, buildVersions(t)[0]!, { today: "2026-11-09" });
const total = (t: TripParams, it: Itinerary) => itineraryCosts(t, it).total;
const line = (t: TripParams, it: Itinerary, key: string) => itineraryCosts(t, it).lines.find((l) => l.key === key)?.value ?? 0;

/** The itinerary with one stop replaced (what a swap or "Adicionar" produces). */
function withStop(it: Itinerary, pick: (s: Stop) => boolean, place: Stop["place"] | null): Itinerary {
  let done = false;
  return {
    ...it,
    days: it.days.map((d) => ({
      ...d,
      stops: d.stops.flatMap((s) => {
        if (done || !pick(s)) return [s];
        done = true;
        return place ? [{ ...s, place }] : [];
      }),
    })),
  };
}

describe("itineraryCosts", () => {
  const it0 = build(FLORIPA);
  const cat = it0.version.category;
  const attractions = destinationData("florianopolis").places.attraction;
  const paid = attractions.find((p) => placePrice(p, cat).kind === "range")!;
  const restaurants = destinationData("florianopolis").places.restaurant;
  const cafe = restaurants.find((p) => /bakery|coffee_shop/.test(p.tags.cuisine ?? "") || p.tags.amenity === "cafe");
  const sushi = restaurants.find((p) => /japanese|sushi/.test(p.tags.cuisine ?? ""));

  it("a free stop swapped for a paid attraction raises the total", () => {
    const free = (s: Stop) => s.role !== "meal" && s.role !== "night" && placePrice(s.place, cat).kind === "free";
    expect(it0.days.some((d) => d.stops.some(free))).toBe(true);
    expect(total(FLORIPA, withStop(it0, free, paid))).toBeGreaterThan(total(FLORIPA, it0));
  });

  it("freeing a paid stop lowers the total", () => {
    const withPaid = withStop(it0, (s) => s.role !== "meal" && s.role !== "night", paid);
    const freed = withStop(withPaid, (s) => s.place.id === paid.id, null);
    expect(total(FLORIPA, freed)).toBeLessThan(total(FLORIPA, withPaid));
  });

  it("meals follow the restaurant (sushi > café); a freed meal keeps the default", () => {
    const meal = (s: Stop) => s.role === "meal";
    if (sushi && cafe) expect(line(FLORIPA, withStop(it0, meal, sushi), "meals")).toBeGreaterThan(line(FLORIPA, withStop(it0, meal, cafe), "meals"));
    // No meal planned at all: the daily base is still there (people eat anyway), never zero.
    const noMeals = { ...it0, days: it0.days.map((d) => ({ ...d, stops: d.stops.filter((x) => x.role !== "meal") })) };
    expect(line(FLORIPA, noMeals, "meals")).toBe(Math.round((EXAMPLE_PRICES.mealsPerPersonDay[cat] * 2 * FLORIPA.dias) / 10) * 10);
  });

  it("a theme park never gets an invented price: it counts as 'a confirmar'", () => {
    const bc = { ...DEFAULTS, destino: "balneario-camboriu", dias: 4, mes: 3, quero: ["beto-carrero-world"] } as TripParams;
    const it = build(bc);
    if (it.days.some((d) => d.stops.some((s) => s.place.id === "beto-carrero-world"))) expect(itineraryCosts(bc, it).toConfirm).toBeGreaterThan(0);
  });

  it("a trail is usually free: it is not listed as something to price", () => {
    const t = { ...FLORIPA, lugares: ["nature"], dias: 6 } as TripParams;
    const it1 = build(t);
    const trails = it1.days.flatMap((d) => d.stops).filter((s) => s.place.kind === "trail");
    expect(trails.length).toBeGreaterThan(0);
    for (const s of trails) if (placePrice(s.place, "conforto").kind === "check") expect(itineraryCosts(t, it1).unpriced).not.toContain(s.place.name);
  });

  it("own lodging removes the lodging line; arrival and local transport come from the version", () => {
    const own = { ...it0, ownLodging: destinationData("florianopolis").places.lodging[0]! };
    expect(itineraryCosts(FLORIPA, own).lines.some((l) => l.key === "lodging")).toBe(false);
    for (const key of ["arrival", "local"]) expect(line(FLORIPA, it0, key)).toBe(it0.version.costs.lines.find((l) => l.key === key)?.value ?? 0);
  });

  it("reserve is 10% and the per-person value divides the total", () => {
    const c = itineraryCosts(FLORIPA, it0);
    const subtotal = c.lines.reduce((s, l) => s + l.value, 0);
    expect(c.reserve).toBe(Math.round((subtotal * 0.1) / 10) * 10);
    expect(c.perPerson).toBe(Math.round(c.total / 2));
  });
});
