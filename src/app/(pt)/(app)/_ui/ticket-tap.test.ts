import { describe, expect, it } from "vitest";
import { isNewTap, SAME_TAP_MS } from "./ticket-tap";

describe("taps on a ticket link", () => {
  it("a burst on one sight counts once; another sight, or the same one much later, counts again", () => {
    const seen = new Map<string, number>();
    expect([0, 2_000, 5_000, 8_000].map((t) => isNewTap(seen, "beto-carrero-world", t))).toEqual([true, false, false, false]);
    expect(isNewTap(seen, "terra-atlantica", 9_000)).toBe(true);
    expect(isNewTap(seen, "beto-carrero-world", SAME_TAP_MS)).toBe(true);
  });
});
