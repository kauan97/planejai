/**
 * Date range picker rules (12/12/2026, tech lead): one calendar fills departure and return in two taps; tapping
 * "Volta" with a departure set changes only the return. Pure functions (dates as YYYY-MM-DD, UTC), tested.
 */

export type Phase = "start" | "end";
export type RangeTap = { start: string; end?: string; phase: Phase; done: boolean };

const toDate = (iso: string) => new Date(`${iso}T12:00:00Z`);
export const addDaysIso = (iso: string, n: number) => {
  const d = toDate(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
/** Days of a trip from `start` to `end`, both included. */
export const spanDays = (start: string, end: string) => Math.round((toDate(end).getTime() - toDate(start).getTime()) / 86_400_000) + 1;

/**
 * A tap on `day`. Phase "start": the day becomes the departure and the return is asked next. Phase "end": the day
 * becomes the return and the range is done, unless it is before the departure, which then moves there instead.
 */
export function tapDay(phase: Phase, start: string | undefined, day: string): RangeTap {
  if (phase === "start" || !start || day < start) return { start: day, phase: "end", done: false };
  return { start, end: day, phase: "end", done: true };
}

/** A day the traveler cannot tap: before `min`, or (choosing the return) past the longest trip the engine plans. */
export function isDisabled(day: string, o: { min: string; phase: Phase; start?: string; maxDays: number }): boolean {
  if (day < o.min) return true;
  return o.phase === "end" && Boolean(o.start) && day >= o.start! && spanDays(o.start!, day) > o.maxDays;
}

/** Weeks of a month (Sunday first, as Brazilian calendars), each with 7 cells: a date or null outside the month. */
export function monthGrid(year: number, month: number): (string | null)[][] {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const daysIn = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells: (string | null)[] = Array.from({ length: first.getUTCDay() }, () => null);
  for (let d = 1; d <= daysIn; d++) cells.push(new Date(Date.UTC(year, month - 1, d)).toISOString().slice(0, 10));
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));
}

/** The month after (or before, with -1) a "YYYY-MM" key. */
export function shiftMonth(key: string, by: number): string {
  const [y, m] = key.split("-").map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return d.toISOString().slice(0, 7);
}

export const isWeekend = (iso: string) => toDate(iso).getUTCDay() % 6 === 0;
