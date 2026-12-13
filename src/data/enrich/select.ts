/**
 * What the offline AI works on (expansion plan, 12/12/2026), to spend the quota where it changes a trip:
 *  - pickForDrafts: which restaurants and bars get a draft. The cap is per city, counting the drafts it already
 *    has (it used to be per run: each rerun released another full cap, and Blumenau ended with 381 restaurants).
 *  - planReview: which drafts the travel-critic must judge. Beaches, trails and attractions: all. Restaurants and
 *    bars: the flagged ones plus a fixed sample of the rest; too many errors in the sample = review them all.
 * Pure functions: prepare.ts and review.ts do the reading and writing.
 */
import type { Candidate, CandidateKind, DraftVerdict, PlaceDraft } from "../schemas";
import { haversine } from "../import/origins";
import { cuisineFromName } from "../../prototype/cuisine-name";

type Geo = { lat: number; lng: number };

/** Drafts per city. Beaches, trails and attractions have no cap: they shape the itinerary. */
export const CAPS: Partial<Record<CandidateKind, number>> = { restaurant: 120, bar: 40 };
/** Every base needs meals around it, even when the center has more complete records. */
export const PER_BASE: Partial<Record<CandidateKind, number>> = { restaurant: 15, bar: 4 };
/** How far from the base a dinner still makes sense (same radius of the engine's meals). */
export const BASE_KM = 8;

const DETAIL_TAGS = ["cuisine", "opening_hours", "website", "contact:website", "phone", "wikidata", "description"];
export const completeness = (c: Pick<Candidate, "tags" | "wikidata">) => DETAIL_TAGS.filter((k) => c.tags[k]).length + (c.wikidata ? 2 : 0);

export type PickContext = {
  bases: readonly Geo[];
  signature?: RegExp;
  /** Ids Foursquare lists as closed. */
  closed: ReadonlySet<string>;
  /** Ids that already have a draft. */
  done: ReadonlySet<string>;
};

/** Candidates to draft now, best first. `candidates`: the presentable ones of one kind. */
export function pickForDrafts(kind: CandidateKind, candidates: readonly Candidate[], ctx: PickContext): Candidate[] {
  const kmToBase = (c: Candidate) => Math.min(...ctx.bases.map((b) => haversine(b, c.geo)));
  const score = (c: Candidate) => {
    const km = kmToBase(c);
    const typical = ctx.signature?.test(c.tags.cuisine ?? cuisineFromName(c.name) ?? "") ? 3 : 0;
    return completeness(c) + typical + (km <= 2 ? 3 : km <= 5 ? 2 : km <= BASE_KM ? 1 : 0);
  };
  const cap = CAPS[kind];
  const open = candidates.filter((c) => !ctx.done.has(c.id) && !ctx.closed.has(c.id));
  const rank = new Map(open.map((c) => [c.id, cap === undefined ? completeness(c) : score(c)]));
  const sorted = [...open].sort((a, b) => rank.get(b.id)! - rank.get(a.id)! || (a.id < b.id ? -1 : 1));
  if (cap === undefined) return sorted;

  const drafted = candidates.filter((c) => ctx.done.has(c.id));
  const picked = new Set<string>();
  // The bases come first, even over the cap: a city already at its cap that gains a base (São Joaquim) still needs dinners there.
  for (const base of ctx.bases) {
    const near = (c: Candidate) => haversine(base, c.geo) <= BASE_KM;
    let missing = (PER_BASE[kind] ?? 0) - drafted.filter(near).length - sorted.filter((c) => picked.has(c.id) && near(c)).length;
    for (const c of sorted) {
      if (missing <= 0) break;
      if (picked.has(c.id) || !near(c)) continue;
      picked.add(c.id);
      missing -= 1;
    }
  }
  for (const c of sorted) {
    if (drafted.length + picked.size >= cap) break;
    picked.add(c.id);
  }
  return sorted.filter((c) => picked.has(c.id));
}

/** Share of the unflagged restaurants and bars that is reviewed anyway. */
export const SAMPLE_RATE = 0.15;
/** Below this many unflagged drafts a sample says nothing: review them all. */
export const MIN_SAMPLE = 10;
/** More errors than this in the sample = the unflagged ones are not trustworthy: review them all. */
export const MAX_SAMPLE_ERRORS = 0.1;
const SAMPLED_KINDS: readonly CandidateKind[] = ["restaurant", "bar"];

/**
 * Why a restaurant or bar draft always goes to the critic. Luxury and sunset without evidence were nearly all the
 * errors left outside the author's own doubts in Florianópolis and Blumenau (back-test of 12/12/2026).
 */
export function flagOf(d: PlaceDraft): string | null {
  if (d.review_notes.length) return "dúvida do autor";
  if (d.skip) return null; // already out of every itinerary
  if (d.categories.includes("luxo")) return "marcado como luxo";
  if (d.best_slots.includes("sunset")) return "pôr do sol";
  if (d.constraints.access === "trail" || d.constraints.access === "boat" || d.constraints.dirt_road) return "acesso difícil";
  return null;
}

/** Stable order that does not follow the name (FNV-1a), so the sample is the same on every run. */
function hash(id: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 0x01000193) >>> 0;
  return h;
}

export type ReviewPlan = { required: string[]; sample: string[]; rest: string[] };

/** Splits the drafts still without a review. `rest` may stay unreviewed if the sample is good. */
export function planReview(drafts: readonly PlaceDraft[]): ReviewPlan {
  const pending = drafts.filter((d) => !d.ai_review);
  const free = pending.filter((d) => SAMPLED_KINDS.includes(d.kind) && flagOf(d) === null).map((d) => d.id);
  const size = Math.max(MIN_SAMPLE, Math.ceil(free.length * SAMPLE_RATE));
  const order = [...free].sort((a, b) => hash(a) - hash(b) || (a < b ? -1 : 1));
  const sample = order.slice(0, size);
  const freeIds = new Set(free);
  return { required: pending.filter((d) => !freeIds.has(d.id)).map((d) => d.id), sample, rest: order.slice(size) };
}

/** Ids still without the verdict they need: the required and sampled ones, plus the rest when the sample fails. */
export function missingVerdicts(plan: ReviewPlan, verdicts: readonly DraftVerdict[]): { ids: string[]; sampleErrors: number; sampleFailed: boolean } {
  const byId = new Map(verdicts.map((v) => [v.id, v.verdict]));
  const wrong = plan.sample.filter((id) => byId.has(id) && byId.get(id) !== "approve").length;
  const sampleErrors = plan.sample.length ? wrong / plan.sample.length : 0;
  const sampleFailed = sampleErrors > MAX_SAMPLE_ERRORS;
  const needed = [...plan.required, ...plan.sample, ...(sampleFailed ? plan.rest : [])];
  return { ids: needed.filter((id) => !byId.has(id)), sampleErrors, sampleFailed };
}
