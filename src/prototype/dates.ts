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

/** Where the traveler lives: their days off come from their country's law (E3, 19/12/2026). */
export type HolidayCountry = "BR" | "AR" | "UY" | "PY";

/** Argentina and Uruguay move some holidays: Tuesday or Wednesday to the Monday before, Thursday or Friday to the Monday after. */
const toMonday = (date: string) => {
  const w = weekdayOf(date);
  return w === 2 || w === 3 ? addDays(date, 1 - w) : w === 4 || w === 5 ? addDays(date, 8 - w) : date;
};

/**
 * Holidays of the origin country, by law (read on 19/12/2026):
 * - AR, Ley 27.399: fixed ones, Carnaval (Monday and Tuesday) and Viernes Santo; 17/6, 17/8, 12/10 and 20/11 move to a
 *   Monday by the rule above. On a weekend the government may move them by decree (Decreto 614/2025): we keep the date.
 *   The yearly "días no laborables con fines turísticos" (2026: Resolución 164/2025) are not here: the employer
 *   decides, and the 2027 ones were not out on 19/12/2026;
 * - UY, Leyes 16.805 and 17.414: Carnaval, the Semana de Turismo (Monday to Friday before Easter) and the fixed ones;
 *   19/4, 18/5 and 12/10 move by the same rule. 6/1 is left out: Ley 17.414 makes it a working holiday (IMPO);
 * - PY, Ley 7544/2025: only the fixed ones. 1/3, 12/6, 20/6 and 29/9 move by a yearly decree we cannot know ahead.
 * Internal names "Carnaval" and "Sexta-feira Santa" are shared with Brazil (peak weeks and the dictionaries).
 */
export function holidaysOf(year: number, country: HolidayCountry = "BR"): Holiday[] {
  if (country === "BR") return nationalHolidays(year);
  const e = easter(year);
  const at = (md: string) => `${year}-${md}`;
  const list: Holiday[] = [{ date: at("01-01"), name: "Confraternização Universal", optional: false }, { date: addDays(e, -2), name: "Sexta-feira Santa", optional: false }, { date: at("05-01"), name: "Dia do Trabalho", optional: false }, { date: at("12-25"), name: "Natal", optional: false }];
  const add = (date: string, name: string, optional = false) => list.push({ date, name, optional });
  if (country === "AR") {
    add(addDays(e, -48), "Carnaval");
    add(addDays(e, -47), "Carnaval");
    add(at("03-24"), "Día de la Memoria");
    add(at("04-02"), "Malvinas");
    add(addDays(e, -3), "Jueves Santo", true);
    add(at("05-25"), "Revolución de Mayo");
    add(toMonday(at("06-17")), "Güemes");
    add(at("06-20"), "Día de la Bandera");
    add(at("07-09"), "Independencia");
    add(toMonday(at("08-17")), "San Martín");
    add(toMonday(at("10-12")), "Diversidad Cultural");
    add(toMonday(at("11-20")), "Soberanía Nacional");
    add(at("12-08"), "Inmaculada Concepción");
  } else if (country === "UY") {
    add(addDays(e, -48), "Carnaval");
    add(addDays(e, -47), "Carnaval");
    for (let d = -6; d <= -3; d++) add(addDays(e, d), "Semana de Turismo");
    add(toMonday(at("04-19")), "Desembarco de los 33");
    add(toMonday(at("05-18")), "Batalla de Las Piedras");
    add(at("06-19"), "Natalicio de Artigas");
    add(at("07-18"), "Jura de la Constitución");
    add(at("08-25"), "Independencia");
    add(toMonday(at("10-12")), "Día de la Diversidad Cultural");
    add(at("11-02"), "Día de los Difuntos");
  } else {
    add(addDays(e, -3), "Jueves Santo");
    add(at("05-14"), "Independencia");
    add(at("05-15"), "Independencia");
    add(at("08-15"), "Fundación de Asunción");
    add(at("12-08"), "Virgen de Caacupé");
  }
  return list.sort((a, b) => (a.date < b.date ? -1 : 1));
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

/** What the quiz answers ask of the dates: away from crowds, or the nights when the parties happen. */
export type DateWish = { quiet?: boolean; party?: boolean };
/** Early January is the fullest week in SC after New Year's Eve; "less crowd" also skips every national holiday. */
const crowded = (date: string, brazil: Map<string, Holiday>) =>
  (date.slice(5) >= "01-02" && date.slice(5) <= "01-10") || [-1, 0, 1].some((d) => brazil.has(addDays(date, d)) && weekdayOf(date) % 6 === 0) || brazil.has(date);

/** Days a family needs to book the trip: an earlier start only wins when the month has nothing close to it. */
const BOOKING_DAYS = 12;

/** Each possible start in the month (from tomorrow; this year, or next when the month has passed), scored. */
function scoreMonth(month: number, days: number, today: string, rainOf: RainOf, rainWeight: number, names: DomainText["dates"]["peaks"], country: HolidayCountry = "BR", wish: DateWish = {}) {
  const [ty, tm] = today.split("-").map(Number) as [number, number];
  const daysInMonth = (y: number) => new Date(Date.UTC(y, month, 0)).getUTCDate();
  const yearFor = (y: number) => {
    const starts = Array.from({ length: daysInMonth(y) }, (_, i) => iso(y, month, i + 1)).filter((d) => d > today);
    return starts.length ? starts : null;
  };
  const starts = (month >= tm ? yearFor(ty) : null) ?? yearFor(ty + 1)!;
  const year = Number(starts[0]!.slice(0, 4));
  // Crowds and prices in SC follow the Brazilian calendar; the traveler's days off follow their own country.
  const brazil = new Map([...nationalHolidays(year), ...nationalHolidays(year + 1)].map((h) => [h.date, h]));
  const holidays = country === "BR" ? brazil : new Map([...holidaysOf(year, country), ...holidaysOf(year + 1, country)].map((h) => [h.date, h]));
  // Neighboring starts share almost all their days: each day is looked up once (the form scores 12 months per tap).
  const known = new Map<string, { workday: boolean; peak: string | null; rain: number | null }>();
  const dayOf = (d: string) => {
    let day = known.get(d);
    if (!day) known.set(d, (day = { workday: weekdayOf(d) % 6 !== 0 && !holidays.has(d), peak: peakName(d, brazil, names), rain: rainOf(d) }));
    return day;
  };
  const evaluate = (start: string) => {
    const dates = Array.from({ length: days }, (_, i) => addDays(start, i));
    const facts = dates.map(dayOf);
    const workdays = facts.filter((d) => d.workday).length;
    const peaks = facts.map((d) => d.peak).filter((p): p is string => p !== null);
    const rains = facts.map((d) => d.rain).filter((r): r is number => r !== null);
    const rain = rains.length ? rains.reduce((a, b) => a + b, 0) / rains.length : 0;
    const crowd = wish.quiet ? dates.filter((d) => crowded(d, brazil)).length * 2.5 : 0;
    // Clubs open on Friday and Saturday: both nights inside the trip (the last day has no night).
    const nights = new Set(dates.slice(0, -1).map(weekdayOf));
    const noParty = wish.party ? [5, 6].filter((w) => !nights.has(w)).length * 5 : 0;
    // "Em janeiro" typed on December 27th is not a trip in six days (simulated users): time to book, when the month has it.
    const hurry = start < addDays(today, BOOKING_DAYS) ? 3 : 0;
    return { start, dates, workdays, peaks, rain, cost: workdays + peaks.length * 2.5 + rain * rainWeight + crowd + noParty + hurry };
  };
  // "Em março" ends in March: a start that spills into the next month only when nothing else fits.
  const inside = starts.filter((d) => Number(tripEnd(d, days).slice(5, 7)) === month);
  const options = (inside.length ? inside : starts).map(evaluate);
  const best = [...options].sort((a, b) => a.cost - b.cost || (a.start < b.start ? -1 : 1))[0]!;
  return { options, best, holidays, brazil };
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
export function pickDates(month: number, days: number, climate: ClimateMonth[], today: string, lang: Lang = "pt", sunny = false, country: HolidayCountry = "BR", wish: DateWish = {}): DateChoice {
  const T = textOf(lang);
  const W = T.dates;
  const { options, best, holidays, brazil } = scoreMonth(month, days, today, dailyRain(climate), rainWeightFor(sunny), W.peaks, country, wish);
  const last = best.dates[best.dates.length - 1]!;

  const reasons: string[] = [];
  // The price and crowd warning comes first: it is what changes the decision.
  const and = (items: string[]) => items.join(T.and);
  if (best.peaks.length) reasons.push(W.peak(and([...new Set(best.peaks)])));
  if (wish.quiet && !best.peaks.length && !best.dates.some((d) => crowded(d, brazil))) reasons.push(W.quiet);
  if (wish.party && [5, 6].every((w) => best.dates.slice(0, -1).some((d) => weekdayOf(d) === w))) reasons.push(W.party);
  reasons.push(W.span(onDay(T, best.start), onDay(T, last)));
  // Brazilian holidays: more people at the destination. From abroad, the traveler's own ones come first: a day off at home.
  if (country !== "BR") {
    const home = best.dates.flatMap((d) => (holidays.has(d) ? [holidays.get(d)!] : []));
    const homeNames = [...new Set(home.map((h) => W.holidays[h.name] ?? h.name))];
    if (homeNames.length) reasons.push(W.holidayHome(and(homeNames), country));
  }
  const inTrip = best.dates.flatMap((d) => (brazil.has(d) ? [brazil.get(d)!] : []));
  const names = [...new Set(inTrip.map((h) => W.holidays[h.name] ?? h.name))];
  if (names.length && !best.peaks.length) reasons.push(W.holiday(and(names), inTrip.some((h) => h.optional)));
  if (names.length && best.peaks.length) reasons.push(W.holidayPeak(and(names)));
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

/** Brazilian holidays that make a long weekend inside the trip (a Wednesday holiday fills no hotel). */
export function holidayNamesIn(dates: string[], lang: Lang = "pt"): string[] {
  const year = Number(dates[0]!.slice(0, 4));
  const T = textOf(lang).dates;
  const names = [...nationalHolidays(year), ...nationalHolidays(year + 1)]
    .filter((h) => dates.includes(h.date) && [1, 2, 4, 5].includes(weekdayOf(h.date)) && !peaksOf(h.date, 1, lang).length)
    .map((h) => T.holidays[h.name] ?? h.name);
  return [...new Set(names)];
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
export function longWeekends(today: string, count = 4, lang: Lang = "pt", country: HolidayCountry = "BR"): LongWeekend[] {
  const year = Number(today.slice(0, 4));
  const T = textOf(lang).dates;
  const out: LongWeekend[] = [];
  const all = [...holidaysOf(year, country), ...holidaysOf(year + 1, country)];
  const off = new Set(all.map((h) => h.date));
  const starts = new Set<string>();
  for (const h of all) {
    const w = weekdayOf(h.date);
    let start: string | null = null;
    let days = 0;
    let bridge = 0;
    if (h.name === "Carnaval") {
      if (w !== 1) continue; // the Tuesday is the same long weekend as the Monday
      [start, days] = [addDays(h.date, -2), 4];
    } else if (h.name === "Semana de Turismo") {
      // Uruguay: Monday to Friday off, Saturday to Sunday: 9 days (the Friday is the Sexta-feira Santa).
      if (w !== 1) continue;
      [start, days] = [addDays(h.date, -2), 9];
    } else if (country === "UY" && h.name === "Sexta-feira Santa") {
      continue; // inside the Semana de Turismo
    } else if (h.date.endsWith("-12-25")) {
      // On a Saturday or Sunday there is no extra day off (2027: travel-critic, 06/12/2026): no long weekend.
      if (w === 6 || w === 0) continue;
      [start, days] = [`${h.date.slice(0, 4)}-12-24`, 4];
      bridge = [1, 2, 3, 4, 5].includes(weekdayOf(`${h.date.slice(0, 4)}-12-24`)) ? 1 : 0;
    } else if (w === 5) [start, days] = [h.date, 3];
    else if (w === 1) [start, days] = [addDays(h.date, -2), 3];
    else if (w === 4) [start, days, bridge] = [h.date, 4, 1];
    else if (w === 2) [start, days, bridge] = [addDays(h.date, -3), 4, 1];
    if (!start || start <= today || starts.has(start)) continue;
    // Two holidays in a row (Jueves and Viernes Santo, 14 and 15 May): the day between is no bridge.
    if (bridge && !h.date.endsWith("-12-25")) bridge = Array.from({ length: days }, (_, i) => addDays(start!, i)).filter((d) => weekdayOf(d) % 6 !== 0 && !off.has(d)).length;
    starts.add(start);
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
  /** Where the traveler lives (E3): their holidays make the long weekends and the days off. */
  country?: HolidayCountry;
}): Period[] {
  const lang = o.lang ?? "pt";
  const count = o.count ?? 3;
  const months = o.months.length ? o.months : Array.from({ length: 12 }, (_, i) => i + 1);
  const rainOf = (date: string) => o.rainOf?.(Number(date.slice(5, 7))) ?? null;
  const seaOf = (date: string) => o.seaOf?.(Number(date.slice(5, 7))) ?? null;
  const weight = rainWeightFor(o.sunny);
  const horizon = tripEnd(o.today, 400);
  if (o.holiday) {
    return longWeekends(o.today, 40, lang, o.country ?? "BR")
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
      const { best } = scoreMonth(m, o.days, o.today, rainOf, weight, names, o.country ?? "BR");
      return { period: { start: best.start, days: o.days, holiday: null, bridge: 0, optional: false, peaks: [...new Set(best.peaks)], rain: rainOf(best.start), sea: seaOf(best.start) }, cost: best.cost };
    })
    .sort((a, b) => a.cost - b.cost || (a.period.start < b.period.start ? -1 : 1))
    .slice(0, count)
    .map((x) => x.period);
}
