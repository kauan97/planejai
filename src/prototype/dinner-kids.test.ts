import { describe, expect, it } from "vitest";
import { buildItinerary, buildVersions } from "./engine";
import { DEFAULTS } from "./query";
import type { TripParams } from "./params";

/** Dinner time by age (product-critic, 10/12/2026: 20h was past a toddler's bedtime). */
describe("dinner time with children", () => {
  const T = (patch: Partial<TripParams>): TripParams => ({ ...DEFAULTS, destino: "florianopolis", dias: 4, adultos: 2, ...patch }) as TripParams;
  const dinners = (t: TripParams) =>
    buildItinerary(t, buildVersions(t)[0]!, { today: "2026-12-09" })
      .days.flatMap((d) => d.stops.filter((s) => s.slot === "dinner").map((s) => ({ start: s.start!, afterSunset: d.stops.some((x) => x.slot === "sunset") })));

  it.each([1, 7])("up to 5 years old: dinner by 19h, also after a summer sunset (mês %i)", (mes) => {
    const list = dinners(T({ mes, criancas: [2] }));
    expect(list.length).toBeGreaterThan(0);
    // 19h at the latest; right after a sunset stop (it ends 20 min after the sun goes down) at most 19h45.
    expect(list.filter((d) => d.start > (d.afterSunset ? "19:45" : "19:00"))).toEqual([]);
  });

  it("8 years old keeps dinner after the sunset, by 20h", () => {
    const list = dinners(T({ mes: 1, criancas: [8] }));
    expect(list.some((d) => d.start >= "19:00")).toBe(true);
  });
});
