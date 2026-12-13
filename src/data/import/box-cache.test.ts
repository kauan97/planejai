import { describe, expect, it } from "vitest";
import { boxAround, cachedRows } from "./box-cache";

describe("cache of the rows of a box", () => {
  const rows = [{ id: "a" }];
  const box = boxAround([[-48.7, -27.9, -48.3, -27.4], [-49.8, -28.2, -49.3, -27.8]]);

  it("is reused while it covers the box needed", () => {
    expect(box).toEqual([-49.8, -28.2, -48.3, -27.4]);
    expect(cachedRows({ box, rows }, box)).toEqual(rows);
  });

  it("is dropped when the box grew past it, or when its area is unknown", () => {
    const withSaoJoaquim = boxAround([box, [-50.1, -28.45, -49.8, -28.2]]);
    expect(cachedRows({ box, rows }, withSaoJoaquim)).toBeNull();
    expect(cachedRows(rows, box)).toBeNull();
  });
});
