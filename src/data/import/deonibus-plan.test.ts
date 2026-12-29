import { describe, expect, it } from "vitest";
import { borrowFromNeighbor, indexRoutes, missingRoutes, planTrip, type City, type Planner } from "./deonibus-plan";

const city = (name: string, region: string, lat: number, lng: number): City => ({ id: name, name, region, geo: { lat, lng } });
const CITIES: [string, City][] = [
  ["caraguatatuba-sp", city("Caraguatatuba", "SP", -23.62, -45.41)],
  ["ilhabela-sp", city("Ilhabela", "SP", -23.78, -45.36)],
  ["sao-paulo-sp", city("São Paulo", "SP", -23.55, -46.63)],
  ["belo-horizonte-mg", city("Belo Horizonte", "MG", -19.92, -43.94)],
  ["curitiba-pr", city("Curitiba", "PR", -25.43, -49.27)],
  ["itapema-sc", city("Itapema", "SC", -27.09, -48.61)],
  ["balneario-camboriu-sc", city("Balneário Camboriú", "SC", -26.99, -48.63)],
  ["bombinhas-sc", city("Bombinhas", "SC", -27.14, -48.51)],
];
const BC = { id: "balneario-camboriu", base: "balneario-camboriu-sc" };
const BOMBINHAS = { id: "bombinhas", base: "bombinhas-sc" };

/** `empty`: routes with a page but no bus on sale. */
function planner(pairs: [string, string][], empty: string[] = []): Planner {
  const cities = new Map(CITIES);
  const routes = indexRoutes(pairs, new Set(cities.keys()));
  return { cities, routes, sold: async (key) => routes.get(key)?.find((p) => !empty.includes(p.join(">"))) ?? null };
}

describe("DeÔnibus tickets (28/12/2026)", () => {
  it("Caraguatatuba → Balneário Camboriú: no direct route, two tickets with the change in São Paulo", async () => {
    const plan = await planTrip(
      planner([
        ["caraguatatuba-sp", "sao-paulo-sp-todos"],
        ["sao-paulo-sp-todos", "balneario-camboriu-sc"],
        ["balneario-camboriu-sc", "sao-paulo-sp-todos"],
        // The wrong way: never offered.
        ["caraguatatuba-sp", "belo-horizonte-mg"],
        ["belo-horizonte-mg", "balneario-camboriu-sc"],
      ]),
      "caraguatatuba-sp",
      BC,
    );
    expect(plan).toEqual({
      legs: [
        { from: "caraguatatuba-sp", to: "sao-paulo-sp-todos", leaves: "Caraguatatuba", arrives: "São Paulo", back: false },
        { from: "sao-paulo-sp-todos", to: "balneario-camboriu-sc", leaves: "São Paulo", arrives: "Balneário Camboriú", back: true },
      ],
    });
  });

  it("the direct route wins; one with a page but no bus on sale does not count", async () => {
    const pairs: [string, string][] = [["curitiba-pr", "bombinhas-sc"], ["curitiba-pr", "balneario-camboriu-sc"], ["curitiba-pr", "itapema-sc"]];
    expect((await planTrip(planner(pairs), "curitiba-pr", BOMBINHAS))!.legs.map((l) => l.arrives)).toEqual(["Bombinhas"]);
    expect((await planTrip(planner(pairs, ["curitiba-pr>bombinhas-sc"]), "curitiba-pr", BOMBINHAS))!.legs.map((l) => l.arrives)).toEqual(["Balneário Camboriú"]);
  });

  it("nothing on sale: no plan, and nothing to the city the trip starts in", async () => {
    expect(await planTrip(planner([["curitiba-pr", "balneario-camboriu-sc"]], ["curitiba-pr>balneario-camboriu-sc"]), "curitiba-pr", BC)).toBeNull();
    expect(await planTrip(planner([]), "balneario-camboriu-sc", BC)).toBeNull();
    expect(await planTrip(planner([]), "balneario-camboriu-sc", BOMBINHAS)).toBeNull();
  });

  it("prefers the whole-city form over one terminal, and ignores airports and neighborhoods", () => {
    const routes = indexRoutes([["sao-paulo-sp-rodoviaria-tiete", "curitiba-pr"], ["sao-paulo-sp-todos", "curitiba-pr"], ["sao-paulo-sp-aeroporto-de-congonhas-cgh", "curitiba-pr"]], new Set(["sao-paulo-sp", "curitiba-pr"]));
    expect(routes.get("sao-paulo-sp>curitiba-pr")!.map(([f]) => f)).toEqual(["sao-paulo-sp-todos", "sao-paulo-sp-rodoviaria-tiete"]);
  });

  it("a city with nothing on sale starts in the nearest one that has it, never far away", () => {
    const c = new Map(CITIES);
    const plan = { legs: [{ from: "caraguatatuba-sp", to: "x-sc", leaves: "Caraguatatuba", arrives: "X", back: false }] };
    const planned = [{ city: c.get("caraguatatuba-sp")!, plan }];
    const bc = c.get("balneario-camboriu-sc")!.geo;
    expect(borrowFromNeighbor(c.get("ilhabela-sp")!, planned, bc)).toEqual({ start: "Caraguatatuba", ...plan });
    expect(borrowFromNeighbor(c.get("curitiba-pr")!, planned, bc)).toBeNull();
  });

  it("the weekly check names the routes we link that left their site", () => {
    const leg = (from: string, to: string) => ({ from, to, leaves: from, arrives: to, back: true });
    const plans = { a: { bc: { legs: [leg("x-sp", "y-sp"), leg("y-sp", "z-sc")] } }, b: { bc: { legs: [leg("y-sp", "z-sc")] } } };
    expect(missingRoutes(plans, [["y-sp", "z-sc"], ["y-sp", "x-sp"]])).toEqual({ total: 2, missing: ["x-sp/y-sp"] });
  });
});
