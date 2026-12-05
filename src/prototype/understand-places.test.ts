import { describe, expect, it } from "vitest";
import { catalogOf } from "./engine";
import { loadDestination } from "./data";
import { matchPlaces } from "./understand-places";

const floripa = catalogOf("florianopolis");
const match = (text: string) => matchPlaces(text, floripa);

describe("matchPlaces (Conte sua viagem → Não quero perder)", () => {
  it("finds places by their full name, in text order", () => {
    expect(match("Queremos muito ver a Ponte Hercílio Luz e ir na Praia da Armação")).toEqual(["ponte-hercilio-luz", "praia-da-armacao"]);
  });

  it("reads a neighborhood only when said as a walk", () => {
    expect(match("quero dar uma volta em Jurerê e passear no Ribeirão da Ilha")).toEqual(["bairro-jurere", "bairro-ribeirao-da-ilha"]);
    expect(match("vamos ficar em jurere")).not.toContain("bairro-jurere");
  });

  it("ignores generic words and keeps the longest name", () => {
    expect(match("5 dias no centro, praia e trilha")).toEqual([]);
    const mole = match("adoramos a Praia Mole");
    expect(mole).toHaveLength(1);
  });

  it("finds nothing in a text without places", () => {
    expect(match("5 dias em Floripa em março, eu e minha namorada, saindo de Curitiba, até R$ 4 mil.")).toEqual([]);
  });
});

describe("names as people say them (user interview, 04/12/2026)", () => {
  it("drops the town or 'World' at the end and the kind at the start of a long name", () => {
    loadDestination("balneario-camboriu");
    loadDestination("urubici");
    expect(matchPlaces("familia com 2 criancas, queremos ir no beto carrero, 4 dias", catalogOf("balneario-camboriu"))).toContain("beto-carrero-world");
    expect(match("floripa 4 dias, quero ir no projeto tamar")).toContain("projeto-tamar-florianopolis");
    expect(matchPlaces("5 dias em urubici, quero ver a serra do rio do rastro e o morro da igreja", catalogOf("urubici"))).toEqual(["vista-da-serra-do-rio-do-rastro", "morro-da-igreja"]);
  });

  it("a neighborhood said as a visit counts; staying there does not", () => {
    expect(match("queremos conhecer a lagoa da conceição e a praia do campeche")).toEqual(["bairro-lagoa-da-conceicao", "praia-do-campeche"]);
    expect(match("vamos ficar na lagoa da conceição")).toEqual([]);
  });
});

describe("islands by boat (04/12/2026)", () => {
  it("the text finds them, by the names people use", () => {
    expect(match("floripa 4 dias, quero ir na ilha do campeche e conhecer anhatomirim")).toEqual(["ilha-do-campeche", "ilha-de-anhatomirim"]);
    loadDestination("bombinhas");
    expect(matchPlaces("bombinhas 4 dias, quero ir na ilha de porto belo", catalogOf("bombinhas"))).toContain("ilha-joao-da-cunha-bitencourt");
  });
});
