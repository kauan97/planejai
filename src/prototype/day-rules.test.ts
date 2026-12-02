import { describe, expect, it } from "vitest";
import { buildItinerary, buildVersions, type Itinerary } from "./engine";
import type { TripParams } from "./params";
import { DEFAULTS } from "./query";

const build = (trip: TripParams): Itinerary => buildItinerary(trip, buildVersions(trip)[0]!, { today: "2026-11-09" });
const BC = { ...DEFAULTS, destino: "balneario-camboriu", dias: 5, mes: 1 } as TripParams;
const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

describe("day rules reviewed for Balneário Camboriú (02/12/2026)", () => {
  it("children under 10: dinner by 20h even with a late summer sunset", () => {
    const it = build({ ...BC, criancas: [5, 9] });
    const dinners = it.days.flatMap((d) => d.stops.filter((s) => s.slot === "dinner"));
    expect(dinners.length).toBeGreaterThan(0);
    // The anchor is 20h at the latest; only the trip from the previous stop can push it a little.
    for (const s of dinners) expect(minutes(s.start)).toBeLessThanOrEqual(20 * 60 + (s.travel?.minutes ?? 0));
    const adults = build(BC).days.flatMap((d) => d.stops.filter((s) => s.slot === "dinner"));
    expect(adults.some((s) => minutes(s.start) >= 20 * 60)).toBe(true);
  });

  it("rain plan: none on a meals-only day, and never the same spot on two days in a row", () => {
    const it = build({ ...BC, criancas: [5, 9] });
    for (const d of it.days) {
      const outdoor = d.stops.some((s) => s.role !== "meal" && s.role !== "night");
      if (!outdoor) expect(d.rainPlan).toBeNull();
    }
    const plans = it.days.map((d) => d.rainPlan?.id ?? null);
    expect(plans.filter(Boolean).length).toBeGreaterThanOrEqual(3); // two indoor spots cover a 5-day trip
    plans.forEach((id, i) => {
      if (id && i > 0) expect(plans[i - 1]).not.toBe(id);
    });
  });

  it("the 'esticar a noite' tip suggests a different bar each night", () => {
    const it = build({ ...BC, dias: 3, mes: 2, noite: ["party"] } as TripParams);
    const bars = it.days.flatMap((d) => d.tips.filter((t) => /esticar a noite/.test(t)).map((t) => t.split("?")[1]!.split(" fica")[0]!.trim()));
    expect(bars.length).toBeGreaterThanOrEqual(2);
    expect(new Set(bars).size).toBe(bars.length);
  });

  it("rough-sea beaches (local facts) never go to children or older travelers", () => {
    const rough = ["praia-do-buraco", "praia-de-taquarinhas", "praia-do-estaleiro", "praia-grossa"];
    for (const trip of [{ ...BC, criancas: [5, 9] }, { ...BC, idosos: 2, mes: 8 }, { ...BC, criancas: [1], mes: 3 }] as TripParams[]) {
      const ids = build(trip).days.flatMap((d) => d.stops.map((s) => s.place.id));
      expect(ids.filter((id) => rough.includes(id))).toEqual([]);
    }
  });

  it("places closed for works (draft skip) are out: Morro do Careca, Mirante do Encanto", () => {
    const ids = build({ ...BC, dias: 7 }).days.flatMap((d) => [...d.stops.map((s) => s.place.id), d.rainPlan?.id]);
    expect(ids).not.toContain("complexo-turistico-morro-do-careca");
    expect(ids).not.toContain("mirante-do-encanto");
  });
});

