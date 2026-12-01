import { describe, expect, it } from "vitest";
import { catalogOf } from "./engine";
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
