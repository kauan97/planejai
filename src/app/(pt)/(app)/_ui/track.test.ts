import { afterEach, describe, expect, it, vi } from "vitest";
import { INTERNAL_KEY, isInternal, reportPlace, track } from "./track";

function fakeBrowser(internal: boolean) {
  const store = new Map<string, string>(internal ? [[INTERNAL_KEY, "1"]] : []);
  const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
  const sendBeacon = vi.fn(() => true);
  vi.stubGlobal("window", {});
  vi.stubGlobal("localStorage", storage);
  vi.stubGlobal("sessionStorage", storage);
  vi.stubGlobal("navigator", { sendBeacon });
  return sendBeacon;
}

describe("internal devices (?interno=1)", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("a marked device sends nothing", () => {
    const beacon = fakeBrowser(true);
    expect(isInternal()).toBe(true);
    track("roteiro", "florianopolis", "a");
    reportPlace("florianopolis", "x", "closed");
    expect(beacon).not.toHaveBeenCalled();
  });

  it("any other device still counts", () => {
    const beacon = fakeBrowser(false);
    expect(isInternal()).toBe(false);
    track("roteiro", "florianopolis", "b");
    reportPlace("florianopolis", "y", "closed");
    expect(beacon).toHaveBeenCalledTimes(2);
  });

  it("without a browser it is never internal", () => {
    expect(isInternal()).toBe(false);
  });
});
