import { beforeAll, describe, expect, it } from "vitest";
import { DESTINATION_IDS, LISTED_IDS, type DestinationId } from "../data/destinations";
import { tripBrief } from "./brief";
import { chooseDestination, cityReason, rankDestinations } from "./choose-destination";
import { loadDestination, loadOrigins } from "./data";
import { buildItinerary, buildVersions, mainVersionCost } from "./engine";
import { parseTrip, type TripParams } from "./params";
import { DEFAULTS, tripQuery } from "./query";
import { destinoOf } from "./recommend";

beforeAll(async () => {
  for (const id of DESTINATION_IDS) await loadDestination(id);
  await loadOrigins();
});

const trip = (over: Partial<TripParams> = {}): TripParams => ({ ...DEFAULTS, destino: "auto", ...over });
const pick = (over: Partial<TripParams>) => chooseDestination(trip(over), true);

/** Every kind of trip the rules look at. */
const GRID: TripParams[] = [];
for (const mes of [1, 4, 7, 10])
  for (const lugares of [[], ["beach_quiet"], ["beach_lively"], ["nature"], ["culture", "gastronomy"]] as TripParams["lugares"][])
    for (const criancas of [[], [2], [8]])
      for (const locomocao of ["any", "rental_car", "public_transit", "ride_hailing", "walk_bike"] as const)
        for (const [de, dias, orcamento, categoria] of [
          ["3550308", 4, 3000, "any"],
          ["4106902", 5, 8000, "conforto"],
          ["4314902", 2, undefined, "economico"],
          ["4205407", 3, 2000, "mochileiro"],
        ] as const)
          GRID.push(trip({ mes, lugares, criancas, locomocao, de, dias, orcamento, categoria }));

describe("Me recomende: who cannot be the answer", () => {
  it("never a place that needs a car without one, nor rough sea with a toddler", () => {
    for (const t of GRID) {
      const { id, second } = chooseDestination(t, true);
      expect(second).not.toBe(id);
      for (const city of [id, second]) {
        if (["public_transit", "ride_hailing", "walk_bike"].includes(t.locomocao)) expect(["urubici", "bombinhas", "garopaba"]).not.toContain(city);
        if (t.criancas.includes(2)) expect(city).not.toBe("garopaba");
        if (t.lugares.includes("beach_quiet")) expect(["urubici", "blumenau"]).not.toContain(city);
        if (t.dias < 3) expect(city).not.toBe("urubici");
      }
    }
    expect(pick({ gest: true, lugares: ["nature"], evitar: ["crowds"] }).id).not.toBe("garopaba");
  });
});

describe("Me recomende: the best match", () => {
  it.each<[string, Partial<TripParams>, DestinationId]>([
    ["small child, no car, January", { de: "4106902", criancas: [4], locomocao: "public_transit", lugares: ["beach_quiet"] }, "balneario-camboriu"],
    ["toddler, quiet beach", { criancas: [2], lugares: ["beach_quiet"] }, "bombinhas"],
    ["honeymoon in July", { mes: 7, ocasiao: "honeymoon", lugares: ["nature"] }, "urubici"],
    ["culture and food in October", { de: "4314902", mes: 10, lugares: ["culture", "gastronomy"] }, "florianopolis"],
    ["culture in May", { mes: 5, lugares: ["culture"] }, "blumenau"],
    ["friends who want clubs in July", { mes: 7, lugares: ["nature"], noite: ["party"] }, "florianopolis"],
    ["whale season, quiet beach and nature", { mes: 9, lugares: ["beach_quiet", "nature"] }, "garopaba"],
    ["away from the crowds in January", { mes: 1, lugares: ["nature"], evitar: ["crowds"] }, "garopaba"],
    ["nothing chosen in April", { mes: 4 }, "florianopolis"],
  ])("%s", (_, over, id) => expect(pick(over).id).toBe(id));
});

describe("Me recomende: the budget", () => {
  it("the Londrina couple (p48) gets a city that fits, and hears about the one that did not", () => {
    const t = trip({ de: "4113700", dias: 5, mes: 6, categoria: "economico", orcamento: 4000, lugares: ["nature", "gastronomy"] });
    expect(chooseDestination(t, true)).toEqual({ id: "florianopolis", second: "urubici", fits: true, overBudget: "urubici" });
    expect(chooseDestination({ ...t, orcamento: undefined }, true).id).toBe("urubici");
    expect(chooseDestination(t, false)).toMatchObject({ id: "urubici", fits: null });
  });

  it("only changes the city when the new one fits", () => {
    for (const t of GRID) {
      const { id, overBudget, fits } = chooseDestination(t, true);
      const best = rankDestinations(t)[0]!;
      if (id === best) continue;
      expect(overBudget).toBe(best);
      expect(fits).toBe(true);
      expect(mainVersionCost(t, id)).toBeLessThanOrEqual(t.orcamento!);
      expect(mainVersionCost(t, best)).toBeGreaterThan(t.orcamento!);
    }
  });

  it("the configuration-only cost equals the first version's, in every city", () => {
    for (const t of [...GRID, trip({ mes: 7, dias: 4, ocasiao: "honeymoon", inclui: ["winery"], lugares: ["gastronomy"], chegada: "own_car" })])
      for (const id of LISTED_IDS) expect(mainVersionCost(t, id), `${id} ${tripQuery(t)}`).toBe(buildVersions({ ...t, destino: id })[0]!.costs.total);
  });
});

describe("the city stays once chosen", () => {
  const chosen: TripParams = { ...trip({ mes: 7, lugares: ["nature"] }), destino: "urubici", rec: true };

  it("through the URL and any edit", () => {
    expect(parseTrip(new URLSearchParams(tripQuery(chosen)))).toEqual(chosen);
    for (const edit of [{ locomocao: "public_transit" }, { orcamento: 1000 }, { lugares: ["beach_lively"] }, { mes: 1 }] as Partial<TripParams>[])
      expect(destinoOf(parseTrip(new URLSearchParams(tripQuery({ ...chosen, ...edit }))))).toBe("urubici");
  });

  it("never promises Beto Carrero to who has no car", () => {
    expect(cityReason(trip({ criancas: [6], locomocao: "public_transit" }), "balneario-camboriu")).not.toContain("Beto Carrero");
    expect(cityReason(trip({ criancas: [6] }), "balneario-camboriu")).toContain("Beto Carrero");
  });

  it("an old link with destino=auto keeps the old rules", () => {
    expect(destinoOf(trip({ mes: 7, locomocao: "public_transit" }))).toBe("blumenau");
    expect(destinoOf(trip({ mes: 1, criancas: [4], locomocao: "public_transit" }))).toBe("bombinhas");
  });

  it("the PDF says why, in both languages, with no amount that could get old", () => {
    for (const lang of ["pt", "es"] as const) {
      const t: TripParams = { ...chosen, lang, orcamento: 9000 };
      const brief = tripBrief(t, buildItinerary(t, buildVersions(t)[0]!, { today: "2026-11-09" }));
      expect(brief.why[0]).toContain("Urubici");
      for (const id of LISTED_IDS) expect(cityReason(t, id)).not.toMatch(/R\$|undefined/);
    }
  });
});
