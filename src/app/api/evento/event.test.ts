import { describe, expect, it } from "vitest";
import { readEvent, UPSERT } from "./event";

const HOST = "roteirosc.com.br";
const h = (init: Record<string, string>) => new Headers({ "user-agent": "Mozilla/5.0 (iPhone)", ...init });

describe("/api/evento (anonymous funnel)", () => {
  it("accepts a known step from this site, with a known destination and a clean via", () => {
    expect(readEvent({ e: "roteiro", destino: "urubici", via: "video-v07" }, h({ origin: `https://${HOST}` }), HOST)).toEqual({ event: "roteiro", destino: "urubici", via: "video-v07", detail: null, rid: null, guide: null, visitor: null, summary: null, places: [] });
  });

  it("drops other sites, bots and unknown steps", () => {
    expect(readEvent({ e: "roteiro" }, h({ origin: "https://evil.example" }), HOST)).toBeNull();
    expect(readEvent({ e: "roteiro" }, h({ "sec-fetch-site": "cross-site" }), HOST)).toBeNull();
    expect(readEvent({ e: "roteiro" }, new Headers({ origin: `https://${HOST}`, "user-agent": "Googlebot/2.1" }), HOST)).toBeNull();
    expect(readEvent({ e: "compra" }, h({ origin: `https://${HOST}` }), HOST)).toBeNull();
    expect(readEvent("x", h({ origin: `https://${HOST}` }), HOST)).toBeNull();
  });

  it("never stores free text: odd destination or via become placeholders", () => {
    expect(readEvent({ e: "pdf", destino: "<script>", via: "Fulano da Silva 4899" }, h({ origin: `https://${HOST}` }), HOST)).toEqual({ event: "pdf", destino: "-", via: "direto", detail: null, rid: null, guide: null, visitor: null, summary: null, places: [] });
    expect(readEvent({ e: "inicio", destino: "auto" }, h({ origin: `https://${HOST}` }), HOST)).toEqual({ event: "inicio", destino: "auto", via: "direto", detail: null, rid: null, guide: null, visitor: null, summary: null, places: [] });
  });

  it("the upsert only adds 1 to the day's count (no person data in the table)", () => {
    expect(UPSERT).toMatch(/ON CONFLICT \(day, event, destino, via\) DO UPDATE SET n = n \+ 1/);
  });
});

describe("booking clicks", () => {
  const H = new Headers({ origin: "https://roteirosc.com.br", "user-agent": "Mozilla/5.0" });
  it("keeps the type-program detail only for reserva, and only in the known shape", () => {
    expect(readEvent({ e: "reserva", destino: "bombinhas", d: "hospedagem-booking" }, H, "roteirosc.com.br")?.detail).toBe("hospedagem-booking");
    expect(readEvent({ e: "reserva", d: "email@x.com" }, H, "roteirosc.com.br")?.detail).toBeNull();
    expect(readEvent({ e: "pdf", d: "hospedagem-booking" }, H, "roteirosc.com.br")?.detail).toBeNull();
  });
  it("a guide visit from Instagram keeps only the page slug as detail (15/12/2026)", () => {
    expect(readEvent({ e: "guia", destino: "florianopolis", via: "ig-vento", d: "guia-lado-da-ilha-vento" }, H, "roteirosc.com.br")).toEqual({ event: "guia", destino: "florianopolis", via: "ig-vento", detail: "guia-lado-da-ilha-vento", rid: null, guide: null, visitor: null, summary: null, places: [] });
    expect(readEvent({ e: "guia", d: "Fulano" }, H, "roteirosc.com.br")?.detail).toBeNull();
  });
  it("the steps before the itinerary: question number and position of the version, nothing else (13/12/2026)", () => {
    expect(readEvent({ e: "quiz", destino: "bombinhas", d: "pergunta-2" }, H, "roteirosc.com.br")).toMatchObject({ event: "quiz", detail: "pergunta-2" });
    expect(readEvent({ e: "sugestoes", destino: "bombinhas" }, H, "roteirosc.com.br")).toMatchObject({ event: "sugestoes", detail: null });
    expect(readEvent({ e: "escolha", d: "versao-3" }, H, "roteirosc.com.br")?.detail).toBe("versao-3");
    expect(readEvent({ e: "quiz", d: "versao-3" }, H, "roteirosc.com.br")?.detail).toBeNull();
    expect(readEvent({ e: "escolha", d: "honeymoon" }, H, "roteirosc.com.br")?.detail).toBeNull();
  });
});
