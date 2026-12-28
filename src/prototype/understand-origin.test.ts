import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { RUNTIME_ORIGINS } from "./runtime/manifest";
import { registerOriginIndex, type OriginIndex } from "./origins";
import { understand } from "./understand";

registerOriginIndex(JSON.parse(readFileSync(`public${RUNTIME_ORIGINS.index}`, "utf8")) as OriginIndex);
const TODAY = "2026-12-14";
const pt = (t: string) => understand(t, TODAY).originName;
const es = (t: string) => understand(t, TODAY, "es").originName;

describe("origin dropped in the text (simulated travelers, 27/12/2026)", () => {
  it.each([
    ["5 pessoas, eu esposa e filhos de 3, 8 e 14 anos, ribeirão preto, 7 dias em janeiro bombinhas gastando no maximo 6 mil", "ribeirao preto"],
    ["despedida de solteira 6 amigas de BH queremos balada e praia 4 dias em março em balneario ou floripa", "belo horizonte"],
    ["meu filho de 6 anos é autista. somos eu, meu marido e ele, de londrina de carro, 5 dias em março, praia", "londrina"],
    ["viajar sozinha pela primeira vez, sou mulher, saindo de sp, 4 dias em abril", "sao paulo"],
    ["eu e a patroa e o cachorro, cascavel, carro proprio, uns 6 dias bom e barato sc", "cascavel"],
    ["casal, ela vegana e ele celiaco sem gluten, curitiba, 3 dias em garopaba em maio de carro", "curitiba"],
    ["eu e minha esposa somos idosos nao bebemos queremos conhecer blumenau e pomerode de chapeco 4 dias setembro", "chapeco"],
    ["4 casais de maringa pra oktoberfest blumenau 2027 fim de semana", "maringa"],
    ["eu, minha mae de 63 anos e meu bebe de 1 ano, joinville, só um final de semana em penha beto carrero", "joinville"],
    ["casal gay de poa quer frio, vinho e lareira em julho, 4 dias, até 5 mil reais", "porto alegre"],
    ["surf trip 2 amigos garopaba imbituba junho 5 dias ônibus de sp barato", "sao paulo"],
    ["800 reais eu e minha namorada fim de semana criciuma urubici", "criciuma"],
    ["ver uma praia mas nao sei se de avião ou de carro porque é longe de cuiaba e seria nas férias de julho", "cuiaba"],
    ["3 dias em floripa com minha melhor amiga lugares bonitos pra foto beach club e por do sol, do rio, dia 12 a 14 de março", "rio de janeiro"],
    ["tenho 1 dia livre em floripa dia 20 de janeiro o que fazer com meu marido, ja estou na cidade", "florianopolis"],
    ["florianopolis e serra catarinense 10 dias maio casal uberlandia avião e alugar carro", "uberlandia"],
  ])("%s → %s", (text, city) => expect(pt(text)).toBe(city));

  it("reads it in Spanish", () => {
    expect(es("familia de asuncion paraguay, 2 adultos y 3 chicos de 6, 9 y 13, en auto, camboriu 7 noches enero")).toBe("assuncao");
    expect(es("somos una pareja de rosario, vamos en auto a florianopolis 10 dias en febrero")).toBe("rosario");
  });

  it.each([
    "casal, 5 dias em floripa, praia da joaquina e lagoa da conceição",
    "quero conhecer curitiba",
    "praia de santos ou guaruja",
    "serra do rio do rastro, 3 dias, casal",
    "família com 2 crianças, natal em blumenau",
    "gramado e canela no inverno",
    "dia 7 de setembro, feriado, eu e meu amigo",
    "uma semana em floripa ou curitiba",
    "praia tranquila com minha amiga vitoria, 4 dias",
    "festa de são joão, somos do rio grande do sul",
  ])("no false city: %s", (text) => expect(pt(text)).toBeNull());

  it("keeps the destination and the festival after the origin (the cut used to swallow them)", () => {
    const oktober = understand("4 casais de maringa pra oktoberfest blumenau 2027 fim de semana", TODAY);
    expect(oktober.trip).toMatchObject({ destino: "blumenau", mes: 10, adultos: 8 });
    expect(understand("somos de londrina pra oktoberfest", TODAY).trip).toMatchObject({ destino: "blumenau", mes: 10 });
  });
});
