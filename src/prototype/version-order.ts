/** Below this the prices on the cards look the same: "a mais barata" would not help to choose. */
const STEP = 50;

type Versioned = { id: string };

export type VersionOrder<T extends Versioned> = {
  /** The versions in the order of the screen. */
  shown: T[];
  /** The lowest cost, or null when the prices on the cards look the same. */
  cheapest: T | null;
  /**
   * `over`: cheapest first, "Mais perto do seu orçamento". `cheapest`: who asked for a cheap trip sees the cheapest
   * first. `both`: the recommended one is also the cheapest. `best`: the engine's order.
   */
  lead: "over" | "cheapest" | "both" | "best";
  /** Asked for a cheap trip and another version costs less: how much less than the recommended one, rounded to R$ 50. */
  saving: number;
};

/**
 * The order of the suggestion cards (27/12/2026, docs/desenho-melhorias-funil.md 5a): most people who asked for a cheap
 * trip were opening the 3rd card. Only the screen changes; `versions[0]` is still the engine's recommendation.
 * `fragile` (child, pregnancy, elderly, reduced mobility): the cheaper one may be a hostel or a camp site, so it gets
 * its badge where it is and never the first place.
 */
export function orderVersions<T extends Versioned>(versions: readonly T[], cost: (v: T) => number, trip: { over: boolean; budget?: number | undefined; categoria: string; fragile: boolean }): VersionOrder<T> {
  const byCost = [...versions].sort((a, b) => cost(a) - cost(b));
  const lowest = byCost[0]!;
  const best = versions[0]!;
  const gap = (a: T, b: T) => Math.round((cost(a) - cost(b)) / STEP) * STEP;
  const next = lowest.id === best.id ? byCost[1] : best;
  const cheapest = next && gap(next, lowest) >= STEP ? lowest : null;
  const plain: VersionOrder<T> = { shown: [...versions], cheapest, lead: "best", saving: 0 };
  if (trip.over) return { ...plain, shown: byCost, lead: "over" };
  // The recommended one passes the budget and another costs less: a ceiling was stated, so the cheapest leads,
  // whoever travels (27/12/2026, a family with "no máximo 6 mil" saw a dearer card first).
  if (trip.budget && cheapest && cheapest.id !== best.id && cost(best) > trip.budget) {
    return { shown: [cheapest, ...versions.filter((v) => v.id !== cheapest.id)], cheapest, lead: "cheapest", saving: gap(best, cheapest) };
  }
  if (trip.categoria !== "economico" && trip.categoria !== "mochileiro") return plain;
  if (!cheapest) return plain;
  if (cheapest.id === best.id) return { ...plain, lead: "both" };
  const saving = gap(best, cheapest);
  if (trip.fragile) return { ...plain, saving };
  return { shown: [cheapest, ...versions.filter((v) => v.id !== cheapest.id)], cheapest, lead: "cheapest", saving };
}
