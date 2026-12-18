import { describe, expect, it } from "vitest";
import { cleanText, readFeedback, tripOfQuery } from "./feedback";

const HOST = "roteirosc.com.br";
const h = (origin = `https://${HOST}`) => new Headers({ origin, "user-agent": "Mozilla/5.0 (iPhone)" });

describe("/api/avaliacao (Esse roteiro ajudou?)", () => {
  it("keeps the rating, the cleaned text, the opt-in and the short link of what was rated", () => {
    expect(readFeedback({ nota: 5, via: "tela", destino: "bombinhas", dias: 4, texto: "  Amei​ o\nroteiro  ", publicavel: true, r: "dDXpNPH" }, h(), HOST)).toEqual({
      destino: "bombinhas",
      dias: 4,
      nota: 5,
      texto: "Amei o roteiro",
      publicavel: true,
      linkCode: "dDXpNPH",
      via: "tela",
      sinal: null,
      rid: null,
    });
    expect(readFeedback({ nota: 4, via: "tela", destino: "bombinhas", sinal: "share" }, h(), HOST)?.sinal).toBe("share");
    expect(readFeedback({ nota: 4, via: "tela", destino: "bombinhas", sinal: "hack" }, h(), HOST)?.sinal).toBeNull();
  });
  it("from the PDF the short link alone is enough", () => {
    expect(readFeedback({ nota: 3, via: "pdf", r: "dDXpNPH" }, h(), HOST)).toMatchObject({ destino: null, linkCode: "dDXpNPH" });
  });
  it("refuses other sites, robots (hidden field), bad ratings and ratings tied to nothing", () => {
    expect(readFeedback({ nota: 5, via: "tela", destino: "bombinhas" }, h("https://evil.example"), HOST)).toBeNull();
    expect(readFeedback({ nota: 5, via: "tela", destino: "bombinhas", site: "http://spam" }, h(), HOST)).toBeNull();
    expect(readFeedback({ nota: 6, via: "tela", destino: "bombinhas" }, h(), HOST)).toBeNull();
    expect(readFeedback({ nota: 4.5, via: "tela", destino: "bombinhas" }, h(), HOST)).toBeNull();
    expect(readFeedback({ nota: 4, via: "email", destino: "bombinhas" }, h(), HOST)).toBeNull();
    expect(readFeedback({ nota: 4, via: "tela", destino: "paris" }, h(), HOST)).toBeNull();
  });
  it("no text means nothing to publish, and text is capped at 280 characters", () => {
    expect(readFeedback({ nota: 4, via: "tela", destino: "urubici", texto: "   ", publicavel: true }, h(), HOST)).toMatchObject({ texto: null, publicavel: false });
    expect(cleanText("a".repeat(400))).toHaveLength(280);
  });
  it("reads destination and days back from a stored itinerary query", () => {
    expect(tripOfQuery("destino=urubici&dias=3&ver=1")).toEqual({ destino: "urubici", dias: 3 });
    expect(tripOfQuery("destino=auto&dias=99")).toEqual({ destino: null, dias: null });
  });
});
