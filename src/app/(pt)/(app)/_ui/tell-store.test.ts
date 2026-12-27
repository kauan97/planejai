import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { kidsOwed, readTell, saveTell, settleKids, type TellSummary } from "./tell-store";

const tell = (kids: number, kidsWithoutAge: number): TellSummary => ({ chips: [], outside: [], kids, kidsWithoutAge, originAsked: null, originFound: null });

describe("children told without an age", () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal("sessionStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("the form gets one empty age for each child the address does not have", () => {
    expect(kidsOwed(tell(2, 2), 0)).toBe(2);
    expect(kidsOwed(tell(3, 1), 2)).toBe(1);
    expect(kidsOwed(tell(2, 2), 2)).toBe(0);
    expect(kidsOwed(tell(12, 12), 0)).toBe(8);
    expect(kidsOwed(null, 0)).toBe(0);
  });

  it("sent with their ages: the card stops asking, and going back keeps the number the traveler left", () => {
    saveTell(tell(2, 2));
    settleKids(1);
    expect(readTell()).toMatchObject({ kids: 1, kidsWithoutAge: 0 });
    expect(kidsOwed(readTell(), 0)).toBe(1);
    expect(kidsOwed(readTell(), 1)).toBe(0);
  });
});
