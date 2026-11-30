/**
 * Picks trip dates when the traveler gives only the month, and explains the choice.
 * Criteria we can actually back with data: weekdays and national holidays (law), historical rain
 * chance per day (Open-Meteo, climate.json) and the known peak weeks. Prices are NOT a criterion
 * yet: they need the booking partners.
 */
import type { ClimateMonth } from "../data/schemas";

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
function peakName(date: string, holidays: Map<string, Holiday>): string | null {
  const md = date.slice(5);
  if (md >= "12-24" || md <= "01-01") return "Natal e Réveillon";
  for (let d = -3; d <= 1; d++) if (holidays.get(addDays(date, d))?.name === "Carnaval") return "Carnaval";
  for (let d = -2; d <= 1; d++) if (holidays.get(addDays(date, d))?.name === "Sexta-feira Santa") return "Semana Santa";
  if (md >= "07-10" && md <= "07-31") return "férias escolares de julho";
  return null;
}

export type DateChoice = { start: string; reasons: string[] };

const WEEKDAY_PT = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
/** "num sábado", "numa quinta". */
const onDay = (date: string) => {
  const w = weekdayOf(date);
  return `${w === 0 || w === 6 ? "num" : "numa"} ${WEEKDAY_PT[w]}`;
};
const pct = (v: number) => `${Math.round(v * 100)}%`;

/**
 * Best start date in the month for `days` days, from tomorrow on (this year, or next year when the
 * month has passed). Lower cost wins: workdays used (1 each), peak days (2.5 each: by default we stay out of
 * Christmas–New Year, Carnival, Holy Week and the July holidays), mean rain chance (×6).
 */
export function pickDates(month: number, days: number, climate: ClimateMonth[], today: string): DateChoice {
  const [ty, tm] = today.split("-").map(Number) as [number, number];
  const daysInMonth = (y: number) => new Date(Date.UTC(y, month, 0)).getUTCDate();
  const yearFor = (y: number) => {
    const starts = Array.from({ length: daysInMonth(y) }, (_, i) => iso(y, month, i + 1)).filter((d) => d > today);
    return starts.length ? starts : null;
  };
  const starts = (month >= tm ? yearFor(ty) : null) ?? yearFor(ty + 1)!;
  const year = Number(starts[0]!.slice(0, 4));
  const holidays = new Map([...nationalHolidays(year), ...nationalHolidays(year + 1)].map((h) => [h.date, h]));

  const rainOf = (date: string): number | null => {
    const m = Number(date.slice(5, 7));
    const rows = climate.filter((c) => c.month === m);
    if (!rows.length) return null;
    const day = Number(date.slice(8, 10)) - 1;
    return rows.reduce((sum, c) => sum + (c.rain_chance_by_day[day] ?? 0), 0) / rows.length;
  };

  const evaluate = (start: string) => {
    const dates = Array.from({ length: days }, (_, i) => addDays(start, i));
    const workdays = dates.filter((d) => weekdayOf(d) % 6 !== 0 && !holidays.has(d)).length;
    const peaks = dates.map((d) => peakName(d, holidays)).filter((p): p is string => p !== null);
    const rains = dates.map(rainOf).filter((r): r is number => r !== null);
    const rain = rains.length ? rains.reduce((a, b) => a + b, 0) / rains.length : 0;
    return { start, dates, workdays, peaks, rain, cost: workdays + peaks.length * 2.5 + rain * 6 };
  };

  const options = starts.map(evaluate);
  const best = [...options].sort((a, b) => a.cost - b.cost || (a.start < b.start ? -1 : 1))[0]!;
  const last = best.dates[best.dates.length - 1]!;

  const reasons: string[] = [];
  // The price and crowd warning comes first: it is what changes the decision.
  if (best.peaks.length) reasons.push(`Cai em ${[...new Set(best.peaks)].join(" e ")}: espere preço e lotação mais altos`);
  reasons.push(`Começa ${onDay(best.start)} e termina ${onDay(last)}`);
  const inTrip = best.dates.flatMap((d) => (holidays.has(d) ? [holidays.get(d)!] : []));
  const names = [...new Set(inTrip.map((h) => h.name))];
  if (names.length && !best.peaks.length) reasons.push(`Aproveita ${names.join(" e ")}${inTrip.some((h) => h.optional) ? " (ponto facultativo: confira se você folga)" : ""}`);
  if (names.length && best.peaks.length) reasons.push(`Inclui ${names.join(" e ")}: poupa dias de folga, mas é feriado concorrido`);
  reasons.push(best.workdays === 0 ? "Não gasta nenhum dia útil de folga" : `Gasta ${best.workdays} ${best.workdays > 1 ? "dias úteis" : "dia útil"} de folga, o mínimo possível no mês`);
  const monthRain = options.reduce((sum, o) => sum + o.rain, 0) / options.length;
  if (best.rain > 0) {
    reasons.push(
      best.rain < monthRain - 0.02
        ? `Chance histórica de chuva de ${pct(best.rain)} por dia nessas datas, abaixo da média do mês (${pct(monthRain)})`
        : `Chance histórica de chuva de ${pct(best.rain)} por dia; no mês ela quase não varia`,
    );
  }
  const monthPeaks = new Set(options.flatMap((o) => o.peaks));
  if (monthPeaks.size && !best.peaks.length) reasons.push(`Fica fora de ${[...monthPeaks].join(" e ")}, quando preço e lotação sobem`);
  return { start: best.start, reasons };
}
