/**
 * Picks trip dates when the traveler gives only the month, and explains the choice.
 * Criteria we can actually back with data: weekdays and national holidays (law), historical rain
 * chance per day (NASA POWER, climate.json) and the known peak weeks. Prices are NOT a criterion
 * yet: they need the booking partners.
 */
import type { ClimateMonth } from "../data/schemas";
import type { Lang } from "../i18n/lang";
import { textOf, type DomainText } from "./text";

export type Holiday = { date: string; name: string; optional: boolean };

const iso = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10);
const addDays = (date: string, days: number) => {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  return iso(y, m, d + days);
};
export const weekdayOf = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay();

/** Gregorian Easter (Meeus/Jones/Butcher). */
export function easter(year: number): string {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return iso(year, month, day);
}

/**
 * National holidays (Lei 662/1949, Lei 6.802/1980, Lei 14.759/2023) plus the national optional days
 * (pontos facultativos) that most people still get off. State and municipal holidays are not here yet.
 */
export function nationalHolidays(year: number): Holiday[] {
  const e = easter(year);
  const fixed: [string, string][] = [
    ["01-01", "Confraternização Universal"],
    ["04-21", "Tiradentes"],
    ["05-01", "Dia do Trabalho"],
    ["09-07", "Independência"],
    ["10-12", "Nossa Senhora Aparecida"],
    ["11-02", "Finados"],
    ["11-15", "Proclamação da República"],
    ["11-20", "Consciência Negra"],
    ["12-25", "Natal"],
  ];
  return [
    ...fixed.map(([md, name]) => ({ date: `${year}-${md}`, name, optional: false })),
    { date: addDays(e, -48), name: "Carnaval", optional: true },
    { date: addDays(e, -47), name: "Carnaval", optional: true },
    { date: addDays(e, -2), name: "Sexta-feira Santa", optional: false },
    { date: addDays(e, 60), name: "Corpus Christi", optional: true },
  ].sort((a, b) => (a.date < b.date ? -1 : 1));
}

/**
 * Weeks when prices and crowds peak: Christmas to New Year, Carnival, Holy Week (Thursday to Easter
 * Sunday) and the July school holidays. July dates vary by state; we use the common core (Jul 10–31).
 */
function peakName(date: string, holidays: Map<string, Holiday>, names: DomainText["dates"]["peaks"]): string | null {
  const md = date.slice(5);
  if (md >= "12-24" || md <= "01-01") return names.christmas;
  for (let d = -3; d <= 1; d++) if (holidays.get(addDays(date, d))?.name === "Carnaval") return names.carnival;
  for (let d = -2; d <= 1; d++) if (holidays.get(addDays(date, d))?.name === "Sexta-feira Santa") return names.easter;
  if (md >= "07-10" && md <= "07-31") return names.july;
  return null;
}

export type DateChoice = { start: string; reasons: string[] };

/** "num sábado", "numa quinta" (es: "un sábado"). */
const onDay = (T: DomainText, date: string) => {
  const w = weekdayOf(date);
  return T.dates.onDay(w, T.weekdays[w]!);
};
const pct = (v: number) => `${Math.round(v * 100)}%`;

/**
 * Best start date in the month for `days` days, from tomorrow on (this year, or next year when the
 * month has passed). Lower cost wins: workdays used (1 each), peak days (2.5 each: by default we stay out of
 * Christmas–New Year, Carnival, Holy Week and the July holidays), mean rain chance (×6).
 */
type RainOf = (date: string) => number | null;

/** Each possible start in the month (from tomorrow; this year, or next when the month has passed), scored. */
function scoreMonth(month: number, days: number, today: string, rainOf: RainOf, rainWeight: number, names: DomainText["dates"]["peaks"]) {
  const [ty, tm] = today.split("-").map(Number) as [number, number];
  const daysInMonth = (y: number) => new Date(Date.UTC(y, month, 0)).getUTCDate();
  const yearFor = (y: number) => {
    const starts = Array.from({ length: daysInMonth(y) }, (_, i) => iso(y, month, i + 1)).filter((d) => d > today);
    return starts.length ? starts : null;
  };
  const starts = (month >= tm ? yearFor(ty) : null) ?? yearFor(ty + 1)!;
  const year = Number(starts[0]!.slice(0, 4));
  const holidays = new Map([...nationalHolidays(year), ...nationalHolidays(year + 1)].map((h) => [h.date, h]));
  const evaluate = (start: string) => {
    const dates = Array.from({ length: days }, (_, i) => addDays(start, i));
    const workdays = dates.filter((d) => weekdayOf(d) % 6 !== 0 && !holidays.has(d)).length;
    const peaks = dates.map((d) => peakName(d, holidays, names)).filter((p): p is string => p !== null);
    const rains = dates.map(rainOf).filter((r): r is number => r !== null);
    const rain = rains.length ? rains.reduce((a, b) => a + b, 0) / rains.length : 0;
    return { start, dates, workdays, peaks, rain, cost: workdays + peaks.length * 2.5 + rain * rainWeight };
  };
  const options = starts.map(evaluate);
  const best = [...options].sort((a, b) => a.cost - b.cost || (a.start < b.start ? -1 : 1))[0]!;
  return { options, best, holidays };
}

/** Mean historical rain chance of a day (all the destination's regions), from climate.json. */
const dailyRain =
  (climate: ClimateMonth[]): RainOf =>
  (date) => {
    const m = Number(date.slice(5, 7));
    const rows = climate.filter((c) => c.month === m);
    if (!rows.length) return null;
    const day = Number(date.slice(8, 10)) - 1;
    return rows.reduce((sum, c) => sum + (c.rain_chance_by_day[day] ?? 0), 0) / rows.length;
  };

/** Rain weight in the date cost: "de preferência dias ensolarados" (sol=1) doubles it. */
export const rainWeightFor = (sunny: boolean) => (sunny ? 12 : 6);

/**
 * Best start date in the month for `days` days, from tomorrow on (this year, or next year when the
 * month has passed). Lower cost wins: workdays used (1 each), peak days (2.5 each: by default we stay out of
 * Christmas–New Year, Carnival, Holy Week and the July holidays), mean rain chance (×6, ×12 when the traveler
 * asked for sun).
 */
export function pickDates(month: number, days: number, climate: ClimateMonth[], today: string, lang: Lang = "pt", sunny = false): DateChoice {
  const T = textOf(lang);
  const W = T.dates;
  const { options, best, holidays } = scoreMonth(month, days, today, dailyRain(climate), rainWeightFor(sunny), W.peaks);
  const last = best.dates[best.dates.length - 1]!;

  const reasons: string[] = [];
  // The price and crowd warning comes first: it is what changes the decision.
  const and = (items: string[]) => items.join(T.and);
  if (best.peaks.length) reasons.push(W.peak(and([...new Set(best.peaks)])));
  reasons.push(W.span(onDay(T, best.start), onDay(T, last)));
  const inTrip = best.dates.flatMap((d) => (holidays.has(d) ? [holidays.get(d)!] : []));
  const names = [...new Set(inTrip.map((h) => W.holidays[h.name] ?? h.name))];
  if (names.length && !best.peaks.length) reasons.push(W.holiday(and(names), inTrip.some((h) => h.optional)));
  if (names.length && best.peaks.length) reasons.push(W.holidayPeak(and(names)));
  reasons.push(W.workdays(best.workdays));
  const monthRain = options.reduce((sum, o) => sum + o.rain, 0) / options.length;
  if (best.rain > 0) reasons.push(best.rain < monthRain - 0.02 ? W.rainLow(pct(best.rain), pct(monthRain)) : W.rainFlat(pct(best.rain)));
  const monthPeaks = new Set(options.flatMap((o) => o.peaks));
  if (monthPeaks.size && !best.peaks.length) reasons.push(W.outside(and([...monthPeaks])));
  return { start: best.start, reasons };
}

/** Peak weeks a trip touches (Christmas–New Year, Carnival…), in the language's words; empty when none. */
export function peaksOf(start: string, days: number, lang: Lang = "pt"): string[] {
  const year = Number(start.slice(0, 4));
  const holidays = new Map([...nationalHolidays(year - 1), ...nationalHolidays(year), ...nationalHolidays(year + 1)].map((h) => [h.date, h]));
  const names = textOf(lang).dates.peaks;
  const found = Array.from({ length: days }, (_, i) => peakName(addDays(start, i), holidays, names)).filter((p): p is string => p !== null);
  return [...new Set(found)];
}

export type LongWeekend = {
  /** Holiday as the language names it ("Natal", "Carnaval"). */
  name: string;
  start: string;
  days: number;
  /** Workdays the traveler takes off to make it ("emendar"): 0 or 1. */
  bridge: number;
  /** Peak week names the dates fall in (price and crowd warning). */
  peaks: string[];
  /** Ponto facultativo (Carnaval, Corpus Christi): the day off depends on the employer. */
  optional: boolean;
};

/**
 * The next long weekends ("feriadões") from tomorrow on, for one-tap dates in the form. A holiday on
 * Friday or Monday makes 3 days; on Thursday or Tuesday, 4 days by taking the Friday or Monday off.
 * Carnival is Saturday to Tuesday; Christmas starts on the 24th (none when the 25th is on a weekend). Mid-week and weekend holidays are left
 * out (no long weekend without 2 days off). Only national holidays: state ones are not in the law list.
 */
export function longWeekends(today: string, count = 4, lang: Lang = "pt"): LongWeekend[] {
  const year = Number(today.slice(0, 4));
  const T = textOf(lang).dates;
  const out: LongWeekend[] = [];
  for (const h of [...nationalHolidays(year), ...nationalHolidays(year + 1)]) {
    const w = weekdayOf(h.date);
    let start: string | null = null;
    let days = 0;
    let bridge = 0;
    if (h.name === "Carnaval") {
      if (w !== 1) continue; // the Tuesday is the same long weekend as the Monday
      [start, days] = [addDays(h.date, -2), 4];
    } else if (h.date.endsWith("-12-25")) {
      // On a Saturday or Sunday there is no extra day off (2027: travel-critic, 06/12/2026): no long weekend.
      if (w === 6 || w === 0) continue;
      [start, days] = [`${h.date.slice(0, 4)}-12-24`, 4];
      bridge = [1, 2, 3, 4, 5].includes(weekdayOf(`${h.date.slice(0, 4)}-12-24`)) ? 1 : 0;
    } else if (w === 5) [start, days] = [h.date, 3];
    else if (w === 1) [start, days] = [addDays(h.date, -2), 3];
    else if (w === 4) [start, days, bridge] = [h.date, 4, 1];
    else if (w === 2) [start, days, bridge] = [addDays(h.date, -3), 4, 1];
    if (!start || start <= today) continue;
    // New Year's official name (Confraternização Universal) does not fit a chip: people say "Ano-Novo".
    const name = h.date.endsWith("-01-01") ? T.newYear : (T.holidays[h.name] ?? h.name);
    out.push({ name, start, days, bridge, peaks: peaksOf(start, days, lang), optional: h.optional });
    if (out.length === count) break;
  }
  return out;
}

/** Last day of a trip (start + days − 1). */
export const tripEnd = (start: string, days: number) => addDays(start, days - 1);

/** A period the form suggests inside the traveler's window: a long weekend or the best stretch of a month. */
export type Period = {
  start: string;
  days: number;
  /** The long weekend's holiday ("Sexta-feira Santa"), null for a plain stretch of the month. */
  holiday: string | null;
  /** Workdays taken off to make the long weekend (0 or 1). */
  bridge: number;
  /** Peak week names the dates fall in (price and crowd warning). */
  peaks: string[];
  /** Ponto facultativo holiday (Carnaval, Corpus Christi): say the day off depends on the employer. */
  optional: boolean;
  /** Historical rain chance per day in that month (0–1), null when unknown. */
  rain: number | null;
  /** Mean sea temperature that month (°C), null inland or unknown. */
  sea: number | null;
};

/**
 * Up to `count` periods inside a window of months (07/12/2026, interview: "feriado prolongado no primeiro
 * semestre, de preferência dias ensolarados"), best first.
 * - `holiday`: only long weekends starting in the window, each with its own length;
 * - otherwise: the best stretch of `days` in each month of the window (same cost as pickDates).
 * The rain is historical (`rainOf`, per month): a lower chance ranks higher, and `sunny` doubles its weight.
 * Peak weeks are never hidden, only ranked lower and labelled.
 */
export function candidatePeriods(o: {
  months: number[];
  days: number;
  holiday: boolean;
  sunny: boolean;
  /** Pregnant traveler: a crowded peak (Carnaval, Semana Santa) goes last (travel-critic, 07/12/2026). */
  gest?: boolean;
  today: string;
  rainOf?: (month: number) => number | null;
  seaOf?: (month: number) => number | null;
  lang?: Lang;
  count?: number;
}): Period[] {
  const lang = o.lang ?? "pt";
  const count = o.count ?? 3;
  const months = o.months.length ? o.months : Array.from({ length: 12 }, (_, i) => i + 1);
  const rainOf = (date: string) => o.rainOf?.(Number(date.slice(5, 7))) ?? null;
  const seaOf = (date: string) => o.seaOf?.(Number(date.slice(5, 7))) ?? null;
  const weight = rainWeightFor(o.sunny);
  const horizon = tripEnd(o.today, 400);
  if (o.holiday) {
    return longWeekends(o.today, 40, lang)
      .filter((w) => w.start <= horizon && months.includes(Number(w.start.slice(5, 7))))
      .map((w) => {
        const rain = rainOf(w.start);
        return { period: { start: w.start, days: w.days, holiday: w.name, bridge: w.bridge, peaks: w.peaks, optional: w.optional, rain, sea: seaOf(w.start) }, cost: (w.peaks.length ? (o.gest ? 8 : 4) : 0) + (rain ?? 0) * weight + w.bridge * 0.5 };
      })
      .sort((a, b) => a.cost - b.cost || (a.period.start < b.period.start ? -1 : 1))
      .slice(0, count)
      .map((x) => x.period);
  }
  const names = textOf(lang).dates.peaks;
  return months
    .map((m) => {
      const { best } = scoreMonth(m, o.days, o.today, rainOf, weight, names);
      return { period: { start: best.start, days: o.days, holiday: null, bridge: 0, optional: false, peaks: [...new Set(best.peaks)], rain: rainOf(best.start), sea: seaOf(best.start) }, cost: best.cost };
    })
    .sort((a, b) => a.cost - b.cost || (a.period.start < b.period.start ? -1 : 1))
    .slice(0, count)
    .map((x) => x.period);
}
