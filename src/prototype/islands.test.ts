import { describe, expect, it } from "vitest";
import { buildItinerary, buildVersions, placePrice, placeById } from "./engine";
import { loadDestination } from "./data";
import { placeNotes } from "./notices";
import type { TripParams } from "./params";
import { DEFAULTS } from "./query";

describe("islands by boat (04/12/2026)", () => {
  it("asked for, the Ilha do Campeche gets a morning, with the quota notice and no invented price", () => {
    loadDestination("florianopolis");
    const trip = { ...DEFAULTS, destino: "florianopolis", dias: 4, mes: 1, inicio: "2027-01-10", quero: ["ilha-do-campeche"] } as TripParams;
    const v = buildVersions(trip)[0]!;
    const it = buildItinerary(trip, v, { today: "2026-11-09" });
    const stop = it.days.flatMap((d) => d.stops).find((s) => s.place?.id === "ilha-do-campeche");
    expect(stop).toBeDefined();
    expect(stop!.notes.join(" ")).toMatch(/800/);
    expect(placePrice(placeById("florianopolis", "ilha-do-campeche")!, "conforto").kind).toBe("check");
  });

  it("each island has its notice", () => {
    for (const id of ["ilha-do-campeche", "ilha-de-anhatomirim", "ilha-joao-da-cunha-bitencourt"]) {
      expect(placeNotes(id, { month: 1, pet: false, start: "2027-01-10" }, "pt")).toHaveLength(1);
    }
  });
});

describe("islands suggested by the engine when they fit (04/12/2026)", () => {
  const idsOf = (patch: Partial<TripParams>) => {
    const trip = { ...DEFAULTS, dias: 5, mes: 1, inicio: "2027-01-10", ...patch } as TripParams;
    loadDestination(trip.destino as never);
    const v = buildVersions(trip)[0]!;
    return buildItinerary(trip, v, { today: "2026-11-09" }).days.flatMap((d) => d.stops).map((s) => s.place?.id);
  };

  it("Campeche in a summer trip that wants quiet beach or nature; never two islands", () => {
    const ids = idsOf({ destino: "florianopolis", lugares: ["beach_quiet"] });
    expect(ids).toContain("ilha-do-campeche");
    expect(ids).not.toContain("ilha-de-anhatomirim");
  });

  it("Anhatomirim for history lovers; nothing in July, with a baby or for a short trip", () => {
    expect(idsOf({ destino: "florianopolis", lugares: ["culture"] })).toContain("ilha-de-anhatomirim");
    expect(idsOf({ destino: "florianopolis", lugares: ["beach_quiet"], mes: 7, inicio: "2027-07-10" })).not.toContain("ilha-do-campeche");
    expect(idsOf({ destino: "florianopolis", lugares: ["beach_quiet"], criancas: [1] })).not.toContain("ilha-do-campeche");
    expect(idsOf({ destino: "florianopolis", lugares: ["beach_quiet"], dias: 3 })).not.toContain("ilha-do-campeche");
  });

  it("Ilha de Porto Belo in a Bombinhas summer trip", () => {
    expect(idsOf({ destino: "bombinhas", lugares: ["beach_quiet"] })).toContain("ilha-joao-da-cunha-bitencourt");
  });
});

describe("summer ice cream tip (05/12/2026)", () => {
  it("a beach day in Floripa in January gets the nearest two-source ice cream; July and the serra do not", () => {
    loadDestination("florianopolis");
    const tips = (mes: number, inicio: string) => {
      const trip = { ...DEFAULTS, destino: "florianopolis", dias: 5, mes, inicio } as TripParams;
      return buildItinerary(trip, buildVersions(trip)[0]!, { today: "2026-11-09" }).days.flatMap((d) => d.tips);
    };
    const summer = tips(1, "2027-01-11").filter((x) => x.startsWith("Sorvete por perto"));
    expect(summer.length).toBeGreaterThan(0);
    expect(new Set(summer).size).toBe(summer.length); // a different one each day
    expect(tips(7, "2027-07-12").some((x) => x.startsWith("Sorvete por perto"))).toBe(false);
  });
});
