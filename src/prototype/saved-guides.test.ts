import { beforeEach, describe, expect, it } from "vitest";
import { guideVote, isGuideSaved, listSavedGuides, setGuideVote, toggleSavedGuide } from "./saved-guides";

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
  };
});

describe("saved guides and votes (this device only)", () => {
  it("saves, lists newest first and removes on a second tap", () => {
    expect(toggleSavedGuide("/destinos/a/x", "X", new Date("2026-12-01"))).toBe(true);
    expect(toggleSavedGuide("/destinos/a/y", "Y", new Date("2026-12-02"))).toBe(true);
    expect(listSavedGuides().map((g) => g.title)).toEqual(["Y", "X"]);
    expect(toggleSavedGuide("/destinos/a/x", "X")).toBe(false);
    expect(isGuideSaved("/destinos/a/x")).toBe(false);
  });
  it("keeps the like or dislike per page, and clears it", () => {
    setGuideVote("/destinos/a/x", "dislike");
    expect(guideVote("/destinos/a/x")).toBe("dislike");
    expect(guideVote("/destinos/a/y")).toBeNull();
    setGuideVote("/destinos/a/x", null);
    expect(guideVote("/destinos/a/x")).toBeNull();
  });
  it("survives broken storage", () => {
    store.set("planejai:guias-salvos:v1", "{oops");
    expect(listSavedGuides()).toEqual([]);
  });
});
