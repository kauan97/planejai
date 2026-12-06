import { describe, expect, it } from "vitest";
import { buildCombo, combinableWith, comboCosts, isCombo, planCombo } from "./combo";
import { loadDestination } from "./data";
import { buildItinerary, buildVersions, itineraryCosts } from "./engine";
import type { TripParams } from "./params";
import { DEFAULTS } from "./query";
import { DESTINATION_IDS } from "../data/destinations";
import { COMBO_PAIRS } from "./combo-pairs";

for (const id of DESTINATION_IDS) loadDestination(id);
const trip = (patch: Partial<TripParams>): TripParams => ({ ...DEFAULTS, destino: "florianopolis", com: "bombinhas", dias: 7, mes: 3, inicio: "2027-03-08", ...patch }) as TripParams;

describe("combined trips, stage A (05/12/2026)", () => {
  it("any pair of listed cities, only with enough days for 2 nights each", () => {
    expect(isCombo(trip({}))).toBe(true);
    expect(isCombo(trip({ dias: 4 }))).toBe(false);
    expect(isCombo(trip({ com: "urubici", dias: 5 }))).toBe(false);
    expect(isCombo(trip({ com: "florianopolis" }))).toBe(false);
    // Every listed city combines (tech lead, 05/12/2026; Blumenau and Garopaba listed on 06/12/2026).
    expect(combinableWith("bombinhas").sort()).toEqual(["balneario-camboriu", "blumenau", "florianopolis", "garopaba", "urubici"]);
    // Urubici: by car and 3 nights; from 7 days with Floripa and 8 with BC or Bombinhas (~4h30 of road; travel-critic).
    expect(isCombo(trip({ com: "urubici", dias: 6 }))).toBe(false);
    expect(isCombo(trip({ com: "urubici", dias: 7 }))).toBe(true);
    expect(isCombo(trip({ com: "urubici", dias: 7, locomocao: "public_transit" }))).toBe(false);
    expect(isCombo(trip({ destino: "balneario-camboriu", com: "urubici", dias: 7 }))).toBe(false);
    expect(isCombo(trip({ destino: "balneario-camboriu", com: "urubici", dias: 8 }))).toBe(true);
    // Summer high season or a child under 6: one more day; BC + Bombinhas from 6 days (travel-critic, 05/12/2026).
    expect(isCombo(trip({ dias: 5, mes: 3, inicio: "2027-03-08" }))).toBe(true);
    expect(isCombo(trip({ dias: 5, mes: 1, inicio: "2027-01-11" }))).toBe(false);
    expect(isCombo(trip({ dias: 5, criancas: [3] }))).toBe(false);
    expect(isCombo(trip({ destino: "balneario-camboriu", com: "bombinhas", dias: 5 }))).toBe(false);
    // Bombinhas goes by car: chosen bus/Uber blocks it; Floripa + BC works without one (tech lead, 05/12/2026).
    expect(isCombo(trip({ locomocao: "public_transit" }))).toBe(false);
    expect(isCombo(trip({ com: "balneario-camboriu", locomocao: "public_transit" }))).toBe(true);
  });

  it("flying: one airport, and the trip ends in the city by it (Floripa for FLN)", () => {
    const plan = planCombo(trip({}), true)!;
    expect(plan.airportOf).toBe("florianopolis");
    expect(plan.legs.map((l) => l.destino)).toEqual(["bombinhas", "florianopolis"]);
    // 6 nights: the city picked first (Floripa) gets the extra one, never under 2.
    expect(plan.legs.map((l) => l.nights)).toEqual([3, 3]);
    expect(planCombo(trip({ dias: 8 }), true)!.legs.find((l) => l.destino === "florianopolis")!.nights).toBe(4);
  });

  it("flying in a Floripa pair: in and out of FLN, even when the trip starts in Bombinhas", () => {
    const it0 = buildCombo(trip({ de: "3550308", chegada: "flight", mes: 1, inicio: "2027-01-11" }), null, { today: "2026-11-09" })!;
    expect(it0.combo.legs[0]!.destino).toBe("bombinhas");
    expect(it0.arrivalLegs.map((l) => l.label).join(" ")).toMatch(/FLN/);
    expect(it0.arrivalLegs.map((l) => l.label).join(" ")).not.toMatch(/NVT/);
    expect(it0.departure!.legs.map((l) => l.label).join(" ")).toMatch(/FLN/);
  });

  it("by road: the trip ends in the city nearest home (from Curitiba, Bombinhas last)", () => {
    const plan = planCombo(trip({ de: "4106902" }), false)!;
    expect(plan.legs.map((l) => l.destino)).toEqual(["florianopolis", "bombinhas"]);
  });

  it("one list of days with a moving day: morning in the first city, the drive, afternoon in the second", () => {
    const t = trip({ de: "4106902", chegada: "own_car" });
    const it0 = buildCombo(t, null, { today: "2026-11-09" })!;
    expect(it0.days).toHaveLength(7);
    expect(it0.days.map((d) => d.number)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    const moving = it0.days[it0.combo.movingDay]!;
    const tr = it0.combo.transfer;
    expect(tr.km).toBeGreaterThan(40);
    expect(tr.km).toBeLessThan(140);
    expect(tr.byCar).toBe(true);
    // The second city moves with the same car as the first.
    expect(it0.combo.legs[1]!.version.local).toBe(it0.combo.legs[0]!.version.local);
    // Leg 1 stops end before leaving; leg 2 stops start after arriving.
    const before = moving.stops.filter((s) => s.start < tr.leaveAt);
    const after = moving.stops.filter((s) => s.start >= tr.arriveAt);
    expect(before.length + after.length).toBe(moving.stops.length);
    // The trip home leaves from the second city; the arrival is the first city's.
    expect(it0.combo.legs.map((l) => l.destino)).toEqual(["florianopolis", "bombinhas"]);
    expect(it0.departure).not.toBeNull();
  });

  it("with Bombinhas and no transport chosen, both cities get a rented car", () => {
    const it0 = buildCombo(trip({ de: "3550308", chegada: "flight" }), null, { today: "2026-11-09" })!;
    expect(it0.combo.legs.map((l) => l.version.local)).toEqual(["rental_car", "rental_car"]);
    expect(it0.combo.transfer.byCar).toBe(true);
  });

  it("costs: the arrival once, both lodgings, and the drive", () => {
    const t = trip({ de: "4106902", chegada: "own_car" });
    const it0 = buildCombo(t, null, { today: "2026-11-09" })!;
    const c = comboCosts(t, it0);
    expect(c.lines.filter((l) => l.key === "arrival")).toHaveLength(1);
    expect(c.lines.find((l) => l.key === "transfer")!.value).toBeGreaterThan(0);
    // Close to a single-city trip of the same length (same days, a drive more), never double.
    const single = { ...t, com: undefined };
    const one = itineraryCosts(single, buildItinerary(single, buildVersions(single)[0]!, { today: "2026-11-09" }));
    expect(c.total).toBeLessThan(one.total * 1.6);
    expect(c.total).toBeGreaterThan(one.total * 0.6);
  });
});

describe("Conte sua viagem: two cities joined by 'e' are a combined trip, 'ou' still asks us to pick", async () => {
  const { understand } = await import("./understand");
  it("reads the pair in text order", () => {
    expect(understand("7 dias, floripa e bombinhas, casal saindo de curitiba").trip).toMatchObject({ destino: "florianopolis", com: "bombinhas" });
    expect(understand("queremos juntar balneario camboriu com bombinhas em 6 dias").trip).toMatchObject({ destino: "balneario-camboriu", com: "bombinhas" });
    expect(understand("bombinhas ou floripa, nao sei qual").trip.destino).toBe("auto");
    // Every pair combines since 05/12/2026: Urubici + Floripa in 7 days is a combined trip, in text order.
    expect(understand("urubici e floripa 7 dias").trip).toMatchObject({ destino: "urubici", com: "florianopolis" });
  });
});

describe("every pair combines (05/12/2026)", () => {
  it("builds each pair with 2+ nights per city, a drive and every day filled", () => {
    for (const { cities: [a, b], minDays } of COMBO_PAIRS) {
      const it0 = buildCombo(trip({ destino: a, com: b, dias: Math.max(minDays, 7), chegada: "own_car", de: "4205407" }), null, { today: "2026-11-09" });
      expect(it0, `${a} + ${b}`).not.toBeNull();
      const { legs, transfer } = it0!.combo;
      expect(legs.every((l) => l.nights >= (l.destino === "urubici" ? 3 : 2)), `${a} + ${b}`).toBe(true);
      // Up the mountains: arrive by 17h (16h from April to September).
      if (legs[1]!.destino === "urubici") expect(transfer.arriveAt <= "17:00", `${a} + ${b}: chega ${transfer.arriveAt}`).toBe(true);
      expect(transfer.km, `${a} + ${b}`).toBeGreaterThan(20);
      expect(transfer.minutes, `${a} + ${b}`).toBeLessThan(6 * 60);
      expect(it0!.days.filter((d) => d.stops.length === 0), `${a} + ${b}: dia vazio`).toEqual([]);
    }
  });
});
