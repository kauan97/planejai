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

  it("one must-see pulls the lodging on a short trip, whatever the profile, in every city", () => {
    const QUIET = { lugares: ["beach_quiet", "nature"], badalado: "hidden", ritmo: "relaxed" } as Partial<TripParams>;
    const FAMILY = { criancas: [6, 9], chegada: "own_car" } as Partial<TripParams>;
    const FOOD = { lugares: ["gastronomy", "culture"], noite: ["sunset_drinks"], comida: ["local"] } as Partial<TripParams>;
    const cases: [Partial<TripParams>, string, string][] = [
      [{}, "praia-da-barra-da-lagoa", "Lagoa da Conceição"],
      [{}, "praia-dos-ingleses", "Jurerê"],
      [{ destino: "blumenau" }, "parque-natural-municipal-freymund-germer", "Centro de Pomerode"],
    ];
    for (const [where, place, base] of cases)
      for (const profile of [QUIET, FAMILY])
        for (const dias of [3, 5]) expect(buildVersions(trip({ ...where, ...profile, dias, quero: [place] }))[0]!.baseName, `${place} ${dias}`).toBe(base);
    expect(buildVersions(trip({ ...FOOD, dias: 3, quero: ["praia-da-barra-da-lagoa"] }))[0]!.baseName).toBe("Lagoa da Conceição");
    // Itapirubá (Imbituba): never from the Centro de Garopaba, 35 km away, even for a family.
    expect(buildVersions(trip({ ...FAMILY, destino: "garopaba", quero: ["praia-de-itapiruba-norte"] }))[0]!.id).toBe("rosa");
    // São Joaquim: the base opens for who wants to see something there, without asking for wineries.
    expect(buildVersions(trip({ destino: "urubici", chegada: "own_car", dias: 3, quero: ["belvedere"] }))[0]!.id).toBe("vinhos");
    expect(buildVersions(trip({ destino: "urubici", ...FAMILY, dias: 3, quero: ["belvedere"] })).map((v) => v.id)).not.toContain("vinhos");
  });

  it("a longer trip has a day for the far must-see, and a whole-day outing never moves the base", () => {
    const quiet = { lugares: ["beach_quiet", "nature"], badalado: "hidden" } as Partial<TripParams>;
    expect(buildVersions(trip({ ...quiet, dias: 9, quero: ["praia-da-barra-da-lagoa"] }))[0]!.id).toBe("sossego");
    const park = { destino: "balneario-camboriu", lugares: ["beach_quiet"], badalado: "hidden", dias: 4 } as Partial<TripParams>;
    expect(buildVersions(trip({ ...park, quero: ["beto-carrero-world"] }))[0]!.baseId).toBe(buildVersions(trip(park))[0]!.baseId);
  });

  it("the card says how far the must-see is, or that it is close", () => {
    const [first, ...rest] = buildVersions(trip({ dias: 3, quero: ["praia-da-barra-da-lagoa"] }));
    expect(first!.reasons[0]).toContain("perto do que vocês não querem perder: Praia da Barra da Lagoa");
    expect(rest.find((v) => v.baseId !== first!.baseId)!.reasons[0]).toMatch(/Praia da Barra da Lagoa, .* fica a ~\d+ km/);
    expect(buildVersions(trip({ dias: 3 }))[0]!.reasons.join()).not.toContain("querem perder");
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
