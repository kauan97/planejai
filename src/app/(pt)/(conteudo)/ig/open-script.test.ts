import { describe, expect, it } from "vitest";
import { IG_OPEN_SCRIPT, IG_TICKETS_MOVED_SCRIPT } from "./open-script";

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

describe("IG_TICKETS_MOVED_SCRIPT: old links to the tickets on /ig (30/12/2026)", () => {
  const goes = (search: string, hash: string) => {
    const to: string[] = [];
    new Function("location", IG_TICKETS_MOVED_SCRIPT)({ search, hash, replace: (u: string) => to.push(u) });
    return to;
  };
  it("sends them to the home's block and leaves /ig alone otherwise", () => {
    expect(goes("?via=story-ingressos-bc", "#ingressos")).toEqual(["/?via=story-ingressos-bc#ingressos"]);
    expect(goes("", "")).toEqual([]);
    expect(goes("", "#posts")).toEqual([]);
  });
});
