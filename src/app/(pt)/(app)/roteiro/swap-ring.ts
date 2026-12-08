/**
 * "Trocar" goes round a fixed list per stop (04/12/2026): the list is frozen the first time a stop is shown
 * (the engine's pick plus its alternatives), so after the last option the traveler is back at the original.
 * Before, the list was rebuilt around whatever was showing and the original could drop out of it.
 * Kept for the tab (sessionStorage), keyed by the trip and the slot.
 */
const KEY = "planejai:trocas";
let rings: Record<string, string[]> | null = null;

function load(): Record<string, string[]> {
  if (rings) return rings;
  try {
    rings = JSON.parse(sessionStorage.getItem(KEY) ?? "{}") as Record<string, string[]>;
  } catch {
    rings = {};
  }
  return rings;
}

/** The frozen list for this stop, created from what is showing now when there is none yet. */
export function swapRing(key: string, current: string, alternatives: string[]): string[] {
  if (typeof window === "undefined") return [current, ...alternatives.filter((id) => id !== current)];
  const all = load();
  const known = all[key];
  if (known?.includes(current)) return known;
  const ring = [current, ...alternatives.filter((id) => id !== current)];
  all[key] = ring;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(all));
  } catch {}
  return ring;
}

/**
 * The next option after the one showing (wraps around to the first). Options already elsewhere in the
 * itinerary (`taken`) are skipped: the engine never repeats a place, so pinning one did nothing on "Trocar".
 */
export const nextInRing = (ring: string[], current: string, taken: ReadonlySet<string> = new Set()): string | null => {
  const at = ring.indexOf(current);
  for (let step = 1; step < ring.length; step++) {
    const id = ring[(at + step) % ring.length]!;
    if (id !== current && !taken.has(id)) return id;
  }
  return null;
};
