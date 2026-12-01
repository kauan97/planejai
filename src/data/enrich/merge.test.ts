import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PlaceDraft } from "../schemas";
import { mergeDrafts } from "./merge";

const reviewed = PlaceDraft.array().parse(JSON.parse(readFileSync("data/balneario-camboriu/drafts/beach.json", "utf8"))).find((d) => d.ai_review)!;

describe("enrich apply: merging a batch into the drafts", () => {
  it("never replaces a reviewed draft with the raw batch (the review survives a re-run)", () => {
    const byKind = new Map([[reviewed.kind, new Map([[reviewed.id, reviewed]])]]);
    const raw = { ...reviewed, ai_review: undefined } as unknown as typeof reviewed;
    expect(mergeDrafts(byKind, [raw])).toEqual({ added: 0, kept: 1 });
    expect(byKind.get(reviewed.kind)!.get(reviewed.id)!.ai_review).toEqual(reviewed.ai_review);
  });

  it("adds new ids, and replaces only with force", () => {
    const byKind = new Map<string, Map<string, typeof reviewed>>();
    expect(mergeDrafts(byKind, [reviewed])).toEqual({ added: 1, kept: 0 });
    const raw = { ...reviewed, ai_review: undefined } as unknown as typeof reviewed;
    expect(mergeDrafts(byKind, [raw], true)).toEqual({ added: 0, kept: 0 });
    expect(byKind.get(reviewed.kind)!.get(reviewed.id)!.ai_review).toBeUndefined();
  });
});
