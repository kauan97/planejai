import { describe, expect, it } from "vitest";
import { VIA_SCRIPT } from "./via-script";

/** Runs the inline script against a fake tab: the sessionStorage survives between "pages", like a real tab. */
function tab(internal = false) {
  const localStorage = { getItem: (k: string) => (internal && k === "planejai:interno" ? "1" : null) };
  const store = new Map<string, string>();
  const beacons: { url: string; body: Record<string, unknown> }[] = [];
  const sessionStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
  const visit = (href: string, referrer = "") => {
    const url = new URL(href, "https://roteirosc.com.br");
    const location = { search: url.search, pathname: url.pathname, hostname: url.hostname };
    const navigator = { sendBeacon: (u: string, blob: { text: string }) => (beacons.push({ url: u, body: JSON.parse(blob.text) }), true) };
    class FakeBlob {
      text: string;
      constructor(parts: string[]) {
        this.text = parts.join("");
      }
    }
    new Function("location", "sessionStorage", "localStorage", "navigator", "document", "Blob", VIA_SCRIPT)(location, sessionStorage, localStorage, navigator, { referrer }, FakeBlob);
  };
  return { visit, store, beacons };
}

describe("VIA_SCRIPT: guide visits from Instagram (15/12/2026)", () => {
  it("counts a guide visit once per page and tab when the session came from Instagram", () => {
    const t = tab();
    t.visit("/destinos/florianopolis/lado-da-ilha-vento?via=ig-vento");
    t.visit("/destinos/florianopolis/lado-da-ilha-vento");
    expect(t.beacons).toEqual([{ url: "/api/evento", body: { e: "guia", destino: "florianopolis", via: "ig-vento", d: "guia-lado-da-ilha-vento" } }]);
  });

  it("counts the city hub with the city as the page", () => {
    const t = tab();
    t.visit("/destinos/bombinhas?via=ig-hl-bombinhas");
    expect(t.beacons[0]?.body).toMatchObject({ e: "guia", destino: "bombinhas", d: "guia-bombinhas" });
  });

  it("sends nothing for organic or other visits: guides stay static, with no Worker call", () => {
    const t = tab();
    t.visit("/destinos/florianopolis/praias", "https://www.google.com/");
    t.visit("/destinos/urubici/fim-de-semana?via=pdf");
    t.visit("/?via=ig-bio");
    expect(t.beacons).toEqual([]);
  });

  it("sends nothing from the tech lead's devices marked with ?interno=1", () => {
    const t = tab(true);
    t.visit("/destinos/bombinhas/3-dias?via=ig-dia");
    expect(t.beacons).toEqual([]);
    expect(t.store.get("planejai:via")).toBe("ig-dia");
  });

  it("the Instagram via survives guide → /planejar → roteiro in the same tab", () => {
    const t = tab();
    t.visit("/destinos/bombinhas/3-dias?via=ig-dia");
    t.visit("/planejar?destino=bombinhas&dias=3");
    t.visit("/roteiro?destino=bombinhas&dias=3");
    expect(t.store.get("planejai:via")).toBe("ig-dia");
  });
});
