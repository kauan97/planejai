import { describe, expect, it } from "vitest";
import { DESTINATION_IDS } from "../data/destinations";
import { haversineKm } from "./cities";
import { buildItinerary, buildVersions, encodePins, FREE_SLOT, ideaPins, parsePins, setSlotPins } from "./engine";
import type { TripParams } from "./params";
import { DEFAULTS } from "./query";

const today = "2026-12-01";
const build = (over: Partial<TripParams>, pins?: ReturnType<typeof ideaPins>) => {
  const t: TripParams = { ...DEFAULTS, dias: 5, mes: 3, ...over };
  return buildItinerary(t, buildVersions(t)[0]!, { today, ...(pins ? { pins: parsePins(encodePins(pins)) } : {}) });
};

describe("empty afternoons (28/12/2026)", () => {
  it.each(DESTINATION_IDS)("%s: a couple's middle days have a program or an idea near the lunch", (destino) => {
    const { days } = build({ destino });
    for (const day of days.slice(1, -1)) {
      const lunch = day.stops.find((s) => s.slot === "lunch");
      const afternoon = day.stops.find((s) => s.slot === "afternoon");
      if (!lunch) continue;
      const next = day.stops[day.stops.indexOf(lunch) + 1];
      if (afternoon) {
        expect(day.idea).toBeNull();
        expect(haversineKm(lunch.place.geo, afternoon.place.geo)).toBeLessThanOrEqual(10);
        expect(afternoon.why.length).toBeGreaterThan(0);
      } else if (day.idea) expect(next).toBeDefined();
    }
    expect(days.slice(1, -1).some((d) => d.stops.some((s) => s.slot === "afternoon"))).toBe(true);
  });

  it("small kids keep the afternoon free, with an idea; including it opens the afternoon and moves nothing else", () => {
    const before = build({ criancas: [3] });
    const at = before.days.findIndex((d) => d.idea);
    expect(at).toBeGreaterThan(0);
    const after = build({ criancas: [3] }, ideaPins(before, at));
    expect(after.days[at]!.stops.find((s) => s.slot === "afternoon")?.place.id).toBe(before.days[at]!.idea!.id);
    expect(after.days[at]!.idea).toBeNull();
    const others = (i: typeof before) => i.days.map((d) => d.stops.filter((s) => s.slot !== "afternoon").map((s) => s.place.id));
    expect(others(after)).toEqual(others(before));
  });

  it("the program comes off in one tap and stays off", () => {
    const before = build({});
    const at = before.days.findIndex((d, i) => i > 0 && d.stops.some((s) => s.slot === "afternoon"));
    const after = build({}, setSlotPins(before, { day: at, slot: "afternoon" }, FREE_SLOT));
    expect(after.days[at]!.stops.some((s) => s.slot === "afternoon")).toBe(false);
    expect(after.days[at]!.free).toContain("afternoon");
    expect(after.days[at]!.idea).toBeNull();
  });

  it.each(DESTINATION_IDS)("%s: ideas are near, and ice cream or coffee comes up at most once each", (destino) => {
    const ideas = build({ destino, dias: 9, criancas: [3] }).days.flatMap((d) => d.idea ?? []);
    const treats = ideas.filter((i) => ["sorveteria", "café"].includes(i.kind));
    expect(new Set(treats.map((i) => i.kind)).size).toBe(treats.length);
    for (const i of ideas) expect(i.km).toBeLessThanOrEqual(treats.includes(i) ? 2 : 8);
  });

  it.each(DESTINATION_IDS)("%s: an idea is never a stop or rain plan of any day", (destino) => {
    for (const mes of [1, 7]) {
      const { days } = build({ destino, dias: 9, mes, criancas: [3] });
      const visited = new Set(days.flatMap((d) => [...d.stops.map((s) => s.place.id), d.rainPlan?.id]));
      expect(days.flatMap((d) => d.idea ?? []).filter((i) => visited.has(i.id))).toEqual([]);
    }
  });

  it("says what is not verified for the pet or the wheelchair", () => {
    const notes = (over: Partial<TripParams>) => build({ criancas: [3], ...over }).days.flatMap((d) => d.idea ?? []).map((i) => i.note);
    expect(notes({})).not.toEqual([]);
    expect(notes({}).every((n) => n === null)).toBe(true);
    expect(notes({ pet: true }).every((n) => n?.startsWith("Pet não conferido"))).toBe(true);
    expect(notes({ mobilidade: true }).every((n) => n?.startsWith("Acesso não conferido"))).toBe(true);
  });
});

describe("day tips by priority (28/12/2026)", () => {
  it("a long drive with children: the safety tips open day 1, the pleasant ones close it", () => {
    const t: TripParams = { ...DEFAULTS, dias: 5, mes: 1, criancas: [6], de: "sao-paulo-sp", noite: ["sunset_drinks"] };
    const version = buildVersions(t).find((v) => v.arrival.mode === "own_car") ?? buildVersions(t)[0]!;
    const { days } = buildItinerary(t, version, { today });
    for (const day of days) {
      expect(day.mustRead).toBeLessThanOrEqual(day.tips.length);
      const sunset = day.tips.findIndex((x) => x.startsWith("Pôr do sol"));
      if (sunset >= 0) expect(sunset).toBeGreaterThanOrEqual(day.mustRead);
    }
    expect(days.some((d) => d.mustRead > 0)).toBe(true);
  });

  it("no bar at sunset for a pregnant traveler", () => {
    const tips = (gest: boolean) => build({ dias: 7, gest, noite: ["sunset_drinks"] }).days.flatMap((d) => d.tips).filter((x) => /drink/i.test(x));
    expect(tips(false).length).toBeGreaterThan(0);
    expect(tips(true)).toEqual([]);
  });
});
