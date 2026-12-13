import { describe, expect, it } from "vitest";
import { buildItinerary, buildVersions, dayTripOffer, pinsOf, placePrice, type Itinerary } from "./engine";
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

describe("Urubici: Corvo Branco and the Rio do Rastro day trip (02/12/2026)", () => {
  const URU = { ...DEFAULTS, destino: "urubici", dias: 4, mes: 5, adultos: 2, criancas: [], lugares: ["nature"] } as TripParams;
  const stopsOf = (it: Itinerary) => it.days.flatMap((d) => d.stops);

  it("a couple by car gets the Corvo Branco cut in the morning, with the road-works note, not marked as a request", () => {
    const it = build(URU);
    const corvo = stopsOf(it).find((s) => s.place.id === "serra-corvo-branco");
    expect(corvo, "Corvo Branco no roteiro").toBeDefined();
    expect(corvo!.slot).toBe("morning");
    expect(corvo!.requested).toBeFalsy();
    expect(corvo!.notes.join(" ")).toMatch(/SC-370/);
    // A small child: no Corvo Branco by default.
    expect(stopsOf(build({ ...URU, criancas: [3] })).some((s) => s.place.id === "serra-corvo-branco")).toBe(false);
  });

  it("offers the Rio do Rastro once (car, nature, no small child); accepted, it takes a whole middle day", () => {
    const v = buildVersions(URU)[0]!;
    const offer = dayTripOffer(URU, v, buildItinerary(URU, v, { today: "2026-11-09" }));
    expect(offer?.place).toBe("vista-da-serra-do-rio-do-rastro");
    expect(dayTripOffer({ ...URU, criancas: [4] }, v, build({ ...URU, criancas: [4] }))).toBeNull();
    expect(dayTripOffer({ ...URU, ritmo: "relaxed" }, v, build({ ...URU, ritmo: "relaxed" }))).toBeNull();
    expect(dayTripOffer({ ...URU, dias: 2 }, v, build({ ...URU, dias: 2 }))).toBeNull();
    const accepted = build({ ...URU, quero: ["vista-da-serra-do-rio-do-rastro"] });
    const i = accepted.days.findIndex((d) => d.stops.some((s) => s.place.id === "vista-da-serra-do-rio-do-rastro"));
    expect(i).toBeGreaterThan(0);
    expect(i).toBeLessThan(accepted.days.length - 1);
    const day = accepted.days[i]!;
    expect(day.stops.find((s) => s.fullDay)?.start).toBe("09:35");
    expect(day.tips.join(" ")).toMatch(/neblina/);
    // Never offered in a beach destination without a curated day trip.
    const bc = { ...DEFAULTS, destino: "bombinhas", dias: 4, mes: 1 } as TripParams;
    const bv = buildVersions(bc)[0]!;
    expect(dayTripOffer(bc, bv, buildItinerary(bc, bv, { today: "2026-11-09" }))).toBeNull();
  });
});


describe("mountain sunsets (travel-critic, 03/12/2026)", () => {
  it("Urubici: never Morro da Igreja at sunset (ICMBio hours), and the sunset spot stays near the lodging", () => {
    for (const mes of [1, 6, 7]) {
      const trip = { ...DEFAULTS, destino: "urubici", dias: 3, mes, adultos: 2, criancas: [] } as TripParams;
      const it = build(trip);
      const sunsets = it.days.flatMap((d) => d.stops.filter((s) => s.slot === "sunset"));
      expect(sunsets.some((s) => s.place.id === "morro-da-igreja"), `mês ${mes}`).toBe(false);
      for (const s of sunsets) expect(s.travel?.km ?? 0, `${s.place.id} (mês ${mes})`).toBeLessThanOrEqual(14);
    }
  });
});

describe("living Personalizar options change the itinerary (04/12/2026)", () => {
  const F = { ...DEFAULTS, destino: "florianopolis", dias: 5, mes: 3, adultos: 2, criancas: [] } as TripParams;
  const ids = (t: TripParams) => build(t).days.map((d) => d.stops.map((s) => `${s.slot}:${s.place.id}`).join("|")).join("/");

  it("one lighter day: the middle day keeps at most morning, lunch and dinner", () => {
    const it = build({ ...F, ritmo: "intense", folga: "sim" } as TripParams);
    expect(it.days[2]!.stops.every((s) => ["morning", "lunch", "dinner"].includes(s.slot))).toBe(true);
    expect(ids({ ...F, ritmo: "intense", folga: "sim" } as TripParams)).not.toBe(ids({ ...F, ritmo: "intense" } as TripParams));
  });

  it("nap: the afternoon program starts at 15h30 or later", () => {
    const kids = { ...F, ritmo: "intense", criancas: [3] } as TripParams;
    for (const s of build({ ...kids, soneca: "sim" } as TripParams).days.flatMap((d) => d.stops.filter((x) => x.slot === "afternoon"))) expect(minutes(s.start)).toBeGreaterThanOrEqual(15 * 60 + 30 - 5);
  });

  it("no driving after dark: sunset and dinner stay close to the lodging", () => {
    const t = { ...F, chegada: "own_car", dirigir: "sem_noite" } as TripParams;
    const it = build(t);
    for (const s of it.days.flatMap((d) => d.stops.filter((x) => x.slot === "sunset"))) expect(s.travel?.km ?? 0).toBeLessThanOrEqual(20);
  });

  it("free places first changes the picks of a paying itinerary, and light trails exclude hard ones", () => {
    const paidCount = (t: TripParams) => {
      const it = build(t);
      return it.days.flatMap((d) => d.stops).filter((x) => x.role !== "meal" && x.role !== "night" && placePrice(x.place, it.version.category).kind === "range").length;
    };
    const paid = { ...F, destino: "blumenau", lugares: ["culture"], ritmo: "intense" } as TripParams;
    expect(paidCount(paid)).toBeGreaterThan(0);
    expect(paidCount({ ...paid, gratis: "free" } as TripParams)).toBeLessThan(paidCount(paid));
    const hikers = { ...F, lugares: ["nature"], conhece: "knows_well" } as TripParams;
    expect(ids({ ...hikers, trilha: "leve" } as TripParams)).not.toBe(ids({ ...hikers, trilha: "pesada" } as TripParams));
  });
});

describe("Dia mais leve (06/12/2026)", () => {
  it("almost every longer trip gets a calmer middle day; the traveler can keep the pace", async () => {
    const { lightDays } = await import("./engine");
    const t = (patch: Partial<TripParams>) => ({ ...DEFAULTS, ...patch }) as TripParams;
    expect([...lightDays(t({ dias: 5 }), 5)]).toEqual([2]);
    expect([...lightDays(t({ dias: 4 }), 4)]).toEqual([]);
    expect([...lightDays(t({ dias: 4, criancas: [4] }), 4)]).toEqual([2]);
    expect([...lightDays(t({ dias: 8 }), 8)]).toEqual([2, 5]);
    expect([...lightDays(t({ dias: 6, ritmo: "intense" }), 6)]).toEqual([]);
    expect([...lightDays(t({ dias: 6, folga: "nao" }), 6)]).toEqual([]);
    expect([...lightDays(t({ dias: 4, folga: "sim" }), 4)]).toEqual([2]);
    // Never the proposal day.
    expect([...lightDays(t({ dias: 5, ocasiao: "proposal" }), 5)]).toEqual([3]);
  });
});

describe("rain plan: sheltered and near (13/12/2026)", () => {
  const km = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => {
    const r = Math.PI / 180;
    const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
    return 12742 * Math.asin(Math.sqrt(h));
  };
  const OPEN_AIR = ["fortaleza-de-sao-jose-da-ponta-grossa", "museu-arqueologico-ao-ar-livre-costao-do-santinho", "museu-ao-ar-livre-de-oficinas-liticas", "jardim-botanico-de-florianopolis"];

  it("never an open-air museum, and a far plan always says the distance", () => {
    let plans = 0;
    for (const destino of ["florianopolis", "garopaba", "urubici", "blumenau"] as const)
      for (const mes of [1, 7])
        for (const version of buildVersions({ ...DEFAULTS, destino, dias: 6, mes } as TripParams)) {
          const it = buildItinerary({ ...DEFAULTS, destino, dias: 6, mes } as TripParams, version, { today: "2026-11-09" });
          for (const day of it.days) {
            if (!day.rainPlan) continue;
            plans++;
            expect(OPEN_AIR).not.toContain(day.rainPlan.id);
            const program = day.stops.find((s) => s.role !== "meal" && s.role !== "night");
            const nearest = Math.min(km(it.baseGeo, day.rainPlan.geo), program ? km(program.place.geo, day.rainPlan.geo) : Infinity);
            expect(day.rainFarKm !== null, `${destino} ${day.rainPlan.id} a ${nearest.toFixed(1)} km`).toBe(nearest > 12);
          }
        }
    expect(plans).toBeGreaterThan(50);
  });

  it("an old link pinned to an open-air plan gets a sheltered one", () => {
    const t = { ...DEFAULTS, destino: "florianopolis", dias: 4, mes: 1 } as TripParams;
    const version = buildVersions(t)[0]!;
    const pins = pinsOf(buildItinerary(t, version, { today: "2026-11-09" }));
    pins[1]!.rain = OPEN_AIR[0]!;
    const again = buildItinerary(t, version, { today: "2026-11-09", pins });
    expect(OPEN_AIR).not.toContain(again.days[1]!.rainPlan?.id);
  });
});
