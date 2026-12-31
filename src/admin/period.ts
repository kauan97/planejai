/**
 * The date filter of the admin metrics screens (Métricas, Roteiros criados; 23/12/2026). Days are Brasília calendar
 * days (UTC−3, no DST since 2019), as every counter is written (api/day.ts). Trips are kept 12 months, so a period never
 * starts before that. Pure: parsed from the query string, so a filtered screen is a link that survives a reload.
 */
import { brDay } from "@/app/api/day";

export const PRESETS = [
  { key: "hoje", label: "Hoje" },
  { key: "ontem", label: "Ontem" },
  { key: "7d", label: "7 dias" },
  { key: "28d", label: "28 dias" },
  { key: "90d", label: "90 dias" },
  { key: "12m", label: "12 meses" },
] as const;
export type PresetKey = (typeof PRESETS)[number]["key"];

/** Trips are deleted after 12 months (TRIPS_PRUNE, 31/12/2026): the oldest day that still has them. */
export const MAX_DAYS = 365;
/** Up to this many days the chart goes hour by hour. */
export const HOURLY_MAX_DAYS = 2;

export type Period = {
  /** First and last Brasília day, inclusive ("2026-12-21"). */
  from: string;
  to: string;
  days: number;
  preset: PresetKey | null;
  /** Today in Brasília: a period that ends today is still running. */
  today: string;
  /** The oldest day a date can be picked. */
  minDay: string;
};

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

export const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY_MS);
const validDay = (d: string | undefined): d is string => !!d && DAY_RE.test(d) && !Number.isNaN(Date.parse(`${d}T00:00:00Z`)) && new Date(`${d}T00:00:00Z`).toISOString().startsWith(d);

function make(from: string, to: string, preset: PresetKey | null, today: string): Period {
  return { from, to, days: daysBetween(from, to) + 1, preset, today, minDay: addDays(today, -(MAX_DAYS - 1)) };
}

export function presetPeriod(key: PresetKey, now: Date): Period {
  const today = brDay(now);
  switch (key) {
    case "hoje":
      return make(today, today, key, today);
    case "ontem":
      return make(addDays(today, -1), addDays(today, -1), key, today);
    case "7d":
      return make(addDays(today, -6), today, key, today);
    case "28d":
      return make(addDays(today, -27), today, key, today);
    case "90d":
      return make(addDays(today, -89), today, key, today);
    case "12m":
      return make(addDays(today, -(MAX_DAYS - 1)), today, key, today);
  }
}

/**
 * `?periodo=7d`, or `?de=2026-12-18&ate=2026-12-20` (a single day: `de` alone, or both equal). Dates are clamped to
 * the 12 months that have trips and to today; reversed dates are swapped. Anything else falls back to `fallback`.
 */
export function parsePeriod(q: { periodo?: string; de?: string; ate?: string }, now: Date, fallback: PresetKey = "7d"): Period {
  const today = brDay(now);
  const min = addDays(today, -(MAX_DAYS - 1));
  if (validDay(q.de) || validDay(q.ate)) {
    const clamp = (d: string) => (d < min ? min : d > today ? today : d);
    let from = clamp(validDay(q.de) ? q.de : q.ate!);
    let to = clamp(validDay(q.ate) ? q.ate : from);
    if (from > to) [from, to] = [to, from];
    const same = PRESETS.map((p) => presetPeriod(p.key, now)).find((p) => p.from === from && p.to === to);
    return same ?? make(from, to, null, today);
  }
  const key = PRESETS.find((p) => p.key === q.periodo)?.key ?? fallback;
  return presetPeriod(key, now);
}

/** The period of the same length just before (what the deltas compare against). */
export function previousPeriod(p: Period): Period {
  return { ...p, from: addDays(p.from, -p.days), to: addDays(p.from, -1), preset: null };
}

export const isHourly = (p: Period) => p.days <= HOURLY_MAX_DAYS;
export const isRunning = (p: Period) => p.to === p.today;
/** Refresh on its own only while it is happening and short (AutoRefresh: D1 rows read). */
export const isLive = (p: Period) => isRunning(p) && p.days <= 7;

/** Brasília day D runs from D 03h to D+1 02h UTC: the [from, to) range of `trips.created_hour` ("2026-12-21T13"). */
export function hourRange(p: Pick<Period, "from" | "to">): [string, string] {
  return [`${p.from}T03`, `${addDays(p.to, 1)}T03`];
}

/** Every UTC hour of the period, oldest first, up to the running hour when the period ends today. */
export function periodHours(p: Period, now: Date): string[] {
  const [start, end] = hourRange(p);
  const nowHour = now.toISOString().slice(0, 13);
  const out: string[] = [];
  for (let t = Date.parse(`${start}:00:00Z`); ; t += 3_600_000) {
    const h = new Date(t).toISOString().slice(0, 13);
    if (h >= end || h > nowHour) break;
    out.push(h);
  }
  return out;
}

/** Every Brasília day of the period, oldest first. */
export function periodDays(p: Pick<Period, "from" | "to">): string[] {
  const out: string[] = [];
  for (let d = p.from; d <= p.to; d = addDays(d, 1)) out.push(d);
  return out;
}

const short = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;

/** "Hoje", "7 dias, com hoje", "21/12" or "18/12 a 20/12". */
export function periodLabel(p: Period): string {
  if (p.preset === "hoje") return "Hoje";
  if (p.preset === "ontem") return `Ontem (${short(p.from)})`;
  if (p.preset) return `${PRESETS.find((x) => x.key === p.preset)!.label}, com hoje`;
  return p.from === p.to ? short(p.from) : `${short(p.from)} a ${short(p.to)}`;
}

/** "o dia anterior", "os 7 dias anteriores": what a delta is against. */
export const previousLabel = (p: Period) => (p.days === 1 ? "o dia anterior" : `os ${p.days} dias anteriores`);

/** The query params that rebuild the period (a preset by name, otherwise the dates). */
export function periodParams(p: Period): Record<string, string> {
  return p.preset ? { periodo: p.preset } : { de: p.from, ate: p.to };
}
