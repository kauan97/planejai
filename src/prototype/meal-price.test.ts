import { beforeAll, describe, expect, it } from "vitest";
import { MealPrice } from "../data/schemas";
import { buildItinerary, buildVersions, catalogOf, itineraryCosts, mealRange, placeById, placePrice } from "./engine";
import { es } from "./text/es";
import { pt } from "./text/pt";
import type { TripParams } from "./params";
import { DEFAULTS } from "./query";
import type { Category } from "./trip";

const trip = (over: Partial<TripParams>): TripParams => ({ ...DEFAULTS, ...over });
const CITIES = ["florianopolis", "urubici", "bombinhas", "balneario-camboriu", "blumenau", "garopaba"] as const;
const CATEGORIES: Category[] = ["mochileiro", "economico", "conforto", "luxo"];
const house = (tags: Record<string, string>) => ({ kind: "restaurant", id: "sem-rascunho", name: "Restaurante X", tags }) as never;

describe("one price per house (docs/desenho-preco-restaurantes.md)", () => {
  beforeAll(() => void buildVersions(trip({})));

  it.each(CITIES)("%s: a meal or a drink costs the same in the four categories", (city) => {
    buildVersions(trip({ destino: city })); // the city the drafts are read from
    const houses = catalogOf(city).filter((p) => p.kind === "restaurant" || p.kind === "bar").map((p) => placeById(city, p.id)!);
    expect(houses.length).toBeGreaterThan(10);
    for (const p of houses) {
      const [first, ...rest] = CATEGORIES.map((c) => JSON.stringify(placePrice(p, c)));
      for (const other of rest) expect(other, p.name).toBe(first);
    }
  });

  it("the menu wins over the estimate, exactly as measured, and goes back to it after 12 months", () => {
    const own = house({ cuisine: "seafood", "roteirosc:price": "128-138|main_dish|menu|2026-12-29" });
    const guess = placePrice(house({ cuisine: "seafood" }), "conforto");
    expect(placePrice(own, "economico", "pt", "2027-12-28")).toEqual({
      kind: "range", min: 128, max: 138, unit: "por pessoa", example: false, source: { basis: "main_dish", origin: "menu", date: "2026-12-29" },
    });
    expect(placePrice(own, "economico", "pt", "2027-12-29")).toEqual(guess);
    expect(guess).toMatchObject({ example: true, unit: "por pessoa (estimativa)" });
  });

  it("a malformed tag never becomes a price", () => {
    expect(mealRange(house({ "roteirosc:price": "abc" }))).toEqual(mealRange(house({})));
  });

  it("says what it covers, where it comes from and when, in both languages", () => {
    const source = { basis: "main_dish", origin: "menu", date: "2026-12-29" } as const;
    expect(pt.price.source(source)).toBe("Prato principal, sem bebida. Cardápio da casa, dez/2026.");
    expect(es.price.source(source)).toBe("Plato principal, sin bebida. Carta de la casa, dic/2026.");
    expect(pt.price.sourceShort(source)).toBe("(cardápio da casa, dez/2026)");
  });

  it("the schema refuses a price without a source or a date, upside down, or from an unnamed origin", () => {
    const ok = { id: "casa", range: { min: 50, max: 90, currency: "BRL" }, basis: "main_dish", sources: [{ type: "manual", ref: "https://casa.com.br/cardapio", fetched_at: "2026-12-29" }], measured_at: "2026-12-29" };
    expect(MealPrice.safeParse(ok).success).toBe(true);
    expect(MealPrice.safeParse({ ...ok, sources: [] }).success).toBe(false);
    expect(MealPrice.safeParse({ ...ok, measured_at: undefined }).success).toBe(false);
    expect(MealPrice.safeParse({ ...ok, range: { min: 90, max: 50 } }).success).toBe(false);
    expect(MealPrice.safeParse({ ...ok, sources: [{ type: "manual", ref: "me disseram", fetched_at: "2026-12-29" }] }).success).toBe(false);
    expect(MealPrice.safeParse({ ...ok, sources: [{ type: "owner", ref: "informado pelo estabelecimento", fetched_at: "2026-12-29" }] }).success).toBe(true);
  });

  it.each(CITIES)("%s: a cheap trip eats, on average, in cheaper houses than a comfortable one", (city) => {
    const average = (categoria: Category) => {
      const prices = [3, 5, 7].flatMap((dias) =>
        [[], [6]].flatMap((criancas) => {
          const t = trip({ destino: city, dias, mes: 3, de: "3550308", chegada: "own_car", categoria, criancas });
          const v = buildVersions(t)[0]!;
          return buildItinerary(t, v, { today: "2026-12-29" }).days.flatMap((d) => d.stops).filter((s) => s.role === "meal").map((s) => mealRange(s.place)).map((r) => (r.min + r.max) / 2);
        }),
      );
      return prices.reduce((a, b) => a + b, 0) / prices.length;
    };
    expect(average("economico")).toBeLessThan(average("conforto"));
  });

  it("the suggestion card and the opened itinerary agree on a cheap trip", () => {
    for (const destino of ["florianopolis", "balneario-camboriu", "bombinhas"] as const)
      for (const categoria of ["mochileiro", "economico"] as const) {
        const t = trip({ destino, categoria, dias: 5 });
        const v = buildVersions(t)[0]!;
        const total = itineraryCosts(t, buildItinerary(t, v, { today: "2026-12-29" })).total;
        expect(total / v.costs.total, `${destino} ${categoria}`).toBeGreaterThan(0.85);
        expect(total / v.costs.total, `${destino} ${categoria}`).toBeLessThan(1.12);
      }
  });
});
