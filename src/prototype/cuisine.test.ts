import { describe, expect, it } from "vitest";
import { buildItinerary, buildVersions, cuisineIs, cuisineOptions } from "./engine";
import { DEFAULTS } from "./query";
import type { TripParams } from "./params";
import { understand } from "./understand";

/** "O que vocês gostam de comer" (tech lead, 09/12/2026): a taste for dinner, never a promise. */
describe("food preferences", () => {
  const T = (patch: Partial<TripParams>): TripParams => ({ ...DEFAULTS, destino: "florianopolis", dias: 4, mes: 3, adultos: 2, criancas: [], ...patch }) as TripParams;
  const itinerary = (t: TripParams) => buildItinerary(t, buildVersions(t)[0]!, { today: "2026-12-09" });
  const meals = (t: TripParams) => itinerary(t).days.flatMap((d, day) => d.stops.filter((s) => s.role === "meal").map((s) => ({ ...s, day })));

  it("Floripa offers the kinds it has places for; Urubici, with almost none, offers fewer", () => {
    const floripa = cuisineOptions(T({}));
    expect(floripa).toEqual(expect.arrayContaining(["japanese", "pizza_pasta", "seafood"]));
    expect(cuisineOptions(T({ destino: "urubici" })).length).toBeLessThan(floripa.length);
  });

  it("a liked kind takes one dinner a day at most, on at most half of the nights, and says why", () => {
    const t = T({ cozinha: ["japanese"] });
    const asked = meals(t).filter((m) => cuisineIs(m.place, "japanese") && m.why[0] === "Vocês pediram japonês");
    expect(asked.length).toBeGreaterThan(0);
    expect(asked.length).toBeLessThanOrEqual(Math.ceil(4 / 2));
    expect(new Set(asked.map((m) => m.day)).size).toBe(asked.length);
    expect(asked.every((m) => m.slot === "dinner")).toBe(true);
    // No lunch is pulled by the taste.
    expect(meals(t).some((m) => m.slot === "lunch" && m.why[0] === "Vocês pediram japonês")).toBe(false);
  });

  it("a skipped kind never comes when there is another option, and day 1 says to check the menu", () => {
    const base = meals(T({})).filter((m) => cuisineIs(m.place, "seafood")).length;
    expect(base).toBeGreaterThan(0); // Floripa's signature dish: the default trip has some
    const t = T({ semcozinha: ["seafood"] });
    expect(meals(t).filter((m) => cuisineIs(m.place, "seafood"))).toHaveLength(0);
    expect(itinerary(t).days[0]!.tips.join(" ")).toMatch(/Confira o cardápio/);
  });

  it("no place of that kind near the dinner: said once, never invented", () => {
    const t = T({ destino: "urubici", mes: 6, cozinha: ["japanese"] });
    const notes = meals(t).flatMap((m) => m.notes).filter((n) => /Não temos nenhum lugar de japonês confirmado perto daqui/.test(n));
    expect(notes.length).toBeLessThanOrEqual(1);
    expect(meals(t).some((m) => m.why[0] === "Vocês pediram japonês" && !cuisineIs(m.place, "japanese"))).toBe(false);
  });

  it("'Conte sua viagem' reads tastes and things to skip, a negation only within its clause", () => {
    const u = understand("Somos 2, 4 dias em Floripa. Amamos sushi e pizza, mas sem frutos do mar porque tenho alergia a camarão.");
    expect(u.trip.cozinha).toEqual(["japanese", "pizza_pasta"]);
    expect(u.trip.semcozinha).toEqual(["seafood"]);
    const v = understand("Não tem problema, adoramos churrasco e hambúrguer");
    expect(v.trip.cozinha).toEqual(["steak_house", "burger"]);
    expect(v.trip.semcozinha).toBeUndefined();
    // "Massa" alone is slang for "great", not pasta.
    expect(understand("a viagem vai ser massa, 3 dias em Bombinhas").trip.cozinha).toBeUndefined();
  });
});

describe("food questions in Personalizar", () => {
  it("a kind marked as liked is not offered to skip, and the other way round", async () => {
    const { tuneQuiz } = await import("./quiz");
    const ctx = { ...DEFAULTS, dias: 4, cuisines: ["japanese", "seafood", "pizza_pasta"] as const, cozinha: ["japanese"] as const, semcozinha: ["seafood"] as const };
    const screens = tuneQuiz("florianopolis", "pt", { ...ctx, cuisines: [...ctx.cuisines], cozinha: [...ctx.cozinha], semcozinha: [...ctx.semcozinha] });
    const liked = screens.find((q) => q.key === "cozinha")!.options.map((o) => o.value);
    const skipped = screens.find((q) => q.key === "semcozinha")!.options.map((o) => o.value);
    expect(liked).toEqual(["japanese", "pizza_pasta"]);
    expect(skipped).toEqual(["pizza_pasta", "seafood"]);
  });
});
