import { describe, expect, it } from "vitest";
import { IG_INTERNAL_LINKS_SCRIPT, IG_OPEN_SCRIPT } from "./open-script";

function run(store: Map<string, string>, internal = false) {
  const beacons: Record<string, unknown>[] = [];
  const sessionStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
  const localStorage = { getItem: (k: string) => (internal && k === "planejai:interno" ? "1" : null) };
  const navigator = { sendBeacon: (_u: string, b: { text: string }) => (beacons.push(JSON.parse(b.text)), true) };
  class FakeBlob {
    text: string;
    constructor(parts: string[]) {
      this.text = parts.join("");
    }
  }
  new Function("sessionStorage", "localStorage", "navigator", "Blob", IG_OPEN_SCRIPT)(sessionStorage, localStorage, navigator, FakeBlob);
  return beacons;
}

describe("IG_OPEN_SCRIPT: /ig openings (24/12/2026)", () => {
  it("counts once per tab with the tab's via, or direto when typed", () => {
    const tab = new Map([["planejai:via", "l.instagram.com"]]);
    expect(run(tab)).toEqual([{ e: "ig", via: "l.instagram.com" }]);
    expect(run(tab)).toEqual([]);
    expect(run(new Map())).toEqual([{ e: "ig", via: "direto" }]);
  });

  it("sends nothing from the tech lead's devices (?interno=1)", () => {
    expect(run(new Map(), true)).toEqual([]);
  });
});

describe("IG_INTERNAL_LINKS_SCRIPT: our own taps on /ig tickets", () => {
  const href = (internal: boolean) => {
    const a = { href: "https://roteirosc.com.br/i/fg-big-wheel?de=ig" };
    const localStorage = { getItem: (k: string) => (internal && k === "planejai:interno" ? "1" : null) };
    new Function("localStorage", "document", IG_INTERNAL_LINKS_SCRIPT)(localStorage, { querySelectorAll: () => [a] });
    return a.href;
  };
  it("marks the link only on an internal device", () => {
    expect(href(true)).toBe("https://roteirosc.com.br/i/fg-big-wheel?de=ig&interno=1");
    expect(href(false)).toBe("https://roteirosc.com.br/i/fg-big-wheel?de=ig");
  });
});
