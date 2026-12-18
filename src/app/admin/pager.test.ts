import { describe, expect, it } from "vitest";
import { pageCount, pageHref, pageWindow, parsePage } from "./pager";

describe("admin pager", () => {
  it("parses ?p= and clamps it to the pages that exist", () => {
    expect(parsePage(undefined, 5)).toBe(1);
    expect(parsePage("3", 5)).toBe(3);
    expect(parsePage("99", 5)).toBe(5);
    expect(parsePage("0", 5)).toBe(1);
    expect(parsePage("-2", 5)).toBe(1);
    expect(parsePage("2.5", 5)).toBe(1);
    expect(parsePage("abc", 5)).toBe(1);
    expect(parsePage("4", 0)).toBe(1);
  });

  it("counts pages, never fewer than one", () => {
    expect(pageCount(0, 30)).toBe(1);
    expect(pageCount(30, 30)).toBe(1);
    expect(pageCount(31, 30)).toBe(2);
  });

  it("shows first, last and neighbours, with … only for real gaps", () => {
    expect(pageWindow(1, 1)).toEqual([1]);
    expect(pageWindow(1, 3)).toEqual([1, 2, 3]);
    expect(pageWindow(6, 12)).toEqual([1, "…", 5, 6, 7, "…", 12]);
    expect(pageWindow(3, 12)).toEqual([1, 2, 3, 4, "…", 12]);
    expect(pageWindow(1, 4)).toEqual([1, 2, 3, 4]);
    expect(pageWindow(12, 12)).toEqual([1, "…", 11, 12]);
  });

  it("keeps the other params, drops p=1 and appends the anchor", () => {
    expect(pageHref("/admin/roteiros", { destino: "urubici", p: "3" }, "p", 2, "#lista")).toBe("/admin/roteiros?destino=urubici&p=2#lista");
    expect(pageHref("/admin/roteiros", { destino: undefined }, "p", 1, "#lista")).toBe("/admin/roteiros#lista");
    expect(pageHref("/admin/interacoes", { av: "2", rp: "3" }, "rp", 1)).toBe("/admin/interacoes?av=2");
  });
});
