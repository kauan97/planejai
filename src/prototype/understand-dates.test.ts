import { describe, expect, it } from "vitest";
import { understand } from "./understand";

const TODAY = "2026-12-05";
const read = (text: string) => understand(text, TODAY).trip;

describe("exact dates in Conte sua viagem (05/12/2026)", () => {
  it("a date and the nights give both ends", () => {
    expect(read("floripa em 11 de maio, 4 noites, eu e minha esposa")).toMatchObject({ inicio: "2027-05-11", dias: 5, mes: 5 });
  });
  it("a range gives the start and the days", () => {
    expect(read("bombinhas de 11 a 15 de maio")).toMatchObject({ inicio: "2027-05-11", dias: 5 });
    expect(read("de 28 de dezembro a 2 de janeiro em floripa")).toMatchObject({ inicio: "2026-12-28", dias: 6 });
    expect(read("viagem 11/05 a 15/05")).toMatchObject({ inicio: "2027-05-11", dias: 5 });
  });
  it("only the way back plus the days gives the start; only the way back alone does not invent", () => {
    expect(read("5 dias, voltando dia 15 de maio")).toMatchObject({ inicio: "2027-05-11", dias: 5 });
    expect(read("voltando dia 15 de maio").inicio).toBeUndefined();
  });
  it("a date already past this year is next year's; a month alone stays a month", () => {
    expect(read("dia 3 de dezembro").inicio).toBe("2027-12-03");
    expect(read("floripa em março, 5 dias")).toMatchObject({ mes: 3 });
    expect(read("floripa em março, 5 dias").inicio).toBeUndefined();
  });
});

describe("the way there and the way back said apart (28/12/2026)", () => {
  const cases: [string, string, number][] = [
    ["ida dia 10 de janeiro e volta dia 15 de janeiro", "2027-01-10", 6],
    ["vou dia 10 de janeiro e volto dia 15", "2027-01-10", 6],
    ["ida dia 10 e volta dia 15 de janeiro, floripa, 2 adultos", "2027-01-10", 6],
    ["ida 10/01 volta 15/01", "2027-01-10", 6],
    ["ida: 10/01/2027, volta: 15/01/2027", "2027-01-10", 6],
    ["chego em 10 de janeiro, volto pra casa em 15 de janeiro", "2027-01-10", 6],
    ["chegada dia 10/01 e saída dia 15/01", "2027-01-10", 6],
    ["saída dia 28 de dezembro, retorno dia 2 de janeiro", "2026-12-28", 6],
    ["ida e volta de 10 a 15 de janeiro", "2027-01-10", 6],
    ["volto dia 15 de janeiro, chego dia 10 de janeiro", "2027-01-10", 6],
    ["do dia 10 ao dia 15 de janeiro", "2027-01-10", 6],
    ["10/01 a 15/01", "2027-01-10", 6],
    ["10/01-15/01", "2027-01-10", 6],
    ["10 a 15/01", "2027-01-10", 6],
    ["10 jan a 15 jan", "2027-01-10", 6],
    ["primeiro de fevereiro até 5 de fevereiro", "2027-02-01", 5],
    ["em janeiro, vou dia 10 e volto dia 15", "2027-01-10", 6],
    ["vou dia 10 e volto dia 15", "2026-12-10", 6],
    ["vou dia 3 e volto dia 8", "2027-01-03", 6],
    ["de 28 a 2 de janeiro", "2026-12-28", 6],
    ["reveillon 31 de dezembro lá, ida 28/12 e volta 03/01", "2026-12-28", 7],
    ["saio dia 10 de janeiro às 8h e volto dia 15 às 20h", "2027-01-10", 6],
    ["casal com 2 filhos de 4 e 9, ida 10/01 volta 15/01, até 5000 reais", "2027-01-10", 6],
  ];
  it.each(cases)("%s", (text, inicio, dias) => expect(read(text)).toMatchObject({ inicio, dias }));

  it("a longer trip keeps the start and says the maximum", () => {
    const u = understand("ida 10/01 volta 30/01", TODAY);
    expect(u.trip).toMatchObject({ inicio: "2027-01-10", dias: 15 });
    expect(u.chips.join()).toContain("máximo por enquanto");
  });
  it("a window keeps the days they asked for", () => {
    expect(read("5 dias entre 10 e 25 de janeiro")).toMatchObject({ inicio: "2027-01-10", dias: 5 });
  });
  it("numbers that are not dates stay out", () => {
    expect(read("floripa em janeiro, filhos de 10 e 15 anos").inicio).toBeUndefined();
    expect(read("volta 15h, 5 dias").inicio).toBeUndefined();
    expect(read("queremos voltar a floripa em 10 de janeiro, 4 dias")).toMatchObject({ inicio: "2027-01-10", dias: 4 });
    expect(read("2 adultos, 2 crianças, 10/01 a 15/01").criancas ?? []).toEqual([]);
  });
  it.each([
    ["ida el 10 de enero y vuelta el 15 de enero", "2027-01-10", 6],
    ["llegamos el 10 de enero y volvemos el 15", "2027-01-10", 6],
    ["del 10 al 15 de enero", "2027-01-10", 6],
    ["desde el 10 de enero hasta el 15 de enero", "2027-01-10", 6],
    ["salimos el 10/01 y regresamos el 15/01", "2027-01-10", 6],
  ] as [string, string, number][])("es: %s", (text, inicio, dias) => expect(understand(text, TODAY, "es").trip).toMatchObject({ inicio, dias }));
});
