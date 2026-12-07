/**
 * Affinity model from the spec, over the AI drafts (data/<dest>/drafts): the quiz becomes a profile
 * in the same 18 dimensions as the places, and the draft constraints become hard filters.
 * Hand-written rules in engine.ts (wind, surf with small kids, sunset only at viewpoints, hours,
 * distance) stay on top: a draft can only add a bonus or remove a place, never force one in.
 */
import { AFFINITY_DIMENSIONS } from "../data/affinity-dimensions";
import type { Affinity, AffinityDimension, DaySlot } from "../data/schemas";
import type { RuntimeDraft } from "./runtime";
import type { TripParams } from "./params";
import { hasKids, hasSmallKids, type Category } from "./trip";
import { textOf } from "./text";

export type Profile = Record<AffinityDimension, number>;

/** "Tanto faz" and unanswered questions stay at 0.5: they neither reward nor penalize. */
export const NEUTRAL = 0.5;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export function profileOf(t: TripParams): Profile {
  const p = Object.fromEntries(AFFINITY_DIMENSIONS.map((d) => [d, NEUTRAL])) as Profile;
  const set = (d: AffinityDimension, v: number) => (p[d] = clamp01(v));

  // Interests: picked = 1; when the traveler picked some, the others drop a little.
  if (t.lugares.length) for (const i of ["beach_lively", "beach_quiet", "nature", "culture", "gastronomy"] as const) set(i, t.lugares.includes(i) ? 1 : 0.4);

  for (const style of t.comida) {
    if (style === "raiz") set("refinement", 0.15);
    if (style === "fine_dining") [set("refinement", 0.95), set("gastronomy", Math.max(p.gastronomy, 0.85))];
    if (style === "local") [set("heritage", 0.9), set("gastronomy", Math.max(p.gastronomy, 0.7))];
    if (style === "quiet") set("crowd", Math.min(p.crowd, 0.3));
  }
  if (t.comida.includes("raiz") && t.comida.includes("fine_dining")) set("refinement", NEUTRAL);

  if (t.noite.includes("live_music")) [set("live_music", 1), set("nightlife", 0.75)];
  if (t.noite.includes("party")) set("nightlife", 1);
  if (t.noite.includes("sunset_drinks")) set("sunset", 1);
  if (t.noite.includes("early_night") && !t.noite.includes("party") && !t.noite.includes("live_music")) set("nightlife", 0.1);

  if (t.ocasiao === "honeymoon" || t.ocasiao === "proposal") [set("romance", 1), set("sunset", Math.max(p.sunset, 0.8))];
  if (t.ocasiao === "friends") set("nightlife", Math.max(p.nightlife, 0.7));
  if (hasKids(t) || t.ocasiao === "first_trip_with_baby") set("kids", 1);

  if (t.badalado === "popular") [set("crowd", 0.8), set("hidden_gem", 0.2)];
  if (t.badalado === "hidden") [set("crowd", 0.25), set("hidden_gem", 0.9)];
  if (t.conhece === "first_time") [set("hidden_gem", Math.min(p.hidden_gem, 0.25)), set("photogenic", 0.75)];
  if (t.conhece === "knows_well") set("hidden_gem", Math.max(p.hidden_gem, 0.8));
  if (t.evitar.includes("crowds") || t.evitar.includes("queues")) set("crowd", 0.1);

  if (t.ritmo === "intense") set("effort", 0.8);
  if (t.ritmo === "relaxed") set("effort", 0.3);
  if (hasSmallKids(t)) set("effort", Math.min(p.effort, 0.3));
  if (t.idosos > 0 || t.mobilidade || t.evitar.includes("hard_trails")) set("effort", 0.1);
  return p;
}

/**
 * Tolerance dimensions: the profile is a ceiling (how much crowd or effort the group accepts), so
 * only a place above it costs points. Every other dimension is a taste: liking it (above neutral)
 * rewards places that have it, disliking it penalizes them.
 */
const CEILINGS = new Set<AffinityDimension>(["crowd", "effort"]);

/** Between -1 and 1; 0 for a neutral profile. Missing place dimensions count as 0 (spec). */
export function affinityScore(profile: Profile, place: Affinity): number {
  let sum = 0;
  let weights = 0;
  for (const d of AFFINITY_DIMENSIONS) {
    const want = profile[d];
    const weight = Math.abs(want - NEUTRAL) * 2;
    if (weight === 0) continue;
    const has = place[d] ?? 0;
    weights += weight;
    if (CEILINGS.has(d)) sum -= weight * Math.max(0, has - want) * 2;
    else sum += want > NEUTRAL ? weight * has : -weight * has;
  }
  return weights === 0 ? 0 : Math.max(-1, Math.min(1, sum / weights));
}

export type FitContext = { category: Category; hasCar: boolean; needsEasyAccess: boolean };

/** Why a draft rules a place out for this group; null = allowed. */
export function draftBlocks(t: TripParams, draft: RuntimeDraft, ctx: FitContext): string | null {
  const c = draft.constraints;
  const B = textOf(t.lang).blocks;
  const minAge = c.min_kid_age;
  if (minAge != null && t.criancas.some((age) => age < minAge)) return B.minAge(minAge);
  if (c.stroller === false && t.criancas.some((age) => age <= 2)) return B.stroller;
  if (c.wheelchair === false && t.mobilidade) return B.wheelchair;
  if ((c.access === "trail" || c.access === "boat") && ctx.needsEasyAccess) return B.access(c.access);
  if (c.requires_car === true && !ctx.hasCar) return B.car;
  if (c.dirt_road === true && (t.evitar.includes("dirt_roads") || t.gest)) return B.dirt;
  // Pregnancy (07/12/2026): nothing strenuous (the draft's effort), a calm trip without a medical claim.
  if (t.gest && (draft.affinity.effort ?? 0) > 0.6) return B.strenuous;
  // Backpackers fit wherever the economy trips do.
  const category = ctx.category === "mochileiro" ? "economico" : ctx.category;
  if (!draft.categories.includes(category)) return B.category;
  return null;
}

/** Points added to the engine's own score: affinity, plus a nudge when the slot is one the draft names. */
export const AFFINITY_WEIGHT = 2.5;
const SLOT_BONUS = 1;
const SLOT_MISMATCH = -1.5;

export function draftBonus(profile: Profile, draft: RuntimeDraft, slot: DaySlot): number {
  const slotFit = draft.best_slots.includes(slot) ? SLOT_BONUS : SLOT_MISMATCH;
  return affinityScore(profile, draft.affinity) * AFFINITY_WEIGHT + slotFit;
}

/** Time spent from the draft, kept within a sane band around the engine's default for the role. */
export function draftDuration(draft: RuntimeDraft | undefined, fallback: number): number {
  if (!draft) return fallback;
  return Math.round(Math.min(fallback * 1.3, Math.max(fallback * 0.6, draft.duration_minutes.typical)) / 5) * 5;
}
