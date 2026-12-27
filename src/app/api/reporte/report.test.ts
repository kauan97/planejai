import { describe, expect, it } from "vitest";
import { whenOrDay } from "@/admin/format";
import { placeReports } from "@/admin/metrics";
import { testD1 } from "@/admin/test-d1";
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
  it("keeps the instant of the latest report, for the admin list; older rows still show their day", async () => {
    const db = testD1();
    const add = (day: string, at: string) => db.prepare(REPORT_UPSERT).bind(day, "urubici", "morro-da-igreja", "closed", at).run();
    db.sql.exec("INSERT INTO place_reports (day, destino, place_id, kind, n) VALUES ('2026-12-20', 'urubici', 'cafe-antigo', 'hours', 1)");
    await add("2026-12-26", "2026-12-27T01:10:00.000Z");
    await add("2026-12-26", "2026-12-27T02:40:00.000Z");
    const rows = await placeReports(db, new Date("2026-12-27T12:00:00Z"));
    expect(rows.map((r) => [r.place_id, r.n, r.last, whenOrDay(r.last)])).toEqual([
      ["morro-da-igreja", 2, "2026-12-27T02:40:00.000Z", "sáb., 26/12, 23:40"],
      ["cafe-antigo", 1, "2026-12-20", "20/12"],
    ]);
  });
});
