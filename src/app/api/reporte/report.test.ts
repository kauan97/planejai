import { describe, expect, it } from "vitest";
import { readReport, REPORT_UPSERT } from "./report";

const HOST = "roteirosc.com.br";
const h = (init: Record<string, string> = { origin: `https://${HOST}` }) => new Headers({ "user-agent": "Mozilla/5.0 (iPhone)", ...init });

describe("/api/reporte (Este lugar fechou?)", () => {
  it("accepts a place slug, a known destination and kind, from this site", () => {
    expect(readReport({ destino: "florianopolis", place: "museu-naval", kind: "closed" }, h(), HOST)).toEqual({ destino: "florianopolis", place: "museu-naval", kind: "closed" });
    expect(readReport({ destino: "bombinhas", place: "feira-de-verao", kind: "wrong" }, h(), HOST)?.kind).toBe("wrong");
  });
  it("drops other sites, bots, free text and unknown kinds", () => {
    expect(readReport({ destino: "florianopolis", place: "museu-naval", kind: "closed" }, h({ origin: "https://evil.example" }), HOST)).toBeNull();
    expect(readReport({ destino: "florianopolis", place: "museu-naval", kind: "closed" }, new Headers({ origin: `https://${HOST}`, "user-agent": "Googlebot" }), HOST)).toBeNull();
    expect(readReport({ destino: "florianopolis", place: "Fechou, liguei lá 4899", kind: "closed" }, h(), HOST)).toBeNull();
    expect(readReport({ destino: "gramado", place: "x-y", kind: "closed" }, h(), HOST)).toBeNull();
    expect(readReport({ destino: "florianopolis", place: "museu-naval", kind: "spam" }, h(), HOST)).toBeNull();
  });
  it("only counts per day (no person data in the table)", () => {
    expect(REPORT_UPSERT).toMatch(/ON CONFLICT \(day, destino, place_id, kind\) DO UPDATE SET n = n \+ 1/);
  });
});
