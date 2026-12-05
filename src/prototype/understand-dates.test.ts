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
