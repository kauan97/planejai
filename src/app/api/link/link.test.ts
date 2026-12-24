import { describe, expect, it } from "vitest";
import { codeFor, isCode, isPreviewBot, readLink } from "./link";

const HOST = "roteirosc.com.br";
const h = (init: Record<string, string> = { origin: `https://${HOST}` }) => new Headers({ "user-agent": "Mozilla/5.0 (iPhone)", ...init });

describe("/api/link (short link for the PDF QR code)", () => {
  it("keeps the itinerary query, drops the saved-trip id, via and utm, and forces view-only", () => {
    expect(readLink({ path: "/r", query: "destino=bombinhas&dias=4&salva=abc&via=pdf&utm_source=x" }, h(), HOST)).toEqual({ path: "/r", query: "destino=bombinhas&dias=4&ver=1" });
  });
  it("drops other sites, other paths, long or odd queries", () => {
    expect(readLink({ path: "/r", query: "versao=sossego" }, h(), HOST)).toEqual({ path: "/r", query: "destino=florianopolis&versao=sossego&ver=1" });
    expect(readLink({ path: "/r", query: "destino=bombinhas" }, h({ origin: "https://evil.example" }), HOST)).toBeNull();
    expect(readLink({ path: "/admin", query: "destino=bombinhas" }, h(), HOST)).toBeNull();
    expect(readLink({ path: "/r", query: `destino=bombinhas&x=${"a".repeat(2100)}` }, h(), HOST)).toBeNull();
    expect(readLink({ path: "/r", query: "destino=<script>" }, h(), HOST)).toBeNull();
    // Pregnancy is sensitive data: never stored (07/12/2026).
    expect(readLink({ path: "/r", query: "destino=bombinhas&gest=1" }, h(), HOST)).toBeNull();
    expect(readLink({ path: "/r", query: "destino=bombinhas&gest=0&gest=1" }, h(), HOST)).toBeNull();

  });
  it("the same itinerary always gets the same short code", async () => {
    const a = await codeFor({ path: "/r", query: "destino=bombinhas&dias=4&ver=1" });
    expect(a).toBe(await codeFor({ path: "/r", query: "destino=bombinhas&dias=4&ver=1" }));
    expect(a).not.toBe(await codeFor({ path: "/r", query: "destino=bombinhas&dias=5&ver=1" }));
    expect(isCode(a)).toBe(true);
    expect(isCode("../etc")).toBe(false);
  });
});

describe("short link: people straight to the itinerary, preview bots to /r", () => {
  it("tells link-preview bots from browsers", () => {
    for (const ua of ["WhatsApp/2.23.20.0 A", "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)", "TelegramBot (like TwitterBot)", "Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)", ""])
      expect(isPreviewBot(ua), ua).toBe(true);
    for (const ua of ["Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1", "Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36"])
      expect(isPreviewBot(ua), ua).toBe(false);
  });
});
