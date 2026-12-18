import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BUCKETS, bucketOf, GOOD, OVERFLOW, pageOf, readVital, VITAL_METRICS, VITALS_UPSERT } from "./vitals";

const HOST = "roteirosc.com.br";
const H = new Headers({ origin: `https://${HOST}`, "user-agent": "Mozilla/5.0 (Linux; Android 14)" });

describe("/api/vitais (Core Web Vitals in the field)", () => {
  it("stores a bucket and a page type, never the value or the path", () => {
    expect(readVital({ m: "LCP", v: 2140, p: "/destinos/florianopolis/praias?x=1", d: "celular" }, H, HOST)).toEqual({ metric: "LCP", page: "guia", device: "celular", upto: 2500 });
    expect(readVital({ m: "CLS", v: 0.003, p: "/roteiro", d: "computador" }, H, HOST)).toEqual({ metric: "CLS", page: "roteiro", device: "computador", upto: 0.01 });
    expect(readVital({ m: "INP", v: 4000, p: "/", d: "celular" }, H, HOST)).toMatchObject({ page: "home", upto: OVERFLOW });
  });

  it("drops other sites, bots, unknown metrics and broken values", () => {
    expect(readVital({ m: "LCP", v: 1000, p: "/", d: "celular" }, new Headers({ origin: "https://evil.example" }), HOST)).toBeNull();
    expect(readVital({ m: "LCP", v: 1000, p: "/", d: "celular" }, new Headers({ origin: `https://${HOST}`, "user-agent": "Chrome-Lighthouse" }), HOST)).toBeNull();
    expect(readVital({ m: "FID", v: 10, p: "/", d: "celular" }, H, HOST)).toBeNull();
    for (const v of [-1, Number.NaN, "100", 1e7]) expect(readVital({ m: "LCP", v, p: "/", d: "celular" }, H, HOST)).toBeNull();
    expect(readVital({ m: "CLS", v: 51, p: "/", d: "celular" }, H, HOST)).toBeNull();
    expect(readVital({ m: "LCP", v: 1000, p: "https://x.com/", d: "celular" }, H, HOST)).toBeNull();
    expect(readVital({ m: "LCP", v: 1000, p: "/", d: "iPhone 15" }, H, HOST)).toBeNull();
  });

  it("page types: few and fixed, the Spanish prefix folded in", () => {
    expect(["/", "/es", "/planejar", "/es/planejar/sugestoes", "/roteiro", "/r", "/destinos", "/destinos/urubici", "/destinos/urubici/inverno", "/privacidade"].map(pageOf)).toEqual([
      "home", "home", "planejar", "planejar", "roteiro", "roteiro", "destinos", "hub", "guia", "outra",
    ]);
  });

  it("Google's 'good' limit is a bucket bound of every metric, so the share of good is exact", () => {
    for (const m of VITAL_METRICS) {
      expect(BUCKETS[m]).toContain(GOOD[m]);
      expect([...BUCKETS[m]].sort((a, b) => a - b)).toEqual(BUCKETS[m]);
      expect(bucketOf(m, GOOD[m])).toBe(GOOD[m]);
    }
    expect(BUCKETS.LCP).toContain(2000);
    expect(BUCKETS.CLS).toContain(0.05);
  });

  it("the table only counts: the upsert adds 1 and the migration has no person column", () => {
    expect(VITALS_UPSERT).toMatch(/DO UPDATE SET n = n \+ 1/);
    const sql = readFileSync("migrations/0007_vitals.sql", "utf8");
    expect(sql).not.toMatch(/\b(ip|user_agent|path|url|session)\b\s+TEXT/i);
  });
});
