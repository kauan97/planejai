import { describe, expect, it } from "vitest";
import { readEvent, UPSERT } from "./event";

const HOST = "roteirosc.com.br";
const h = (init: Record<string, string>) => new Headers({ "user-agent": "Mozilla/5.0 (iPhone)", ...init });

describe("/api/evento (anonymous funnel)", () => {
  it("accepts a known step from this site, with a known destination and a clean via", () => {
    expect(readEvent({ e: "roteiro", destino: "urubici", via: "video-v07" }, h({ origin: `https://${HOST}` }), HOST)).toEqual({ event: "roteiro", destino: "urubici", via: "video-v07" });
  });

  it("drops other sites, bots and unknown steps", () => {
    expect(readEvent({ e: "roteiro" }, h({ origin: "https://evil.example" }), HOST)).toBeNull();
    expect(readEvent({ e: "roteiro" }, h({ "sec-fetch-site": "cross-site" }), HOST)).toBeNull();
    expect(readEvent({ e: "roteiro" }, new Headers({ origin: `https://${HOST}`, "user-agent": "Googlebot/2.1" }), HOST)).toBeNull();
    expect(readEvent({ e: "compra" }, h({ origin: `https://${HOST}` }), HOST)).toBeNull();
    expect(readEvent("x", h({ origin: `https://${HOST}` }), HOST)).toBeNull();
  });

  it("never stores free text: odd destination or via become placeholders", () => {
    expect(readEvent({ e: "pdf", destino: "<script>", via: "Fulano da Silva 4899" }, h({ origin: `https://${HOST}` }), HOST)).toEqual({ event: "pdf", destino: "-", via: "direto" });
    expect(readEvent({ e: "inicio", destino: "auto" }, h({ origin: `https://${HOST}` }), HOST)).toEqual({ event: "inicio", destino: "auto", via: "direto" });
  });

  it("the upsert only adds 1 to the day's count (no person data in the table)", () => {
    expect(UPSERT).toMatch(/ON CONFLICT \(day, event, destino, via\) DO UPDATE SET n = n \+ 1/);
  });
});
