/** From the Overview to the points of the line charts (pure, tested in chart-points.test.ts). */
import type { Overview, SeriesPoint } from "@/admin/metrics";
import type { LinePoint } from "./LineChart";

const WD = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", weekday: "short" });
const short = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
/** "2026-12-21" → "dom., 21/12". */
export const dayWithWeekday = (d: string) => `${WD.format(new Date(`${d}T00:00:00Z`))} ${short(d)}`;

/** "2026-12-21T13" (UTC) → Brasília hour (UTC−3, no DST) and day. */
export function brHour(utcHour: string): { day: string; h: number } {
  const t = new Date(Date.parse(`${utcHour}:00:00Z`) - 3 * 3_600_000).toISOString();
  return { day: t.slice(0, 10), h: Number(t.slice(11, 13)) };
}
export const brHourLabel = (utcHour: string) => `${brHour(utcHour).h}h`;

/** The series of the main chart, in slot order (series 0 also gets the previous period). */
export const TRIP_SERIES = [
  { name: "Roteiros", color: "var(--serie-1)" },
  { name: "Pessoas", color: "var(--serie-2)" },
  { name: "Pessoas com PDF ou compart.", color: "var(--serie-3)" },
];

/**
 * One point per hour (periods up to 2 days) or per day. The last real point of a period that ends today is partial
 * (the running hour or today). Hours: the axis says "0h", "6h"... and, over 2 days, the day at midnight.
 */
export function tripPoints(o: Pick<Overview, "series" | "compare" | "hourly" | "period">): LinePoint[] {
  const running = o.period.to === o.period.today;
  const lastReal = o.series.reduce((k, p, i) => (p.roteiros !== null ? i : k), -1);
  const twoDays = o.period.days > 1;
  return o.series.map((p: SeriesPoint, i) => {
    const c = o.compare[i];
    const partial = running && i === lastReal;
    if (o.hourly) {
      const { day, h } = brHour(p.key);
      return {
        key: p.key,
        axis: twoDays && h === 0 ? short(day) : `${h}h`,
        label: `${twoDays ? `${dayWithWeekday(day)}, ` : ""}${h}h–${h + 1}h`,
        values: [p.roteiros, p.pessoas, p.keptPessoas],
        compare: c?.roteiros ?? null,
        partial,
      };
    }
    return {
      key: p.key,
      axis: partial ? "hoje" : short(p.key),
      label: dayWithWeekday(p.key),
      values: [p.roteiros, p.pessoas, p.keptPessoas],
      compare: c?.roteiros ?? null,
      partial,
    };
  });
}

/** Page loads and form starts per day (no hours: daily counters). */
export function trafficPoints(o: Pick<Overview, "traffic" | "period">): LinePoint[] {
  const last = o.traffic.length - 1;
  return o.traffic.map((d, i) => ({ key: d.day, axis: short(d.day), label: dayWithWeekday(d.day), values: [d.acessos, d.inicio], partial: o.period.to === o.period.today && i === last }));
}
