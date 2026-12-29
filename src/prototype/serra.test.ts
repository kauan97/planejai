import { describe, expect, it } from "vitest";
import { DESTINATIONS } from "../data/destinations";
import { buildItinerary, buildVersions, townOf, townOfVersion, type Itinerary } from "./engine";
import { isOpenAt, parseOpeningHours } from "./hours";
import type { TripParams } from "./params";
import { DEFAULTS } from "./query";

/** Serra Catarinense: Urubici and São Joaquim, two bases ~1 h apart (docs/desenho-serra.md, 12/12/2026). */
const trip = (over: Partial<TripParams> = {}): TripParams => ({ ...DEFAULTS, destino: "urubici", de: "4106902", mes: 7, dias: 4, adultos: 2, chegada: "own_car", ...over });
const build = (t: TripParams, id?: string): Itinerary | null => {
  const versions = buildVersions(t);
  const v = id ? versions.find((x) => x.id === id) : versions[0];
  return v ? buildItinerary(t, v, { today: "2026-12-12" }) : null;
};
const WINE = { inclui: ["winery"] } as Partial<TripParams>;
const tastings = (it: Itinerary) => it.days.flatMap((d) => d.stops.filter((s) => s.role === "winery").map((s) => s.place.id));
const RASTRO = "vista-da-serra-do-rio-do-rastro";

describe("Serra: what the engine picks stays near the lodging", () => {
  const zones = DESTINATIONS.urubici.zones!;
  const cases = [1, 5, 7, 10].flatMap((mes) => [3, 4, 5, 7].flatMap((dias) => [{}, WINE, { lugares: ["gastronomy"] as TripParams["lugares"] }, { criancas: [4, 8] }].map((over) => trip({ mes, dias, ...over }))));
  it("no ordinary day leaves the zone of the base", () => {
    for (const t of cases)
      for (const v of buildVersions(t)) {
        const zone: readonly string[] = (zones as readonly (readonly string[])[]).find((z) => z.includes(v.region))!;
        for (const day of buildItinerary(t, v, { today: "2026-12-12" }).days) {
          if (day.stops.some((s) => s.place.id === RASTRO)) continue; // the day trip
          for (const s of day.stops) expect(zone, `${v.id} ${t.dias}d: ${s.place.id}`).toContain(s.place.region);
        }
      }
  });
});

describe("Serra: \"Vinhos e frio\" in São Joaquim", () => {
  it("leads for who wants the wineries, with a dinner every night", () => {
    for (const dias of [3, 4, 5])
      for (const mes of [1, 5, 7, 10]) {
        const t = trip({ dias, mes, ...WINE });
        expect(buildVersions(t)[0]!.id).toBe("vinhos");
        const it = build(t)!;
        for (const day of it.days.slice(0, -1)) expect(day.stops.some((s) => s.slot === "dinner"), `${dias}d mês ${mes} dia ${day.number}`).toBe(true);
      }
  });

  it("has one tasting per free middle day, never the same winery twice", () => {
    expect(tastings(build(trip({ dias: 3, ...WINE }))!)).toHaveLength(1);
    const five = tastings(build(trip({ dias: 5, ...WINE }))!);
    expect(five).toHaveLength(2);
    expect(new Set(five).size).toBe(2);
  });

  it("brings the Rio do Rastro by itself from 4 days; from Urubici it stays an offer", () => {
    const has = (it: Itinerary | null) => it!.days.some((d) => d.stops.some((s) => s.place.id === RASTRO));
    expect(has(build(trip({ dias: 4, ...WINE })))).toBe(true);
    expect(has(build(trip({ dias: 3, ...WINE })))).toBe(false);
    expect(has(build(trip({ dias: 4, lugares: ["nature"] }), "mirantes"))).toBe(false);
  });

  it("gives way to Urubici when nature counts too, and nobody without a car gets a winery by itself", () => {
    expect(buildVersions(trip({ lugares: ["nature", "gastronomy"] }))[0]!.id).toBe("mirantes");
    const noCar = trip({ chegada: "bus", locomocao: "public_transit", lugares: ["gastronomy"], mes: 9 });
    for (const v of buildVersions(noCar)) if (v.local !== "own_car" && v.local !== "rental_car") expect(tastings(buildItinerary(noCar, v, { today: "2026-12-12" }))).toEqual([]);
  });

  it("is never offered with children, a pregnant traveler, no sign of wanting it, Luxo or a long trip", () => {
    const none = [trip({ ...WINE, criancas: [5] }), trip({ ...WINE, gest: true }), trip(), trip({ ...WINE, categoria: "luxo" }), trip({ ...WINE, dias: 7 })];
    for (const t of none) expect(buildVersions(t).map((v) => v.id).filter((id) => id.startsWith("vinhos"))).toEqual([]);
    for (const t of none.slice(0, 2)) for (const v of buildVersions(t)) expect(tastings(buildItinerary(t, v, { today: "2026-12-12" }))).toEqual([]);
  });
});

describe("Serra: São Joaquim is another town", () => {
  it("titles and searches use the town of the region", () => {
    expect(townOfVersion("urubici", "vinhos")).toBe("São Joaquim");
    expect(townOfVersion("urubici", "vinhos-economica")).toBe("São Joaquim");
    expect(townOfVersion("urubici", "refugio")).toBe("Urubici");
    expect(townOfVersion("florianopolis", "sossego")).toBe("Florianópolis");
    expect(townOf("urubici", "bom-jardim")).toBe("Bom Jardim da Serra");
    expect(townOf("blumenau", "pomerode")).toBe("Pomerode");
    expect(townOf("balneario-camboriu", "penha")).toBe("Penha");
    expect(townOf("garopaba", "centro")).toBe("Garopaba");
  });

  it("the day trip shows one drive time and leaves at 8h", () => {
    const stop = build(trip({ dias: 4, ...WINE }))!.days.flatMap((d) => d.stops).find((s) => s.place.id === RASTRO)!;
    expect(stop.travel!.minutes).toBe(65);
    expect(stop.start).toBe("09:05");
  });

  it("no tasting on a day the winery is closed", () => {
    for (const mes of [1, 5, 7, 10]) for (const d of build(trip({ dias: 5, mes, ...WINE }))!.days) for (const s of d.stops) if (s.role === "winery") expect(isOpenAt(parseOpeningHours(s.place.tags.opening_hours ?? ""), new Date(`${d.date}T12:00:00Z`).getUTCDay(), 14 * 60 + 30)).not.toBe(false);
  });
});

describe("Serra do Corvo Branco (dirt stretch and works on the SC-370)", () => {
  it("never comes by itself for a pregnant traveler or who avoids dirt roads", () => {
    for (const over of [{ gest: true }, { evitar: ["dirt_roads"] as TripParams["evitar"] }])
      for (const v of buildVersions(trip({ dias: 5, ...over })))
        expect(buildItinerary(trip({ dias: 5, ...over }), v, { today: "2026-12-12" }).days.flatMap((d) => d.stops.map((s) => s.place.id))).not.toContain("serra-corvo-branco");
  });
});

describe("Urubici: no car, older travelers, rural lodging", () => {
  const days = (t: TripParams, id?: string) => build(t, id)!.days;
  it("without a car there is a sight on the middle days, by day and with a local driver", () => {
    const t = trip({ dias: 4, mes: 9, adultos: 1, chegada: "bus", locomocao: "public_transit", categoria: "economico", lugares: ["gastronomy"] });
    for (const day of days(t, "mirantes").slice(1, -1)) {
      const sights = day.stops.filter((s) => s.role !== "meal" && s.role !== "night");
      expect(sights.length, `dia ${day.number}`).toBeGreaterThan(0);
      for (const s of sights) if (s.role === "culture") expect(s.notes.join(" ")).toMatch(/motorista/);
      expect(sights.some((s) => s.role === "winery")).toBe(false);
    }
  });

  it("older travelers on a slow pace stay near the town", () => {
    const t = trip({ idosos: 2, ritmo: "relaxed", mes: 8, lugares: ["nature"] });
    expect(buildVersions(t)[0]!.id).toBe("familia");
    for (const v of buildVersions(t)) {
      const stops = buildItinerary(t, v, { today: "2026-12-12" }).days.flatMap((d) => d.stops);
      expect(stops.some((s) => s.place.id === "serra-corvo-branco" || s.role === "winery")).toBe(false);
    }
  });

  // Once per trip (28/12/2026): the same warning on every night read as "everything is far".
  it("says once when the dinner is far from a rural lodging", () => {
    const dinners = days(trip({ dias: 5, categoria: "luxo", ocasiao: "honeymoon" }), "refugio").flatMap((d) => d.stops.filter((s) => s.slot === "dinner"));
    expect(dinners.length).toBeGreaterThan(0);
    const far = dinners.filter((s) => ["manali-bistro", "semola"].includes(s.place.id));
    const warned = dinners.filter((s) => /pousada serve jantar/.test(s.notes.join(" ")));
    expect(warned).toHaveLength(far.length ? 1 : 0);
  });
});
