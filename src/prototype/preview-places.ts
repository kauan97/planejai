import type { Day } from "./engine";

const PLACES = 3;

/**
 * The names each suggestion card shows, one list per version. What only that version visits comes first: three cards
 * opening with the same two sights looked like the same trip (02/01/2027). Meals only complete a list without programs.
 * Each list keeps the order of the trip.
 */
export function previewPlaces(versions: readonly (readonly Day[])[]): string[][] {
  const named = (days: readonly Day[], meal: boolean) => [...new Set(days.flatMap((d) => d.stops.filter((x) => (x.role === "meal") === meal).map((x) => x.place.name)))];
  const programs = versions.map((days) => named(days, false));
  const shared = (name: string) => programs.filter((list) => list.includes(name)).length;
  return versions.map((days, i) => {
    const list = programs[i]!;
    if (!list.length) return named(days, true).slice(0, PLACES);
    // A stable sort: among equally rare places, the trip's own order.
    const keep = new Set([...list].sort((a, b) => shared(a) - shared(b)).slice(0, PLACES));
    return list.filter((n) => keep.has(n));
  });
}
