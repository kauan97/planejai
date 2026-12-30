import { describe, expect, it } from "vitest";
import { DESTINATION_IDS, type DestinationId } from "@/data/destinations";
import { buildItinerary, buildVersions, isSkipped, placeById, skipsCuisine } from "./engine";
import type { RuntimePlace as Candidate } from "./runtime";
import { LOCAL_FACTS } from "./local-facts";
import { DEFAULTS } from "./query";
import type { TripParams } from "./params";
import { decodeTrip } from "./trip";

const at = { today: "2026-12-29" };
const house = (name: string, cuisine?: string) => ({ id: "x", name, kind: "restaurant", tags: cuisine ? { cuisine } : {} }) as unknown as Candidate;

/** "Evitar" frutos do mar and japonês kept bringing them (tech lead, 29/12/2026). */
describe("a kind of food to skip", () => {
  it("is read from the tag and from the name", () => {
    for (const name of ["Rancho do Camarão", "Restaurante O Pescador", "Ostradamus", "Casa da Lagosta", "Sabor do Mar", "Peixaria do Zé", "Truticultura e Trutaria", "Restaurante LuLa", "Moenda Calamares"]) expect(skipsCuisine(house(name), "seafood"), name).toBe(true);
    for (const name of ["Temakeria Makis", "Sushi Yuzu", "Vibe Poke", "Oriental Lounge"]) expect(skipsCuisine(house(name), "japanese"), name).toBe(true);
    for (const name of ["Restaurante Beira Mar", "Nostra Pizza", "Mar Massas", "Frutos de Goiás", "Café Mariscal", "Alma Al Mare"]) expect(skipsCuisine(house(name), "seafood"), name).toBe(false);
    for (const name of ["Orientales Carnes y Vinos", "Casa Orientales"]) expect(skipsCuisine(house(name), "japanese"), name).toBe(false);
  });

  it("knows the seafood houses whose tag and name do not say so", () => {
    for (const destino of DESTINATION_IDS) {
      const houses = [...(LOCAL_FACTS[destino].seafoodHouses ?? []), ...(LOCAL_FACTS[destino].uncheckedMenu ?? [])];
      buildVersions({ ...DEFAULTS, destino } as TripParams);
      for (const id of houses) {
        const place = placeById(destino, id);
        expect(place, `${destino}/${id}`).toBeTruthy();
        expect(skipsCuisine(place!, "seafood"), id).toBe(true);
        expect(skipsCuisine(place!, "japanese"), id).toBe(false);
      }
    }
  });

  it("leaves out, on the coast, the regional houses whose menu was not checked", () => {
    const seafood = (name: string, cuisine?: string) => skipsCuisine(house(name, cuisine), "seafood");
    for (const destino of ["florianopolis", "bombinhas", "balneario-camboriu", "garopaba"] as const) {
      buildVersions({ ...DEFAULTS, destino } as TripParams);
      expect(seafood("Petiscão", "regional"), destino).toBe(true);
      expect(seafood("Casa Verde", "brazilian;regional"), destino).toBe(true);
      expect(seafood("Koncha Marinha Petiscaria"), destino).toBe(true);
      expect(seafood("Uai de Minas", "regional"), destino).toBe(false);
      expect(seafood("Ponto X", "regional;burger"), destino).toBe(false);
      expect(seafood("Rancho Lanches"), destino).toBe(false);
      expect(skipsCuisine(house("Petiscão", "regional"), "japanese"), destino).toBe(false);
    }
    for (const destino of ["urubici", "blumenau"] as const) {
      buildVersions({ ...DEFAULTS, destino } as TripParams);
      expect(seafood("Petiscão", "regional"), destino).toBe(false);
    }
  });

  it("takes sushi, temaki and poke out with seafood, unless Japanese food was asked for", () => {
    const raw = [house("Sushi Yuzu"), house("Temakeria Makis"), house("Vibe Poke"), house("Asahi", "japanese"), house("Aloha", "hawaiian")];
    for (const p of raw) {
      expect(isSkipped({ cozinha: [], semcozinha: ["seafood"] }, p), p.name).toBe(true);
      expect(isSkipped({ cozinha: ["japanese"], semcozinha: ["seafood"] }, p), p.name).toBe(false);
      expect(isSkipped({ cozinha: [], semcozinha: ["burger"] }, p), p.name).toBe(false);
    }
    // One way only: who skips Japanese food still gets fish, and asking for Japanese food does not bring fish back.
    expect(isSkipped({ cozinha: [], semcozinha: ["japanese"] }, house("Rancho do Camarão"))).toBe(false);
    expect(isSkipped({ cozinha: ["japanese"], semcozinha: ["seafood"] }, house("Rancho do Camarão"))).toBe(true);
  });

  const check = (t: TripParams, where: string) => {
    const wrong: string[] = [];
    for (const v of buildVersions(t))
      for (const [i, d] of buildItinerary(t, v, at).days.entries())
        for (const s of d.stops) if ((s.place.kind === "restaurant" || s.place.kind === "bar") && isSkipped(t, s.place)) wrong.push(`${where}/${v.id}/${i + 1}/${s.slot}: ${s.place.name}`);
    return wrong;
  };

  it("never comes in the trip that reported it, nor in its “Trocar”", () => {
    const t = decodeTrip(new URLSearchParams("dias=7&hosp=gaivotas-praia-hotel&chegada=own_car&ida=manha&volta=tarde&lugares=beach_lively,nature&ritmo=balanced&horario=early&comida=local,quiet&cozinha=burger,pizza_pasta,steak_house&semcozinha=japanese,seafood&noite=sunset_drinks&locomocao=own_car&evitar=alcohol,dirt_roads&trilha=media&folga=sim&versao=gastronomia"));
    expect(check(t, "link")).toEqual([]);
    const it = buildItinerary(t, buildVersions(t)[0]!, at);
    // Walk "Trocar" on every meal: each option shown is built with the pin and must also be of another kind.
    const seen = new Set(it.days.flatMap((d) => d.stops.filter((s) => s.role === "meal").flatMap((s) => s.alternatives)));
    const skipped = [...seen].filter((id) => isSkipped(t, placeById(t.destino as DestinationId, id)!));
    expect(skipped).toEqual([]);
    expect(it.days.every((d) => d.stops.some((s) => s.role === "meal"))).toBe(true);
  });

  it.each(DESTINATION_IDS)("%s: skipped in every version, and no meal is lost", (destino) => {
    for (const patch of [{ comida: ["local"] }, { dias: 6, chegada: "own_car", locomocao: "own_car" }, { criancas: [3], orcamento: 3000 }, { categoria: "luxo" }] as Partial<TripParams>[]) {
      const base = { ...DEFAULTS, destino, dias: 4, mes: 3, ...patch } as TripParams;
      const meals = (x: TripParams) => buildItinerary(x, buildVersions(x)[0]!, at).days.flatMap((d) => d.stops).filter((s) => s.role === "meal").length;
      const expected = meals(base);
      for (const semcozinha of [["japanese", "seafood"], ["seafood"]] as TripParams["semcozinha"][]) {
        const t = { ...base, semcozinha };
        expect(check(t, destino)).toEqual([]);
        expect(meals(t)).toBeGreaterThanOrEqual(expected);
      }
    }
  });
});
