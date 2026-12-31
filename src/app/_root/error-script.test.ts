import { describe, expect, it } from "vitest";
import { ERROR_SCRIPT } from "./error-script";

const SITE = "https://roteirosc.com.br";

/** Runs the inline script in a fake page and hands back what it sent. */
function page(href = "/roteiro?destino=bombinhas&gest=1", internal = false) {
  const url = new URL(href, SITE);
  const listeners: Record<string, (e: unknown) => void> = {};
  const sent: Record<string, unknown>[] = [];
  const window: Record<string, unknown> = { addEventListener: (type: string, fn: (e: unknown) => void) => void (listeners[type] = fn), matchMedia: () => ({ matches: true }) };
  const matchMedia = window.matchMedia;
  const localStorage = { getItem: () => (internal ? "1" : null) };
  const navigator = { sendBeacon: (u: string, blob: { text: string }) => (sent.push({ url: u, ...JSON.parse(blob.text) }), true) };
  class FakeBlob {
    text: string;
    constructor(parts: string[]) {
      this.text = parts.join("");
    }
  }
  new Function("window", "location", "localStorage", "navigator", "matchMedia", "Blob", ERROR_SCRIPT)(window, url, localStorage, navigator, matchMedia, FakeBlob);
  return { sent, window, error: (e: object) => listeners.error!({ target: window, ...e }), rejection: (reason: unknown) => listeners.unhandledrejection!({ reason }) };
}

describe("ERROR_SCRIPT", () => {
  it("sends the message, the path without the query and the device", () => {
    const p = page();
    p.error({ message: "Uncaught TypeError: x is null", filename: `${SITE}/_next/static/a.js` });
    expect(p.sent).toEqual([{ url: "/api/erro", k: "js", m: "Uncaught TypeError: x is null", p: "/roteiro", d: "celular" }]);
  });

  it("sends each error once and at most five per page", () => {
    const p = page();
    for (let i = 0; i < 20; i++) p.error({ message: `erro ${i % 10}` });
    expect(p.sent).toHaveLength(5);
  });

  it("never lets the pregnancy preference leave the browser", () => {
    const p = page();
    p.error({ message: "Invalid URL /roteiro?dias=4&gest=1" });
    expect(p.sent[0]!.m).toBe("(mensagem omitida)");
  });

  it("ignores internal devices, extensions and other sites' scripts", () => {
    const internal = page("/", true);
    internal.error({ message: "x" });
    expect(internal.sent).toEqual([]);
    const p = page();
    p.error({ message: "x", filename: "chrome-extension://abc/x.js" });
    p.error({ message: "x", filename: "https://outro.com/x.js" });
    p.rejection({ message: "x", stack: "at chrome-extension://abc/x.js" });
    p.error({ target: { tagName: "IMG", src: `${SITE}/fotos/x.jpg` } });
    p.error({ target: { tagName: "SCRIPT", src: "https://outro.com/x.js" } });
    expect(p.sent).toEqual([]);
  });

  it("tells apart our missing files, failed requests and rejected promises", () => {
    const p = page();
    p.error({ target: { tagName: "SCRIPT", src: `${SITE}/_next/static/old.js` } });
    p.rejection(new TypeError("Failed to fetch"));
    p.rejection(new Error("boom"));
    p.rejection(undefined);
    expect(p.sent.map((s) => [s.k, s.m])).toEqual([
      ["arquivo", "script nao carregou"],
      ["rede", "TypeError: Failed to fetch"],
      ["promessa", "Error: boom"],
    ]);
  });

  it("offers __erro to the error screens", () => {
    const p = page("/es/roteiro");
    (p.window.__erro as (k: string, m: string) => void)("tela", "Error: x");
    expect(p.sent[0]).toMatchObject({ k: "tela", m: "Error: x", p: "/es/roteiro" });
  });
});
