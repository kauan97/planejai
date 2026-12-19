import { describe, expect, it } from "vitest";
import { parseEcb, parsePtax, ptaxUrl, toDollars } from "./ptax";

describe("dollar PTAX (E3)", () => {
  it("asks the Banco Central for the last 10 days, in its date format", () => {
    expect(ptaxUrl("2026-12-19")).toContain("@dataInicial='12-09-2026'&@dataFinalCotacao='12-19-2026'");
  });

  it("takes the latest quote and its date", () => {
    const body = { value: [{ cotacaoVenda: 5.7344, dataHoraCotacao: "2026-12-10 13:06:31.34112" }, { cotacaoVenda: 5.7691, dataHoraCotacao: "2026-12-16 13:10:05.1" }, { cotacaoVenda: 5.7868, dataHoraCotacao: "2026-12-15 13:07:31.1" }] };
    expect(parsePtax(body)).toEqual({ rate: 5.7691, date: "2026-12-16", source: "ptax" });
  });

  it("never returns a missing or absurd rate", () => {
    expect(parsePtax({ value: [] })).toBeNull();
    expect(parsePtax(null)).toBeNull();
    expect(parsePtax({ value: [{ cotacaoVenda: 0.2, dataHoraCotacao: "2026-12-16 13:00" }] })).toBeNull();
    expect(parsePtax({ value: [{ cotacaoVenda: "5,7", dataHoraCotacao: "2026-12-16 13:00" }] })).toBeNull();
  });

  it("falls back to the European Central Bank reference rate, never an absurd one", () => {
    expect(parseEcb({ amount: 1, base: "USD", date: "2026-12-18", rates: { BRL: 5.6756 } })).toEqual({ rate: 5.6756, date: "2026-12-18", source: "ecb" });
    expect(parseEcb({ date: "2026-12-18", rates: {} })).toBeNull();
    expect(parseEcb({ date: "ontem", rates: { BRL: 5.6 } })).toBeNull();
    expect(parseEcb({ date: "2026-12-18", rates: { BRL: 56 } })).toBeNull();
  });

  it("rounds the dollars to tens: an approximation, not a quote", () => {
    expect(toDollars(7150, 5.7691)).toBe(1240);
  });
});
