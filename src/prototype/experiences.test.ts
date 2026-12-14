import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DESTINATION_IDS, DESTINATIONS } from "../data/destinations";
import { EXPERIENCES_FILE, ExperiencesFile } from "../data/schemas";
import { buildItinerary, buildVersions, itineraryCosts, placeById, roleFor } from "./engine";
import { DEFAULTS } from "./query";
import type { TripParams } from "./params";

/** Breweries and colonial cafés (tech lead, 06/12/2026): every city, now and later. */
describe("breweries and colonial cafés", () => {
  it.each(DESTINATION_IDS)("%s declares its list (experiences.json), even an empty one with the reason", (id) => {
    const path = join(DESTINATIONS[id].dataDir, EXPERIENCES_FILE);
    expect(existsSync(path), `${path}: rode a curadoria do checklist (cafés e cervejarias)`).toBe(true);
    expect(() => ExperiencesFile.parse(JSON.parse(readFileSync(path, "utf8")))).not.toThrow();
  });

  const blumenau = (patch: Partial<TripParams> = {}): TripParams => ({ ...DEFAULTS, destino: "blumenau", dias: 4, mes: 3, adultos: 2, criancas: [], ...patch }) as TripParams;
  const build = (t: TripParams) => buildItinerary(t, buildVersions(t)[0]!, { today: "2026-12-06" });
  const stops = (t: TripParams) => build(t).days.flatMap((d) => d.stops);

  it("Vale Europeu: one colonial café in an afternoon, from 15h30, with the light-dinner tip and its price in the meals", () => {
    const t = blumenau();
    const it0 = build(t);
    const teas = it0.days.flatMap((d) => d.stops).filter((s) => s.role === "teatime");
    expect(teas).toHaveLength(1);
    expect(teas[0]!.slot).toBe("afternoon");
    expect(teas[0]!.start >= "15:30").toBe(true);
    expect(it0.days.find((d) => d.stops.includes(teas[0]!))!.tips.join(" ")).toMatch(/café colonial é farto/);
    const withTea = itineraryCosts(t, it0).lines.find((l) => l.key === "meals")!.value;
    const without = itineraryCosts(t, { ...it0, days: it0.days.map((d) => ({ ...d, stops: d.stops.filter((s) => s.role !== "teatime") })) }).lines.find((l) => l.key === "meals")!.value;
    expect(withTea).toBeGreaterThan(without);
  });

  // Blumenau lost its open tour on 09/12/2026 (Bierland closed; Schornstein only on booked dates, bar shut in the
  // afternoon), so the rule is checked in Floripa, which has curated tours.
  it("a brewery tour only for a group of adults (never offered to a family)", () => {
    const floripa = blumenau({ destino: "florianopolis", inclui: ["brewery"] });
    expect(stops(floripa).filter((s) => s.role === "brewery")).toHaveLength(1);
    expect(stops({ ...floripa, criancas: [8] }).some((s) => s.role === "brewery")).toBe(false);
    expect(stops(blumenau({ criancas: [8] })).some((s) => s.role === "brewery")).toBe(false);
  });

  it("no colonial café on the beach coast; a brewery without a tour is never an afternoon program", () => {
    expect(stops({ ...DEFAULTS, destino: "florianopolis", dias: 4, mes: 3 } as TripParams).some((s) => s.role === "teatime")).toBe(false);
    const tracado = placeById("urubici", "tracado-cervejaria")!;
    expect(roleFor("afternoon", tracado)).toBeNull();
    expect(roleFor("night", tracado)).toBe("night");
  });
});

/** Nightclubs and wineries (tech lead, 06/12/2026), and the curation fixes of the same day. */
describe("nightclubs, wineries and curation fixes", () => {
  const T = (patch: Partial<TripParams>): TripParams => ({ ...DEFAULTS, adultos: 2, criancas: [], ...patch }) as TripParams;
  const trips = (t: TripParams) => buildVersions(t).map((v) => buildItinerary(t, v, { today: "2026-12-06" }));
  const stopsOf = (t: TripParams) => trips(t).flatMap((it0) => it0.days.flatMap((d) => d.stops));
  const exp = (s: { place: { tags: Record<string, string | undefined> } }) => s.place.tags["roteirosc:experience"];

  it("'Balada' in January: a summer club at night, once per trip, with the price to confirm", () => {
    for (const it0 of trips(T({ destino: "florianopolis", dias: 5, mes: 1, noite: ["party"] }))) {
      const clubs = it0.days.flatMap((d) => d.stops).filter((s) => exp(s) === "nightclub");
      expect(clubs).toHaveLength(1);
      expect(clubs[0]!.slot).toBe("night");
      expect(clubs[0]!.place.tags["roteirosc:months"]).toContain("1");
    }
  });

  it("out of season the summer clubs never show; without 'Balada' no nightclub at all", () => {
    expect(stopsOf(T({ destino: "florianopolis", dias: 4, mes: 7, noite: ["party"] })).some((s) => exp(s) === "nightclub" && s.place.tags["roteirosc:months"])).toBe(false);
    for (const destino of ["florianopolis", "balneario-camboriu", "blumenau"] as const)
      expect(stopsOf(T({ destino, dias: 4, mes: 1, ritmo: "intense", noite: ["live_music"] })).some((s) => exp(s) === "nightclub")).toBe(false);
  });

  it("mountains, couple: one winery tasting in an afternoon; never with children by default", () => {
    for (const it0 of trips(T({ destino: "urubici", dias: 4, mes: 7, ocasiao: "honeymoon" }))) {
      const wine = it0.days.flatMap((d) => d.stops).filter((s) => s.role === "winery");
      expect(wine).toHaveLength(1);
      expect(wine[0]!.slot).toBe("afternoon");
    }
    expect(stopsOf(T({ destino: "urubici", dias: 4, mes: 7, criancas: [8] })).some((s) => s.role === "winery")).toBe(false);
  });

  it("Urubici: the rural base has a dinner every night but the last; without a car the trip says how it works", () => {
    const t = T({ destino: "urubici", dias: 4, mes: 7 });
    const rural = trips(t).find((it0) => it0.version.id === "refugio")!;
    expect(rural.days.slice(0, -1).every((d) => d.stops.some((s) => s.slot === "dinner"))).toBe(true);
    for (const it0 of trips(T({ destino: "urubici", dias: 4, mes: 7, locomocao: "public_transit" }))) expect(it0.warnings[0]).toMatch(/quase não há ônibus nem Uber/);
    for (const it0 of trips(t)) expect(it0.warnings.join(" ")).not.toMatch(/quase não há ônibus/);
  });

  it("Spitzkopf only on a weekend (summit trail opens Saturday and Sunday mornings)", () => {
    for (const dias of [3, 5, 7])
      for (const it0 of trips(T({ destino: "blumenau", dias, mes: 3, ritmo: "intense", lugares: ["nature", "trails"] as TripParams["lugares"] })))
        for (const d of it0.days)
          if (d.stops.some((s) => s.place.id === "spitzkopf")) expect([0, 6]).toContain(new Date(`${d.date}T12:00:00Z`).getUTCDay());
  });
});

/** Pregnant traveler (gest=1, interview of 07/12/2026): the same filters as small children, no tastings, no clubs. */
describe("pregnant traveler (gest)", () => {
  const T = (patch: Partial<TripParams>): TripParams => ({ ...DEFAULTS, adultos: 2, criancas: [], gest: true, ...patch }) as TripParams;
  const stopsOf = (t: TripParams) => buildVersions(t).flatMap((v) => buildItinerary(t, v, { today: "2026-12-07" }).days.flatMap((d) => d.stops));

  it("no trail in any version (boat tours are not engine stops yet)", () => {
    for (const destino of ["florianopolis", "bombinhas", "urubici"] as const) {
      const stops = stopsOf(T({ destino, dias: 5, mes: 5, lugares: ["nature", "beach_quiet"] }));
      expect(stops.some((s) => s.role === "trail"), destino).toBe(false);
    }
  });

  it("never an automatic winery or brewery tasting, nor a nightclub", () => {
    expect(stopsOf(T({ destino: "urubici", dias: 4, mes: 7, ocasiao: "honeymoon" })).some((s) => s.role === "winery")).toBe(false);
    expect(stopsOf(T({ destino: "blumenau", dias: 4, mes: 3 })).some((s) => s.role === "brewery")).toBe(false);
    expect(stopsOf(T({ destino: "florianopolis", dias: 5, mes: 1, noite: ["party"] })).some((s) => s.place.tags["roteirosc:experience"] === "nightclub")).toBe(false);
  });

  it("Me recomende with a pregnant traveler goes to the calm coves (Bombinhas)", async () => {
    const { recommendDestination } = await import("./recommend");
    expect(recommendDestination(T({ destino: "auto", mes: 5, lugares: ["beach_quiet"] })).id).toBe("bombinhas");
    expect(recommendDestination(T({ destino: "auto", mes: 3 })).id).toBe("bombinhas");
  });
});

/** "Personalizar → Incluir" (07/12/2026): only kinds with a curated place, never a tasting with kids or gest. */
describe("Incluir (colonial café, brewery, winery)", () => {
  const T = (patch: Partial<TripParams>): TripParams => ({ ...DEFAULTS, adultos: 2, criancas: [], ...patch }) as TripParams;
  const roles = (t: TripParams) => buildItinerary(t, buildVersions(t)[0]!, { today: "2026-12-07" }).days.flatMap((d) => d.stops.map((s) => s.role));

  it("offers only what the destination has curated", async () => {
    const { includeOptions } = await import("./engine");
    expect(includeOptions(T({ destino: "blumenau" })).sort()).toEqual(["adventure", "brewery", "colonial_cafe", "winery"]);
    expect(includeOptions(T({ destino: "bombinhas" }))).toEqual(["boat"]);
    expect(includeOptions(T({ destino: "blumenau", criancas: [6] }))).toEqual(["colonial_cafe", "adventure"]);
    expect(includeOptions(T({ destino: "blumenau", gest: true }))).toEqual(["colonial_cafe"]);
  });

  it("a ticked kind comes in where the engine would not offer it by itself", () => {
    expect(roles(T({ destino: "florianopolis", dias: 4, mes: 3 })).includes("teatime")).toBe(false);
    expect(roles(T({ destino: "florianopolis", dias: 4, mes: 3, inclui: ["colonial_cafe"] })).includes("teatime")).toBe(true);
    expect(roles(T({ destino: "blumenau", dias: 4, mes: 3, inclui: ["winery"] })).includes("winery")).toBe(true);
    expect(roles(T({ destino: "blumenau", dias: 4, mes: 3, criancas: [6], inclui: ["brewery"] })).includes("brewery")).toBe(false);
  });
});

describe("pregnant traveler: the summer sun break (travel-critic, 07/12/2026)", () => {
  it("beach days in January get the 10h–15h break, as with small children", () => {
    const t = { ...DEFAULTS, destino: "bombinhas", adultos: 2, criancas: [], gest: true, dias: 4, mes: 1 } as TripParams;
    const tips = buildItinerary(t, buildVersions(t)[0]!, { today: "2026-12-07" }).days.flatMap((d) => d.tips).join(" ");
    expect(tips).toMatch(/Sol forte das 10h às 15h/);
  });
});
