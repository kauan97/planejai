import { describe, expect, it } from "vitest";
import type { Candidate, DraftVerdict, PlaceDraft } from "../schemas";
import { CAPS, flagOf, missingVerdicts, PER_BASE, pickForDrafts, planReview } from "./select";

const CENTER = { lat: -28.0, lng: -49.6 };
const FAR_BASE = { lat: -28.3, lng: -49.93 };
const candidate = (id: string, geo = CENTER, tags: Record<string, string> = {}) =>
  ({ id, kind: "restaurant", name: id, geo, tags, wikidata: null }) as unknown as Candidate;
const many = (n: number, prefix: string, geo = CENTER, tags: Record<string, string> = {}) => Array.from({ length: n }, (_, i) => candidate(`${prefix}-${i}`, geo, tags));
const ctx = (over: Partial<Parameters<typeof pickForDrafts>[2]> = {}) => ({ bases: [CENTER], closed: new Set<string>(), done: new Set<string>(), ...over });

describe("pickForDrafts", () => {
  it("caps the city, not the run: a second run adds nothing", () => {
    const all = many(300, "r");
    const first = pickForDrafts("restaurant", all, ctx());
    expect(first).toHaveLength(CAPS.restaurant!);
    expect(pickForDrafts("restaurant", all, ctx({ done: new Set(first.map((c) => c.id)) }))).toEqual([]);
  });

  it("covers every base, even when the center has better records or the city is at its cap", () => {
    const center = many(200, "centro", CENTER, { cuisine: "regional", website: "x", phone: "1" });
    const all = [...center, ...many(30, "base", FAR_BASE)];
    const bases = [CENTER, FAR_BASE];
    const atBase = (list: Candidate[]) => list.filter((c) => c.id.startsWith("base")).length;
    expect(atBase(pickForDrafts("restaurant", all, ctx({ bases })))).toBe(PER_BASE.restaurant);
    const full = new Set(center.slice(0, CAPS.restaurant).map((c) => c.id));
    const added = pickForDrafts("restaurant", all, ctx({ bases, done: full }));
    expect(atBase(added)).toBe(PER_BASE.restaurant);
    expect(added).toHaveLength(PER_BASE.restaurant!);
  });

  it("puts the typical food first and leaves closed places out", () => {
    const all = [candidate("aberto"), candidate("fechado"), candidate("truta", CENTER, { cuisine: "trout" })];
    expect(pickForDrafts("restaurant", all, ctx({ signature: /trout/, closed: new Set(["fechado"]) })).map((c) => c.id)).toEqual(["truta", "aberto"]);
  });

  it("never caps what shapes the itinerary", () => {
    expect(pickForDrafts("attraction", many(300, "a"), ctx())).toHaveLength(300);
  });
});

const draft = (id: string, over: Partial<PlaceDraft> = {}) =>
  ({ id, kind: "restaurant", skip: null, categories: ["economico"], best_slots: ["lunch"], constraints: { access: null, dirt_road: null }, review_notes: [], ...over }) as unknown as PlaceDraft;
const verdicts = (ids: string[], verdict: DraftVerdict["verdict"] = "approve") => ids.map((id) => ({ id, verdict, reason: "Motivo." }) as DraftVerdict);

describe("planReview", () => {
  const plain = Array.from({ length: 100 }, (_, i) => draft(`r-${i}`));

  it("flags doubts, luxury, sunset and hard access", () => {
    expect(flagOf(draft("a"))).toBeNull();
    expect(flagOf(draft("a", { review_notes: ["Confirmar."] }))).not.toBeNull();
    expect(flagOf(draft("a", { categories: ["luxo"] }))).not.toBeNull();
    expect(flagOf(draft("a", { best_slots: ["sunset"] }))).not.toBeNull();
    expect(flagOf(draft("a", { constraints: { access: "boat" } as PlaceDraft["constraints"] }))).not.toBeNull();
  });

  it("reviews every beach, trail and attraction, and skips what was already reviewed", () => {
    const reviewed = draft("velha", { kind: "beach", ai_review: { by: "travel-critic", verdict: "approve", reason: "Motivo.", at: "2026-12-01" } });
    expect(planReview([draft("praia", { kind: "beach" }), draft("trilha", { kind: "trail" }), reviewed])).toEqual({ required: ["praia", "trilha"], sample: [], rest: [] });
  });

  it("samples the unflagged ones, the same way in any order", () => {
    const plan = planReview([...plain, draft("fino", { categories: ["luxo"] })]);
    expect(plan.required).toEqual(["fino"]);
    expect(plan.sample).toHaveLength(15);
    expect(plan.rest).toHaveLength(85);
    expect(planReview([...plain].reverse()).sample).toEqual(plan.sample);
  });

  it("asks for all of them when more than 10% of the sample is wrong", () => {
    const plan = planReview(plain);
    expect(missingVerdicts(plan, verdicts(plan.sample))).toMatchObject({ ids: [], sampleFailed: false });
    const bad = [...verdicts(plan.sample.slice(0, 2), "reject"), ...verdicts(plan.sample.slice(2))];
    const failed = missingVerdicts(plan, bad);
    expect(failed.sampleFailed).toBe(true);
    expect(failed.ids).toEqual(plan.rest);
    expect(missingVerdicts(plan, [...bad, ...verdicts(plan.rest)]).ids).toEqual([]);
  });
});
