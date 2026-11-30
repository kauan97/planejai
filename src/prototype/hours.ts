/**
 * Minimal reader for OSM `opening_hours`, covering the common subset used in Floripa
 * ("Mo-Fr 11:00-15:00,18:00-23:00; Sa,Su 12:00-00:00", "24/7", "Su off").
 * Anything outside that subset (months, PH offsets, sunrise, comments) returns null = unknown:
 * we never guess opening hours, the UI falls back to "confira".
 * The full grammar lives in the `opening_hours` package (~5 MB, LGPL), too heavy for the Worker.
 */

const DAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"] as const;
type Interval = [start: number, end: number]; // minutes from 00:00; end may exceed 1440 (past midnight)
/** Index 0 = Monday. */
export type WeekHours = Interval[][];

const TIME = /^(\d{2}):(\d{2})$/;
const minutesOf = (hhmm: string): number | null => {
  const m = TIME.exec(hhmm);
  if (!m) return null;
  const value = Number(m[1]) * 60 + Number(m[2]);
  return value <= 24 * 60 ? value : null;
};

function parseDays(selector: string): number[] | null {
  const days = new Set<number>();
  for (const part of selector.split(",")) {
    if (part === "PH") continue; // public holidays: ignored, we only answer for regular weekdays
    const [from, to] = part.split("-");
    const a = DAYS.indexOf(from as (typeof DAYS)[number]);
    const b = to === undefined ? a : DAYS.indexOf(to as (typeof DAYS)[number]);
    if (a < 0 || b < 0) return null;
    for (let d = a; ; d = (d + 1) % 7) {
      days.add(d);
      if (d === b) break;
    }
  }
  return [...days];
}

function parseTimes(spec: string): Interval[] | null {
  if (spec === "off" || spec === "closed") return [];
  const intervals: Interval[] = [];
  for (const range of spec.split(",")) {
    const openEnd = range.endsWith("+");
    const [from, to] = (openEnd ? range.slice(0, -1) : range).split("-");
    const start = from === undefined ? null : minutesOf(from);
    const end = to === undefined ? null : minutesOf(to);
    if (start === null || end === null) return null;
    // "18:00-02:00" crosses midnight; an open end ("+") counts only up to the stated time.
    intervals.push([start, end <= start ? end + 24 * 60 : end]);
  }
  return intervals;
}

export function parseOpeningHours(raw: string): WeekHours | null {
  const value = raw.trim().replace(/\s*-\s*/g, "-").replace(/\s*,\s*/g, ",");
  if (value === "24/7") return DAYS.map(() => [[0, 24 * 60]]);
  const week: WeekHours = DAYS.map(() => []);
  let any = false;
  for (const rule of value.split(";").map((r) => r.trim()).filter(Boolean)) {
    const [first, ...rest] = rule.split(/\s+/);
    if (first === undefined || rest.length > 1) return null;
    const hasDays = rest.length === 1;
    const days = hasDays ? parseDays(first) : DAYS.map((_, i) => i);
    const times = parseTimes(hasDays ? rest[0]! : first);
    if (!days || !times) return null;
    // Later rules override earlier ones for the same days (OSM semantics).
    for (const d of days) week[d] = times;
    any = true;
  }
  return any ? week : null;
}

/** true/false when the hours are known, null when unknown. `weekday` follows Date#getUTCDay (0 = Sunday). */
export function isOpenAt(hours: WeekHours | null, weekday: number, minutes: number): boolean | null {
  if (!hours) return null;
  const today = (weekday + 6) % 7;
  const yesterday = (today + 6) % 7;
  return (
    hours[today]!.some(([a, b]) => minutes >= a && minutes < b) ||
    hours[yesterday]!.some(([, b]) => b > 24 * 60 && minutes < b - 24 * 60)
  );
}

const DAY_PT = ["segunda", "terça", "quarta", "quinta", "sexta", "sábado", "domingo"];

const hourPt = (minutes: number) => {
  const m = minutes % (24 * 60);
  if (m === 0) return "meia-noite";
  const h = Math.floor(m / 60);
  const min = m % 60;
  return `${h}h${min ? String(min).padStart(2, "0") : ""}`;
};
/** "das 12h às 21h", "das 18h à meia-noite", "24 horas". */
const intervalPt = ([a, b]: [number, number]) => {
  if (a === 0 && b >= 24 * 60) return "24 horas";
  const end = hourPt(b);
  return `das ${hourPt(a)} ${end === "meia-noite" ? "à" : "às"} ${end}`;
};
const join = (parts: string[]) => (parts.length > 1 ? `${parts.slice(0, -1).join(", ")} e ${parts.at(-1)}` : (parts[0] ?? ""));

/**
 * Plain Portuguese for an OSM `opening_hours` value, e.g. "Tu-Su 12:00-21:00" →
 * "de terça a domingo, das 12h às 21h". null when the value is outside the subset we read.
 */
export function describeOpeningHours(raw: string): string | null {
  const week = parseOpeningHours(raw);
  if (!week) return null;
  const key = (d: number) => week[d]!.map(([a, b]) => `${a}-${b}`).join(",");
  const groups: { from: number; to: number }[] = [];
  for (let d = 0; d < 7; d++) {
    if (!week[d]!.length) continue;
    const last = groups.at(-1);
    if (last && last.to === d - 1 && key(last.from) === key(d)) last.to = d;
    else groups.push({ from: d, to: d });
  }
  if (!groups.length) return null;
  const days = (g: { from: number; to: number }) =>
    g.from === 0 && g.to === 6 ? "todos os dias" : g.from === g.to ? DAY_PT[g.from]! : g.to === g.from + 1 ? `${DAY_PT[g.from]} e ${DAY_PT[g.to]}` : `de ${DAY_PT[g.from]} a ${DAY_PT[g.to]}`;
  return groups.map((g) => `${days(g)}, ${join(week[g.from]!.map(intervalPt))}`).join("; ");
}
