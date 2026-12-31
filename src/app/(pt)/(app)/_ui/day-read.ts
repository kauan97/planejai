/**
 * How far the itinerary was read (tech lead, 31/12/2026), for the journey history: a day that reached the middle of
 * the screen, a day whose last stop stayed on screen, and the end of the page. Pure: the page feeds it what the
 * IntersectionObservers see; each mark leaves once per trip.
 */
/** The end of the day has to stay on screen this long: a fling past it is not reading. */
export const STAY_MS = 1_000;
/** And at least this long since the day showed up. */
export const DAY_MS = 3_000;

export type ReadMark = { kind: "dia" | "leu" | "fim"; day?: number };
type Timers = { now: () => number; set: (f: () => void, ms: number) => unknown; clear: (t: unknown) => void };
const browser: Timers = { now: () => Date.now(), set: (f, ms) => setTimeout(f, ms), clear: (t) => clearTimeout(t as number) };

/** `sent` outlives the tracker (module-level in the page), so a swap that redraws the days repeats nothing. */
export function readTracker(trip: string, sent: Set<string>, emit: (m: ReadMark) => void, timers: Timers = browser) {
  const since = new Map<number, number>();
  const waiting = new Map<string, unknown>();
  const once = (m: ReadMark) => {
    const key = `${trip}:${m.kind}:${m.day ?? ""}`;
    if (sent.has(key)) return;
    sent.add(key);
    emit(m);
  };
  const hold = (m: ReadMark, visible: boolean, ms: number) => {
    const key = `${m.kind}:${m.day ?? ""}`;
    if (waiting.has(key)) timers.clear(waiting.get(key));
    waiting.delete(key);
    if (visible && !sent.has(`${trip}:${key}`)) waiting.set(key, timers.set(() => (waiting.delete(key), once(m)), ms));
  };
  const start = (day: number) => {
    if (!since.has(day)) since.set(day, timers.now());
    return since.get(day)!;
  };
  return {
    /** The day crosses the middle of the screen. */
    day(day: number) {
      start(day);
      once({ kind: "dia", day });
    },
    /** The end of the day entered or left the screen. */
    dayEnd(day: number, visible: boolean) {
      hold({ kind: "leu", day }, visible, visible ? Math.max(STAY_MS, DAY_MS - (timers.now() - start(day))) : 0);
    },
    /** The end of the page entered or left the screen. */
    pageEnd(visible: boolean) {
      hold({ kind: "fim" }, visible, STAY_MS);
    },
    stop() {
      for (const t of waiting.values()) timers.clear(t);
      waiting.clear();
    },
  };
}
