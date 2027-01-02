import { describe, expect, it } from "vitest";
import { fromThisSite, readEvent, UPSERT } from "./event";

const HOST = "roteirosc.com.br";
const h = (init: Record<string, string>) => new Headers({ "user-agent": "Mozilla/5.0 (iPhone)", ...init });

describe("/api/evento (anonymous funnel)", () => {
  it("accepts a known step from this site, with a known destination and a clean via", () => {
    expect(readEvent({ e: "roteiro", destino: "urubici", via: "video-v07" }, h({ origin: `https://${HOST}` }), HOST)).toEqual({ event: "roteiro", destino: "urubici", via: "video-v07", detail: null, rid: null, guide: null, visitor: null, step: "roteiro", secs: null, summary: null, places: [] });
  });

  it("never counts the itinerary link sent to an approved business (via=negocio)", () => {
    expect(readEvent({ e: "roteiro", destino: "bombinhas", via: "negocio" }, h({ origin: `https://${HOST}` }), HOST)).toBeNull();
  });

  it("drops other sites, bots and unknown steps", () => {
    expect(readEvent({ e: "roteiro" }, h({ origin: "https://evil.example" }), HOST)).toBeNull();
    expect(readEvent({ e: "roteiro" }, h({ "sec-fetch-site": "cross-site" }), HOST)).toBeNull();
    expect(readEvent({ e: "roteiro" }, new Headers({ origin: `https://${HOST}`, "user-agent": "Googlebot/2.1" }), HOST)).toBeNull();
    expect(readEvent({ e: "compra" }, h({ origin: `https://${HOST}` }), HOST)).toBeNull();
    expect(readEvent("x", h({ origin: `https://${HOST}` }), HOST)).toBeNull();
  });

  it("never stores free text: odd destination or via become placeholders", () => {
    expect(readEvent({ e: "pdf", destino: "<script>", via: "Fulano da Silva 4899" }, h({ origin: `https://${HOST}` }), HOST)).toEqual({ event: "pdf", destino: "-", via: "direto", detail: null, rid: null, guide: null, visitor: null, step: "pdf", secs: null, summary: null, places: [] });
    expect(readEvent({ e: "inicio", destino: "auto" }, h({ origin: `https://${HOST}` }), HOST)).toEqual({ event: "inicio", destino: "auto", via: "direto", detail: null, rid: null, guide: null, visitor: null, step: null, secs: null, summary: null, places: [] });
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
    // Travel insurance was dropped until 23/12/2026 (missing from the shape).
    expect(readEvent({ e: "reserva", d: "seguro-melhor-seguro" }, H, "roteirosc.com.br")?.detail).toBe("seguro-melhor-seguro");
  });
  it("a step after the form carries the visitor code and the seconds since the form; other events never do", () => {
    const V = "k3f9ab12cd34";
    expect(readEvent({ e: "quiz", d: "pergunta-3", v: V, s: 75 }, H, "roteirosc.com.br")).toMatchObject({ step: "q3", visitor: V, secs: 75 });
    expect(readEvent({ e: "escolha", d: "versao-2", v: V, s: 120 }, H, "roteirosc.com.br")).toMatchObject({ step: "escolha", visitor: V, secs: 120 });
    expect(readEvent({ e: "quiz", d: "pergunta-8", v: V, s: 75 }, H, "roteirosc.com.br")).toMatchObject({ step: null, visitor: null, secs: null });
    expect(readEvent({ e: "dica", v: V, s: 10 }, H, "roteirosc.com.br")).toMatchObject({ step: null, visitor: null, secs: null });
    // Nonsense seconds are dropped, the step stays.
    expect(readEvent({ e: "pdf", v: V, s: 999_999 }, H, "roteirosc.com.br")).toMatchObject({ step: "pdf", visitor: V, secs: null });
    expect(readEvent({ e: "pdf", v: V, s: 1.5 }, H, "roteirosc.com.br")?.secs).toBeNull();
    expect(readEvent({ e: "pdf", d: "hospedagem-booking" }, H, "roteirosc.com.br")?.detail).toBeNull();
  });
  it("a guide visit from Instagram keeps only the page slug as detail (15/12/2026)", () => {
    expect(readEvent({ e: "guia", destino: "florianopolis", via: "ig-vento", d: "guia-lado-da-ilha-vento" }, H, "roteirosc.com.br")).toEqual({ event: "guia", destino: "florianopolis", via: "ig-vento", detail: "guia-lado-da-ilha-vento", rid: null, guide: null, visitor: null, step: null, secs: null, summary: null, places: [] });
    expect(readEvent({ e: "guia", d: "Fulano" }, H, "roteirosc.com.br")?.detail).toBeNull();
    expect(readEvent({ e: "ig", via: "l.instagram.com" }, H, "roteirosc.com.br")).toMatchObject({ event: "ig", destino: "-", via: "l.instagram.com", detail: null, visitor: null });
    // WhatsApp tap (23/12/2026): only where the button was, never free text.
    expect(readEvent({ e: "whatsapp", d: "guia" }, H, "roteirosc.com.br")?.detail).toBe("guia");
    expect(readEvent({ e: "whatsapp", d: "5548999990000" }, H, "roteirosc.com.br")?.detail).toBeNull();
  });
  it("the steps before the itinerary: question number and position of the version, nothing else (13/12/2026)", () => {
    expect(readEvent({ e: "quiz", destino: "bombinhas", d: "pergunta-2" }, H, "roteirosc.com.br")).toMatchObject({ event: "quiz", detail: "pergunta-2" });
    expect(readEvent({ e: "sugestoes", destino: "bombinhas" }, H, "roteirosc.com.br")).toMatchObject({ event: "sugestoes", detail: null });
    expect(readEvent({ e: "escolha", d: "versao-3" }, H, "roteirosc.com.br")?.detail).toBe("versao-3");
    expect(readEvent({ e: "escolha", d: "versao-1-barata" }, H, "roteirosc.com.br")?.detail).toBe("versao-1-barata");
    expect(readEvent({ e: "escolha", d: "versao-1-cara" }, H, "roteirosc.com.br")?.detail).toBeNull();
    expect(readEvent({ e: "quiz", d: "versao-3" }, H, "roteirosc.com.br")?.detail).toBeNull();
    expect(readEvent({ e: "escolha", d: "honeymoon" }, H, "roteirosc.com.br")?.detail).toBeNull();
    // Each card of the form (26/12/2026): only its name, never what was chosen.
    expect(readEvent({ e: "formulario", destino: "bombinhas", d: "f-quem", v: "k3f9ab12cd34", s: 12 }, H, "roteirosc.com.br")).toMatchObject({ event: "formulario", detail: "f-quem", step: "f-quem", visitor: "k3f9ab12cd34", secs: 12 });
    expect(readEvent({ e: "formulario", d: "2 adultos, 1 bebe" }, H, "roteirosc.com.br")).toMatchObject({ detail: null, step: null, visitor: null });
  });
});

describe("fromThisSite", () => {
  it("treats Origin: null or garbage as another site, without throwing", () => {
    expect(fromThisSite(new Headers({ origin: "null" }), "roteirosc.com.br")).toBe(false);
    expect(fromThisSite(new Headers({ origin: "::" }), "roteirosc.com.br")).toBe(false);
    expect(fromThisSite(new Headers({ origin: "https://roteirosc.com.br" }), "roteirosc.com.br")).toBe(true);
  });
});

describe("registered lodging card events", () => {
  const H = new Headers({ origin: "https://roteirosc.com.br", "user-agent": "Mozilla/5.0" });
  it("keeps which card was shown or tapped, and nothing else", () => {
    for (const d of ["refugio-chales-exibida", "refugio-chales-whatsapp", "refugio-chales-anuncio", "refugio-chales-ficar"]) expect(readEvent({ e: "cadastrada", destino: "bombinhas", d }, H, "roteirosc.com.br")?.detail).toBe(d);
    for (const d of ["refugio-chales", "refugio-chales-ligou", "Refugio-exibida", "a b-exibida"]) expect(readEvent({ e: "cadastrada", destino: "bombinhas", d }, H, "roteirosc.com.br")?.detail).toBeNull();
  });
});
