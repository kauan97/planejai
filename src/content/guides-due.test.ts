import { describe, expect, it } from "vitest";
// @ts-expect-error plain script used by the workflow, no types
import { guidesDue, readGuides } from "../../scripts/guides-due.mjs";
import { ALL_CONTENT_PAGES } from "./pages";

const guides = [
  { path: "/destinos/x/a", publicadoEm: "2026-12-11" },
  { path: "/destinos/x/b", publicadoEm: "2026-12-14" },
  { path: "/destinos/x/c", publicadoEm: "2026-12-15" },
];

describe("guides due (daily release workflow)", () => {
  it("a missed day is caught up by the next run, and a live guide is not published again", () => {
    expect(guidesDue(guides, { "/destinos/x/a": "t" }, "2026-12-14")).toEqual(["/destinos/x/b"]);
    expect(guidesDue(guides, {}, "2026-12-14")).toEqual(["/destinos/x/a", "/destinos/x/b"]);
    expect(guidesDue(guides, { "/destinos/x/a": "t", "/destinos/x/b": "t" }, "2026-12-14")).toEqual([]);
  });

  it("reads every guide registered in pages.ts", () => {
    expect(readGuides()).toHaveLength(ALL_CONTENT_PAGES.length);
  });
});
