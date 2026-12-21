import { describe, expect, it } from "vitest";
import { notePath, pathAt } from "./Vitals";

describe("field INP is filed under the page where the tap happened", () => {
  const visits = [{ at: 0, path: "/destinos/bombinhas" }];
  notePath("/roteiro", 5_000, visits);
  notePath("/roteiro", 6_000, visits); // same page: no new entry
  notePath("/destinos/bombinhas", 20_000, visits);

  it("a slow tap on the itinerary is the itinerary's, even if the person leaves from the hub", () => {
    expect(visits).toHaveLength(3);
    expect(pathAt(8_000, visits)).toBe("/roteiro");
  });
  it("before any navigation it is the landing page", () => expect(pathAt(1_000, visits)).toBe("/destinos/bombinhas"));
  it("LCP, CLS and TTFB (no time) belong to the landing page", () => expect(pathAt(undefined, visits)).toBe("/destinos/bombinhas"));
  it("no visits: unknown", () => expect(pathAt(1, [])).toBeUndefined());
});
