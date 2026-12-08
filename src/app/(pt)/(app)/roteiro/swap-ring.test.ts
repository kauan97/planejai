import { describe, expect, it } from "vitest";
import { nextInRing } from "./swap-ring";

describe("nextInRing", () => {
  it("goes to the next option and wraps around", () => {
    expect(nextInRing(["a", "b", "c"], "a")).toBe("b");
    expect(nextInRing(["a", "b", "c"], "c")).toBe("a");
    expect(nextInRing(["a"], "a")).toBeNull();
  });

  it("skips options already elsewhere in the itinerary (the engine would ignore the pin)", () => {
    expect(nextInRing(["a", "b", "c", "d"], "a", new Set(["b", "c"]))).toBe("d");
    expect(nextInRing(["a", "b", "c"], "c", new Set(["a"]))).toBe("b");
    expect(nextInRing(["a", "b"], "a", new Set(["b"]))).toBeNull();
  });
});
