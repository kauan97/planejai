/**
 * "Não quero perder": where each requested place goes in the trip, before the engine fills the rest.
 *
 * Pure and deterministic (the engine passes what it knows about each day). Greedy, most constrained
 * first: a place with few possible slots is placed before one that fits anywhere. Each placement
 * weighs, in this order: the slot the place is best at, the day's region (same or neighbor), how many
 * requests the day already has (spread them, but keep same-region requests together), the weather
 * (beaches on the drier days) and the arrival/return days (lighter). A day whose region differs from
 * a request placed in it takes the request's region, so the rest of the day is filled nearby.
 */
import type { Slot } from "./engine";

export type AnchorPlace = {
  id: string;
  kind: string;
  region: string | null;
  /** Slots the place can fill, best first (from roleFor and the kind's preference). */
  slots: Slot[];
  /** Where it is: requests far apart do not share a day (no crossing the island twice). */
  geo?: { lat: number; lng: number };
  /** Our own extra (a colonial café, a brewery): placed after every request, and never reported as unplaced. */
  optional?: boolean;
  /** An extra the traveler ticked ("Incluir"): placed along with the requests, before our own extras. */
  asked?: boolean;
  /**
   * Far from the lodging (the colonial café of Pomerode on a Blumenau trip): goes on a day already in its region.
   * "require": otherwise it stays out; "prefer": the traveler asked for the kind, so it comes in anyway.
   */
  ownRegion?: "require" | "prefer";
};

export type AnchorDay = {
  slots: Slot[];
  region: string;
  /** Historical/forecast chance of rain, 0–100; null when unknown. */
  rainChance: number | null;
  /** Arrival or return day: only short, flexible requests there. */
  edge: boolean;
  /** Slots the day can open for a request that fits nowhere else (an afternoon on a balanced day). */
  extra?: Slot[];
};

export type AnchorPlan = {
  /** `${dayIndex}|${slot}` → place id. */
  at: Map<string, string>;
  /** Region a day must take because of a request placed in it. */
  regions: Map<number, string>;
  /** Extra slots opened for a request, per day. */
  opened: Map<number, Slot[]>;
  /** Requested ids that did not fit (no free slot, closed every day…). */
  unplaced: string[];
};

export type AnchorEnv = {
  neighbors: (region: string) => string[];
  /** False when the place is known to be closed at that slot on that day. */
  isOpen: (placeId: string, day: number, slot: Slot) => boolean;
  /** Slot already taken by something the traveler fixed by hand ("fixo"). */
  fixed: (day: number, slot: Slot) => boolean;
};

export const slotKey = (day: number, slot: Slot) => `${day}|${slot}`;

/** Preferred slots by kind: viewpoints at sunset, beaches in the morning, strolls in the afternoon. */
export function preferredSlots(kind: string, isViewpoint: boolean, isStroll: boolean): Slot[] {
  if (isStroll) return ["afternoon", "morning"];
  if (kind === "attraction" && isViewpoint) return ["sunset", "afternoon", "morning"];
  if (kind === "attraction") return ["morning", "afternoon"];
  if (kind === "beach") return ["morning", "afternoon"];
  if (kind === "trail") return ["morning", "afternoon"];
  if (kind === "restaurant") return ["lunch", "dinner"];
  if (kind === "bar") return ["night"];
  return [];
}

type Geo = { lat: number; lng: number };
const kmBetween = (a: Geo, b: Geo) => {
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};

type Spot = { day: number; slot: Slot };

/**
 * Two steps: a greedy pass (most constrained first) and then a small local search that moves or swaps
 * requests while the whole plan gets better. The plan's score adds, per request, how well its slot and
 * day fit (preferred slot, region, rain, arrival/return days, an opened afternoon) and, per pair on the
 * same day, a penalty for being far apart: that is what keeps two southern requests on one southern day.
 */
export function planAnchors(places: AnchorPlace[], days: AnchorDay[], env: AnchorEnv): AnchorPlan {
  const usable = (p: AnchorPlace, { day, slot }: Spot) => {
    const d = days[day]!;
    const regular = d.slots.includes(slot);
    return (regular || (d.extra ?? []).includes(slot)) && p.slots.includes(slot) && !env.fixed(day, slot) && env.isOpen(p.id, day, slot);
  };
  const own = (p: AnchorPlace, { day, slot }: Spot) => {
    const d = days[day]!;
    let score = -p.slots.indexOf(slot) * 3;
    if (p.region) score += p.region === d.region ? 6 : env.neighbors(d.region).includes(p.region) ? 3 : 0;
    if (p.kind === "beach" && d.rainChance !== null) score -= d.rainChance / 20;
    // Arrival/return days stay light: a sight there costs more than opening an afternoon on a regular day.
    if (d.edge) score -= p.kind === "restaurant" || p.kind === "bar" ? 1 : 9;
    if (!d.slots.includes(slot)) score -= 7;
    return score - day * 0.01;
  };
  /** A far extra on a day that neither is nor becomes its region's. */
  const strays = (p: AnchorPlace, { day }: Spot, plan: Map<string, Spot>) =>
    p.ownRegion !== undefined && days[day]!.region !== p.region && !places.some((q) => !q.optional && q.region === p.region && plan.get(q.id)?.day === day);
  const total = (plan: Map<string, Spot>) => {
    let sum = 0;
    const list = [...plan.entries()];
    for (const [id, spot] of list) if (strays(places.find((p) => p.id === id)!, spot, plan)) sum -= 25;
    for (const [id, spot] of list) sum += own(places.find((p) => p.id === id)!, spot);
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) {
        const [a, sa] = list[i]!;
        const [b, sb] = list[j]!;
        if (sa.day !== sb.day) continue;
        sum -= 2; // spread the requests over the days…
        const ga = places.find((p) => p.id === a)!.geo;
        const gb = places.find((p) => p.id === b)!.geo;
        if (ga && gb) sum -= Math.max(0, kmBetween(ga, gb) - 8) * 0.3; // …but never across the destination
      }
    return sum;
  };
  const taken = (plan: Map<string, Spot>, spot: Spot, except?: string) =>
    [...plan.entries()].some(([id, s]) => id !== except && s.day === spot.day && s.slot === spot.slot);
  const spotsOf = (p: AnchorPlace) => days.flatMap((_, day) => p.slots.map((slot) => ({ day, slot }))).filter((sp) => usable(p, sp));

  // 1. Greedy: most constrained first; each takes its best spot given the ones already placed.
  const plan = new Map<string, Spot>();
  const unplaced: string[] = [];
  // Ticked by the traveler, then the rest of the requests and classics, then our own extras.
  const rank = (p: AnchorPlace) => (p.asked ? 0 : p.optional ? 2 : 1);
  const order = places.map((p, i) => ({ p, i, n: spotsOf(p).length })).sort((a, b) => rank(a.p) - rank(b.p) || a.n - b.n || a.i - b.i);
  for (const { p } of order) {
    let best: { spot: Spot; score: number } | null = null;
    for (const spot of spotsOf(p)) {
      if (taken(plan, spot)) continue;
      plan.set(p.id, spot);
      const score = total(plan);
      plan.delete(p.id);
      if (!best || score > best.score) best = { spot, score };
    }
    if (best) plan.set(p.id, best.spot);
    else if (!p.optional) unplaced.push(p.id);
  }

  // 2. Local search: move one request, or swap two, while the plan improves (bounded, deterministic).
  for (let round = 0; round < 40; round++) {
    let improved = false;
    const current = total(plan);
    outer: for (const p of places) {
      const from = plan.get(p.id);
      if (!from) continue;
      for (const spot of spotsOf(p)) {
        const other = [...plan.entries()].find(([id, s]) => id !== p.id && s.day === spot.day && s.slot === spot.slot)?.[0];
        if (other && !usable(places.find((q) => q.id === other)!, from)) continue;
        plan.set(p.id, spot);
        if (other) plan.set(other, from);
        if (total(plan) > current + 1e-6) {
          improved = true;
          break outer;
        }
        plan.set(p.id, from);
        if (other) plan.set(other, spot);
      }
    }
    if (!improved) break;
  }

  for (const p of places) {
    const spot = plan.get(p.id);
    if (spot && p.ownRegion === "require" && strays(p, spot, plan)) plan.delete(p.id);
  }

  // 3. The plan as the engine reads it: slot → id, regions pulled by far requests, afternoons opened.
  const at = new Map<string, string>();
  const regions = new Map<number, string>();
  const opened = new Map<number, Slot[]>();
  for (const p of places) {
    const spot = plan.get(p.id);
    if (!spot) continue;
    at.set(slotKey(spot.day, spot.slot), p.id);
    if (!days[spot.day]!.slots.includes(spot.slot)) opened.set(spot.day, [...(opened.get(spot.day) ?? []), spot.slot]);
  }
  days.forEach((d, day) => {
    // An optional place (brewery, colonial café) never pulls the day: it is a bonus, and a rebuild with pins
    // (no anchoring) must see the same regions, or the "Trocar" options reshuffle.
    const here = places.filter((p) => plan.get(p.id)?.day === day && p.region && !p.optional);
    if (!here.length || here.some((p) => p.region === d.region)) return;
    // The day takes the region of its requests (the most common one), so the rest is filled nearby.
    const counts = new Map<string, number>();
    for (const p of here) counts.set(p.region!, (counts.get(p.region!) ?? 0) + 1);
    regions.set(day, [...counts.entries()].sort((a, b) => b[1] - a[1])[0]![0]);
  });
  return { at, regions, opened, unplaced };
}
