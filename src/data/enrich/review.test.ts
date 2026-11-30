import { describe, expect, it } from "vitest";
import type { PlaceDraft } from "../schemas";
import { applyVerdict, reviewIssues } from "./review";

const draft: PlaceDraft = {
  id: "praia-teste",
  kind: "beach",
  display_name: "Praia Teste",
  skip: null,
  affinity: { beach_quiet: 0.9 },
  categories: ["economico", "conforto", "luxo"],
  duration_minutes: { min: 120, typical: 240 },
  best_slots: ["morning", "sunset"],
  constraints: { stroller: null, wheelchair: null, pet: null, min_kid_age: null, requires_daylight: null, requires_car: null, dirt_road: null, access: null },
  weather: { rain_ok: false, needs_calm_sea: null, bad_wind_from: [] },
  why_templates: ["Praia de teste, calma e pouco movimentada."],
  description: null,
  facts: {},
  review_notes: [],
  verification: "ai_extracted",
  sources: [{ type: "osm", ref: "way/1", fetched_at: "2026-11-06" }],
  updated_at: "2026-11-09",
};

describe("reviewIssues", () => {
  it("accepts one valid verdict per draft", () => {
    expect(reviewIssues([draft], [{ id: "praia-teste", verdict: "approve", reason: "Faz sentido." }])).toEqual([]);
  });

  it("rejects missing, unknown and repeated verdicts", () => {
    expect(reviewIssues([draft], [])).toEqual(["praia-teste: sem veredito"]);
    const issues = reviewIssues([draft], [
      { id: "praia-teste", verdict: "approve", reason: "Faz sentido." },
      { id: "praia-teste", verdict: "approve", reason: "Faz sentido." },
      { id: "outra", verdict: "reject", reason: "Não existe." },
    ]);
    expect(issues).toContain("praia-teste: veredito repetido");
    expect(issues).toContain("outra: não existe nos rascunhos");
  });

  it("requires a patch on fix, forbids it elsewhere and never lets it touch facts or sources", () => {
    expect(reviewIssues([draft], [{ id: "praia-teste", verdict: "fix", reason: "Corrigir." }]).length).toBeGreaterThan(0);
    expect(reviewIssues([draft], [{ id: "praia-teste", verdict: "approve", reason: "Ok, mas.", patch: { best_slots: ["morning"] } }]).length).toBeGreaterThan(0);
    expect(reviewIssues([draft], [{ id: "praia-teste", verdict: "fix", reason: "Corrigir.", patch: { facts: { x: 1 } } }]).length).toBeGreaterThan(0);
  });
});

describe("applyVerdict", () => {
  it("applies the patch, records the review and keeps rejected drafts out", () => {
    const fixed = applyVerdict(draft, { id: draft.id, verdict: "fix", reason: "Praia olha para o leste.", patch: { best_slots: ["morning"] } }, "2026-11-09");
    expect(fixed.best_slots).toEqual(["morning"]);
    expect(fixed.ai_review).toEqual({ by: "travel-critic", verdict: "fix", reason: "Praia olha para o leste.", at: "2026-11-09" });
    expect(fixed.sources).toEqual(draft.sources);
    const rejected = applyVerdict(draft, { id: draft.id, verdict: "reject", reason: "Duplicata de outra praia." }, "2026-11-09");
    expect(rejected.skip).toEqual({ reason: "Duplicata de outra praia." });
  });
});
