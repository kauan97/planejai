import { describe, expect, it } from "vitest";
import { arrivalFor, buildItinerary, buildVersions } from "./engine";
import type { TripParams } from "./params";
import { DEFAULTS } from "./query";
import { textOf } from "./text";

const today = "2026-12-01";
const CARAGUATATUBA = "3510500";
const SAO_PAULO = "3550308";
const trip = (over: Partial<TripParams>): TripParams => ({ ...DEFAULTS, destino: "balneario-camboriu", chegada: "bus", dias: 4, mes: 3, ...over });
const build = (over: Partial<TripParams>) => {
  const t = trip(over);
  return buildItinerary(t, buildVersions(t)[0]!, { today });
};

describe("a way there with two buses (28/12/2026)", () => {
  it("shows the change of bus and counts its wait", () => {
    const { arrivalLegs } = build({ de: CARAGUATATUBA });
    const change = arrivalLegs.find((l) => l.label.includes("Troca de ônibus"));
    expect(change).toMatchObject({ label: "Troca de ônibus em São Paulo (espera estimada)", minutes: 120, km: null });
  });

  it("a direct bus has no change", () => {
    expect(build({ de: SAO_PAULO }).arrivalLegs.some((l) => l.label.includes("Troca de ônibus"))).toBe(false);
  });

  it("the arrival's hours have the wait too", () => {
    const { arrivalLegs, version } = build({ de: CARAGUATATUBA });
    const onTheBus = arrivalLegs.find((l) => l.kind === "bus")!.minutes;
    expect(version.arrival.hours * 60).toBeGreaterThan(onTheBus + 100);
    expect(arrivalFor(trip({ de: CARAGUATATUBA }), false).mode).toBe("bus");
  });

  it("a very long way home suggests the night bus, once, on the last day; in Spanish too", () => {
    for (const lang of ["pt", "es"] as const) {
      const { days } = build({ de: CARAGUATATUBA, lang });
      const hint = /noturnos|nocturnos/;
      expect(days.slice(0, -1).some((d) => d.tips.some((t) => hint.test(t)))).toBe(false);
      expect(days.at(-1)!.tips.filter((t) => hint.test(t))).toHaveLength(1);
    }
    expect(textOf("pt").tips.busDay(13)).toContain("13 h");
  });
});
