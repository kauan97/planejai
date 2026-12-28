import { describe, expect, it } from "vitest";
import { orderVersions } from "./version-order";

const list = (...costs: number[]) => costs.map((total, i) => ({ id: "abc"[i]!, total }));
const order = (costs: number[], categoria = "economico", over = false, fragile = false) => {
  const o = orderVersions(list(...costs), (v) => v.total, { over, categoria, fragile });
  return { ids: o.shown.map((v) => v.id).join(""), cheapest: o.cheapest?.id ?? null, lead: o.lead, saving: o.saving };
};

describe("orderVersions", () => {
  it("puts the cheapest first for who asked for a cheap trip, the rest in the engine's order", () => {
    expect(order([4000, 4500, 3180])).toEqual({ ids: "cab", cheapest: "c", lead: "cheapest", saving: 800 });
    expect(order([4000, 3500, 3600], "mochileiro")).toMatchObject({ ids: "bac", lead: "cheapest", saving: 500 });
  });
  it("keeps the engine's order for everyone else, still knowing the cheapest", () => {
    for (const categoria of ["any", "conforto", "luxo"]) expect(order([4000, 4500, 3180], categoria)).toEqual({ ids: "abc", cheapest: "c", lead: "best", saving: 0 });
  });
  it("one badge when the recommended one is also the cheapest", () => {
    expect(order([3000, 3500, 4000])).toMatchObject({ ids: "abc", cheapest: "a", lead: "both" });
  });
  it("does not call anything the cheapest when the prices look the same", () => {
    expect(order([3000, 3000, 3010])).toMatchObject({ ids: "abc", cheapest: null, lead: "best" });
    expect(order([3000, 3500, 2980])).toMatchObject({ ids: "abc", cheapest: null, lead: "best" });
  });
  it("with a child, a pregnancy, an elderly person or reduced mobility the cheapest is marked but not moved", () => {
    expect(order([4000, 4500, 3180], "economico", false, true)).toEqual({ ids: "abc", cheapest: "c", lead: "best", saving: 800 });
    expect(order([3000, 3500, 4000], "economico", false, true)).toMatchObject({ ids: "abc", lead: "both" });
  });
  it("over budget: by cost, whatever was asked", () => {
    expect(order([4000, 4500, 3180], "conforto", true)).toMatchObject({ ids: "cab", lead: "over" });
    expect(order([4500, 4000, 3180], "economico", true)).toMatchObject({ ids: "cba", lead: "over" });
  });
  it("a stated budget the recommended one passes: the cheapest first, even with children or in Conforto", () => {
    const o = (budget: number, fragile = true) => orderVersions(list(6500, 7000, 5800), (v) => v.total, { over: false, budget, categoria: "conforto", fragile });
    expect(o(6000)).toMatchObject({ lead: "cheapest", saving: 700 });
    expect(o(6000).shown.map((v) => v.id).join("")).toBe("cab");
    expect(o(7000)).toMatchObject({ lead: "best", saving: 0 });
  });
  it("works with a single version", () => {
    expect(order([3000])).toMatchObject({ ids: "a", lead: "best" });
  });
});
