import { describe, expect, it } from "vitest";
import { parseTrip } from "./params";
import { travelerCount } from "./trip";
import { understand } from "./understand";

const TODAY = "2026-12-27";
const read = (t: string, lang: "pt" | "es" = "pt") => understand(t, TODAY, lang);

/** Sentences the simulated travelers wrote (27/12/2026): each one was read wrong before. */
describe("who is going", () => {
  it.each<[string, { adultos?: number; idosos?: number; criancas?: number[]; semIdade?: number }]>([
    ["oi queria uma viagem tranquila com meu marido e nosso bebe de 5 meses pra praia, 5 dias", { adultos: 2, criancas: [0] }],
    ["5 pessoas, eu esposa e filhos de 3, 8 e 14 anos, 7 dias em janeiro bombinhas", { adultos: 2, criancas: [3, 8, 14] }],
    ["eu, minha mae de 63 anos e meu bebe de 1 ano, só um final de semana em penha", { adultos: 1, idosos: 1, criancas: [1] }],
    ["eu e minha esposa somos idosos nao bebemos queremos conhecer blumenau", { adultos: 0, idosos: 2 }],
    ["4 casais pra oktoberfest blumenau 2027 fim de semana", { adultos: 8 }],
    ["eu e a patroa e o cachorro, carro proprio, uns 6 dias", { adultos: 2 }],
    ["eu a mulher e os dois guri um de 7 e outro de 10 pra ir no beto carreiro", { adultos: 2, criancas: [7, 10] }],
    ["3 dias em floripa com minha melhor amiga", { adultos: 2 }],
    ["viajar sozinha pela primeira vez, sou mulher, 4 dias em abril", { adultos: 1 }],
    ["eu e minha mãe, 4 dias em urubici", { adultos: 2 }],
    ["eu e 2 amigos em garopaba", { adultos: 3 }],
    ["somos 6 amigas, 4 dias", { adultos: 6 }],
    ["eu, minha esposa e as crianças, 5 dias em floripa", { adultos: 2, semIdade: 1 }],
    ["casal sem filhos, 5 dias em floripa", { adultos: 2, semIdade: 0 }],
  ])("%s", (text, want) => {
    const { trip, kidsWithoutAge } = read(text);
    if (want.adultos !== undefined) expect(trip.adultos).toBe(want.adultos);
    if (want.idosos !== undefined) expect(trip.idosos).toBe(want.idosos);
    if (want.criancas) expect(trip.criancas).toEqual(want.criancas);
    if (want.semIdade !== undefined) expect(kidsWithoutAge).toBe(want.semIdade);
  });

  it("a trip of seniors alone survives the URL, an empty one falls back to two adults", () => {
    const seniors = parseTrip({ adultos: "0", idosos: "2" });
    expect([seniors.adultos, seniors.idosos, travelerCount(seniors)]).toEqual([0, 2, 2]);
    expect(parseTrip({ adultos: "0" }).adultos).toBe(2);
  });
});

describe("days, destination, transport and wishes", () => {
  it("reads a single day, and not a date or a beach day", () => {
    expect(read("tenho 1 dia livre em floripa dia 20 de janeiro").trip.dias).toBe(1);
    expect(read("só um dia em blumenau").trip.dias).toBe(1);
    expect(read("quero um dia de praia em floripa").trip.dias).toBeUndefined();
  });
  it("finds the city behind the wish", () => {
    expect(read("ir no beto carreiro com as crianças").trip.destino).toBe("balneario-camboriu");
    expect(read("2 adultos y 3 chicos, camboriu 7 noches enero", "es").trip.destino).toBe("balneario-camboriu");
    expect(read("oktoberfest com amigos")).toMatchObject({ trip: { destino: "blumenau", mes: 10 } });
    expect(read("casal quer frio, vinho e lareira em julho").trip.destino).toBe("urubici");
    expect(read("frio e vinho em gramado").trip.destino).not.toBe("urubici");
  });
  it("leaves the transport open when it is undecided, and reads the bare words", () => {
    expect(read("nao sei se de avião ou de carro").trip.chegada).toBeUndefined();
    expect(read("10 dias maio casal avião e alugar carro").trip.chegada).toBe("flight");
    expect(read("garopaba junho 5 dias ônibus de sp barato").trip.chegada).toBe("bus");
    expect(read("tenho medo de avião, 5 dias em floripa").trip.chegada).toBeUndefined();
  });
  it("reads noise, pace and surf, and says what it cannot use", () => {
    const autism = read("meu filho de 6 anos é autista e nao gosta de lugar cheio e barulhento. praia, nao pode ser corrido");
    expect(autism.trip.evitar).toContain("crowds");
    expect(autism.trip.ritmo).toBe("relaxed");
    expect(autism.unused.join()).toContain("autismo");
    const surf = read("surf trip 2 amigos garopaba junho 5 dias");
    expect(surf.trip.lugares).toContain("beach_lively");
    expect(surf.unused.join()).toContain("surfe");
    expect(read("sozinha, quero segurança, trilha leve e café").unused.join()).toMatch(/segurança.*café/);
  });
});
