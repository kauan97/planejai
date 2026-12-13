import { describe, expect, it } from "vitest";
import { DESTINATIONS } from "../data/destinations";
import { haversineKm } from "./cities";
import { buildItinerary, buildVersions, swapPins, type Itinerary } from "./engine";
import type { TripParams } from "./params";
import { DEFAULTS } from "./query";

/** What people come to each city to see, at the right time and distance (13/12/2026, survey before the summer). */
const T = (over: Partial<TripParams>): TripParams => ({ ...DEFAULTS, adultos: 2, criancas: [], dias: 4, mes: 1, ...over }) as TripParams;
const trips = (t: TripParams): Itinerary[] => buildVersions(t).map((v) => buildItinerary(t, v, { today: "2026-12-13" }));
const stops = (it0: Itinerary) => it0.days.flatMap((d) => d.stops);
const ids = (it0: Itinerary) => stops(it0).map((s) => s.place.id);

describe("Balneário Camboriú", () => {
  const bc = (over: Partial<TripParams> = {}) => T({ destino: "balneario-camboriu", ...over });
  it("the cable car comes in the morning and the Cristo Luz at sunset", () => {
    const it0 = trips(bc())[0]!;
    expect(stops(it0).find((s) => s.place.id === "parque-unipraias")?.slot).toBe("morning");
    expect(stops(it0).find((s) => s.place.id === "complexo-turistico-cristo-luz")?.slot).toBe("sunset");
  });
  it("a mother of 68 who asked for the cable car and a slow pace gets it", () => {
    const t = bc({ mes: 5, adultos: 1, idosos: 1, ritmo: "relaxed", lugares: ["culture", "gastronomy"], evitar: ["hard_trails", "queues"] });
    expect(ids(trips(t)[0]!)).toContain("parque-unipraias");
  });
  it("the Big Wheel and the Cristo Luz are never a morning program, nor is the Beto Carrero an ordinary stop", () => {
    for (const mes of [1, 5, 7, 10])
      for (const dias of [3, 5, 7])
        for (const over of [{}, { criancas: [3, 8] }, { ritmo: "intense" as const }])
          for (const it0 of trips(bc({ mes, dias, ...over })))
            for (const s of stops(it0)) {
              if (["fg-big-wheel", "complexo-turistico-cristo-luz"].includes(s.place.id)) expect(s.start >= "14:00", `${s.place.id} ${s.start}`).toBe(true);
              if (s.place.id === "beto-carrero-world") expect(s.fullDay).toBe(true);
            }
  }, 30_000);
  it("paid classics stay out of a free-first trip", () => {
    for (const it0 of trips(bc({ gratis: "free" }))) expect(ids(it0)).not.toContain("complexo-turistico-cristo-luz");
  });
});

describe("Blumenau", () => {
  const blu = (over: Partial<TripParams> = {}) => T({ destino: "blumenau", mes: 5, ...over });
  it("the café of Pomerode only on a day in Pomerode", () => {
    for (const dias of [3, 4, 5, 7])
      for (const over of [{}, { criancas: [5] }, { idosos: 2, ritmo: "relaxed" as const }])
        for (const it0 of trips(blu({ dias, ...over })))
          for (const d of it0.days) {
            const tea = d.stops.find((s) => s.role === "teatime");
            if (!tea || haversineKm(tea.place.geo, it0.baseGeo) <= 12) continue;
            expect(d.stops.filter((s) => s !== tea && s.slot !== "dinner").some((s) => s.place.region === tea.place.region), `${dias}d ${d.number}`).toBe(true);
          }
  });
  it("a café the traveler ticked still comes in on a short trip", () => {
    expect(trips(blu({ dias: 3, inclui: ["colonial_cafe"] })).every((it0) => stops(it0).some((s) => s.role === "teatime"))).toBe(true);
  });
});

describe("Garopaba", () => {
  it("the Praia do Rosa by car, and never for a small child", () => {
    const t = T({ destino: "garopaba", chegada: "own_car", de: "4106902" });
    expect(trips(t).every((it0) => ids(it0).includes("praia-do-rosa"))).toBe(true);
    expect(trips({ ...t, criancas: [2] }).some((it0) => ids(it0).includes("praia-do-rosa"))).toBe(false);
  });
});

describe("the last day stays near the lodging", () => {
  it.each(["florianopolis", "bombinhas", "balneario-camboriu", "blumenau"] as const)("%s", (destino) => {
    expect(DESTINATIONS[destino]).toBeDefined();
    let total = 0;
    let far = 0;
    for (const mes of [1, 7])
      for (const dias of [3, 4, 5, 6])
        for (const it0 of trips(T({ destino, mes, dias, de: "3550308" }))) {
          for (const s of it0.days.at(-1)!.stops) {
            total++;
            if (haversineKm(s.place.geo, it0.baseGeo) > 12) far++;
          }
        }
    expect(far / total).toBeLessThan(0.1);
  });
});

describe("Trocar on the days set around a classic", () => {
  it.each([["balneario-camboriu", 7], ["blumenau", 5], ["garopaba", 7]] as const)("%s: only the swapped stop changes, and the rejected place does not come back elsewhere", (destino, dias) => {
    const t = T({ destino, dias, chegada: "own_car", de: "4106902" });
    for (const v of buildVersions(t)) {
      const before = buildItinerary(t, v, { today: "2026-12-13" });
      const others = (it0: Itinerary, day: number, slot: string) => it0.days.flatMap((d, i) => d.stops.filter((s) => i !== day || s.slot !== slot).map((s) => `${i} ${s.slot} ${s.place.id}`));
      before.days.forEach((d, day) => {
        for (const s of d.stops) {
          if (!s.swapTo) continue;
          const after = buildItinerary(t, v, { today: "2026-12-13", pins: swapPins(before, day, { slot: s.slot }, s.swapTo) });
          expect(others(after, day, s.slot), `${v.id} dia ${day + 1} ${s.slot}`).toEqual(others(before, day, s.slot));
        }
      });
    }
  }, 20_000);
});
