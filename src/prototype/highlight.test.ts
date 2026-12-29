import { describe, expect, it } from "vitest";
import { DESTINATION_IDS } from "../data/destinations";
import { buildItinerary, buildVersions, type Itinerary } from "./engine";
import type { TripParams } from "./params";
import { DEFAULTS } from "./query";
import { isSimpleHouse } from "./restrictions";

const build = (over: Partial<TripParams>) => {
  const t: TripParams = { ...DEFAULTS, dias: 5, mes: 6, ...over };
  return buildItinerary(t, buildVersions(t)[0]!, { today: "2026-12-01" });
};
const marked = (it0: Itinerary) => it0.days.flatMap((d) => d.stops).filter((s) => s.highlight);

describe("the trip's high point (28/12/2026)", () => {
  it.each(DESTINATION_IDS)("%s: one stop, never a meal nor a filler", (destino) => {
    for (const over of [{}, { ocasiao: "honeymoon" }, { criancas: [6] }] as Partial<TripParams>[]) {
      const [stop, ...more] = marked(build({ destino, ...over }));
      expect(more).toEqual([]);
      // None is fine too: a trip where everything is too cold or right next door has nothing to sell as the best.
      if (!stop) continue;
      expect(["meal", "night", "treat"]).not.toContain(stop.role);
      expect(stop.closedAtStart).toBe(false);
    }
  });

  it("never a cold beach, a beach closed to the dog, nor the Corvo Branco road with children", () => {
    for (const destino of DESTINATION_IDS)
      for (const over of [{ mes: 7 }, { mes: 1, pet: true }, { mes: 1, criancas: [7] }, { mes: 7, criancas: [3] }] as Partial<TripParams>[])
        for (const v of buildVersions({ ...DEFAULTS, dias: 5, destino, ...over })) {
          const stop = marked(buildItinerary({ ...DEFAULTS, dias: 5, destino, ...over }, v, { today: "2026-12-01" }))[0];
          if (!stop) continue;
          if (over.mes === 7) expect(stop.role).not.toBe("beach");
          expect(stop.notes.join()).not.toMatch(/cachorro na areia/i);
          if (over.criancas) expect(stop.place.id).not.toBe("serra-corvo-branco");
        }
  });

  it("most trips do have one", () => {
    expect(DESTINATION_IDS.filter((destino) => !marked(build({ destino, mes: 3 })).length)).toEqual([]);
  });

  it("speaks the trip's language", () => {
    const [stop] = marked(build({ destino: "urubici", lang: "es" }));
    expect(stop!.highlight).not.toMatch(/ção|você|região/);
  });

  it("an anniversary in the mountains never dines at a plain buffet, and the far dinner is said once", () => {
    for (const categoria of ["conforto", "luxo"] as const) {
      const { days } = build({ destino: "urubici", ocasiao: "honeymoon", categoria, ida: "2027-06-10" } as unknown as Partial<TripParams>);
      const dinners = days.flatMap((d) => d.stops).filter((s) => s.slot === "dinner");
      expect(dinners.length).toBeGreaterThan(2);
      expect(dinners.filter((s) => isSimpleHouse(s.place)).map((s) => s.place.name)).toEqual([]);
      expect(dinners.filter((s) => s.notes.some((n) => n.startsWith("Jantar longe"))).length).toBeLessThanOrEqual(1);
    }
  });
});
