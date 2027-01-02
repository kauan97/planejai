import { describe, expect, it } from "vitest";
import { DESTINATION_IDS } from "../data/destinations";
import { includeOptions } from "./engine";
import { quizIncludes } from "./quiz-includes";
import { decodeTrip } from "./trip";

const GROUPS: Record<string, Record<string, string>> = {
  couple: {},
  solo: { adultos: "1" },
  six: { adultos: "6" },
  eight: { adultos: "6", criancas: "11,12" },
  ten: { adultos: "10" },
  baby: { criancas: "0" },
  toddler: { criancas: "1" },
  two: { criancas: "2" },
  six_years: { criancas: "6" },
  ten_years: { criancas: "10" },
  mixed: { criancas: "1,12" },
  pregnant: { gest: "1" },
  pet: { pet: "1" },
  accessible: { mobilidade: "1" },
  seniors: { adultos: "0", idosos: "2" },
  backpacker: { categoria: "mochileiro" },
  luxury: { categoria: "luxo" },
  no_alcohol: { evitar: "alcohol" },
};

describe("quizIncludes", () => {
  it.each(DESTINATION_IDS)("never offers in %s what the itinerary cannot include", (destino) => {
    for (const [name, extra] of Object.entries(GROUPS)) {
      for (const mes of ["1", "7"]) {
        for (const dias of ["1", "2", "3", "5"]) {
          const t = decodeTrip({ destino, dias, mes, ...extra });
          const offered = quizIncludes(destino, { adultos: t.adultos + t.idosos, criancas: t.criancas, gest: t.gest, pet: t.pet, mobilidade: t.mobilidade, evitar: t.evitar });
          const has = includeOptions(t);
          expect(offered.filter((kind) => !has.includes(kind)), `${destino} ${name} month ${mes}, ${dias} days`).toEqual([]);
        }
      }
    }
  });

  it("offers nothing before a destination, no alcohol with kids or a pregnant traveler", () => {
    expect(quizIncludes("auto", { adultos: 2, criancas: [] })).toEqual([]);
    for (const group of [{ adultos: 2, criancas: [8] }, { adultos: 2, criancas: [], gest: true }]) {
      expect(quizIncludes("blumenau", group)).not.toContain("brewery");
      expect(quizIncludes("urubici", group)).not.toContain("winery");
    }
  });
});
