import { beforeAll, describe, expect, it } from "vitest";
import { DESTINATION_IDS } from "../data/destinations";
import { loadDestination, loadOrigins } from "./data";
import { buildItinerary, buildVersions } from "./engine";
import type { TripParams } from "./params";
import { DEFAULTS } from "./query";

const trip = (over: Partial<TripParams>): TripParams => ({ ...DEFAULTS, dias: 5, mes: 2, ...over });
const NORTH = { quero: ["bairro-santinho", "praia-dos-ingleses"], lugares: ["culture", "gastronomy", "nature"], noite: ["live_music", "sunset_drinks"], chegada: "own_car" } as Partial<TripParams>;

beforeAll(async () => {
  for (const id of DESTINATION_IDS) await loadDestination(id);
  await loadOrigins();
});

describe("lodging where the must-sees are (tech lead, 13/12/2026)", () => {
  it("Ingleses and Santinho: the first version sleeps in Ingleses and says why", () => {
    const versions = buildVersions(trip(NORTH));
    expect(versions[0]!.baseName).toBe("Ingleses");
    expect(versions[0]!.pitch).toContain("Praia dos Ingleses");
    expect(versions.map((v) => v.id)).toContain("gastronomia");
    const asked = buildItinerary(trip(NORTH), versions[0]!, { today: "2026-11-09" }).days.flatMap((d) => d.stops.filter((s) => s.requested));
    expect(asked.map((s) => s.place.id).sort()).toEqual(["bairro-santinho", "praia-dos-ingleses"]);
  });

  it("a ready-made base that is already close wins over a new one", () => {
    expect(buildVersions(trip({ quero: ["praia-do-campeche", "praia-da-joaquina"] }))[0]!.id).toBe("sossego");
    expect(buildVersions(trip({ destino: "garopaba", quero: ["bairro-centro"] }))[0]!.id).toBe("familia");
  });

  it("works in the other cities: one neighborhood is enough", () => {
    expect(buildVersions(trip({ destino: "bombinhas", quero: ["bairro-mariscal"] }))[0]!.baseName).toBe("Mariscal");
    expect(buildVersions(trip({ destino: "balneario-camboriu", quero: ["bairro-meia-praia"] }))[0]!.baseName).toBe("Meia Praia");
  });

  it("must-sees spread over the island, a single beach, only sights or an own booking keep the usual bases", () => {
    const ready = ["sossego", "agito", "familia", "gastronomia"];
    for (const quero of [["praia-dos-ingleses", "praia-da-joaquina"], ["praia-dos-ingleses"], ["ponte-hercilio-luz"], []])
      for (const v of buildVersions(trip({ quero }))) expect(ready, quero.join()).toContain(v.id.replace("-economica", ""));
  });

  it("over the budget when the usual base fits, it comes second", () => {
    const free = buildVersions(trip(NORTH));
    const near = free[0]!.costs.total;
    const usual = free.find((v) => !v.id.startsWith("perto-"))!.costs.total;
    for (const orcamento of [near, usual, 4000]) {
      const first = buildVersions(trip({ ...NORTH, orcamento }))[0]!;
      if (!first.id.startsWith("perto-")) expect(first.costs.total).toBeLessThanOrEqual(orcamento);
    }
  });
});
