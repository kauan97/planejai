import type { Stop } from "./engine";

/**
 * The one moment of the trip worth remembering (docs/desenho-satisfacao-roteiro.md, item 2). It only points at a stop
 * the engine already chose for a reason: never at a meal, at a place that just filled an hour, or at a closed one.
 */
export type HighlightReason = "sunset" | "wholeDay" | "requested" | "program" | "curated" | "classic";

export type HighlightInput = {
  days: readonly { stops: readonly Stop[] }[];
  romantic: boolean;
  /** Curated classics of the destination (destinations.ts `highlights`). */
  curated: ReadonlySet<string>;
  isClassic: (p: Stop["place"]) => boolean;
  /** Reasons that mean "this fills the hour", in the trip's language. */
  filler: string;
  /** Good to visit, wrong to sell as the best of this trip. What the traveler asked for by name is never skipped. */
  skip: (stop: Stop) => boolean;
  kmFromBase: (stop: Stop) => number;
};

/** The square across the street from the lodging is rarely what they will remember. */
const NEXT_DOOR_KM = 1.5;

const PROGRAM_ROLES = new Set(["tour", "winery", "brewery"]);
const NEVER = new Set(["meal", "night", "treat"]);

function rate(stop: Stop, input: HighlightInput): { points: number; reason: HighlightReason } | null {
  if (NEVER.has(stop.role) || stop.closedAtStart || stop.why.includes(input.filler) || (!stop.requested && input.skip(stop))) return null;
  const options: { points: number; reason: HighlightReason }[] = [];
  if (stop.role === "sunset") options.push({ points: input.romantic ? 100 : 25, reason: "sunset" });
  if (stop.fullDay) options.push({ points: 90, reason: "wholeDay" });
  if (stop.requested) options.push({ points: 60, reason: "requested" });
  if (PROGRAM_ROLES.has(stop.role)) options.push({ points: 50, reason: "program" });
  if (input.curated.has(stop.place.id)) options.push({ points: 45, reason: "curated" });
  if (input.isClassic(stop.place)) options.push({ points: input.kmFromBase(stop) < NEXT_DOOR_KM ? 10 : 30, reason: "classic" });
  return options.sort((a, b) => b.points - a.points)[0] ?? null;
}

/** The best stop of the trip, or null when nothing stands out. On a tie, a middle day wins over the travel days. */
export function pickHighlight(input: HighlightInput): { stop: Stop; reason: HighlightReason } | null {
  const last = input.days.length - 1;
  let best: { stop: Stop; reason: HighlightReason; points: number } | null = null;
  input.days.forEach((day, index) => {
    for (const stop of day.stops) {
      const rated = rate(stop, input);
      if (!rated) continue;
      const points = rated.points - (last > 1 && (index === 0 || index === last) ? 6 : 0);
      if (!best || points > best.points) best = { stop, reason: rated.reason, points };
    }
  });
  return best;
}
