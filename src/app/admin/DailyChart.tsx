import type { DayPoint, HourPoint, Insight } from "@/admin/metrics";
import { type Bar, Bars } from "./Bars";
import { Icon } from "./icons";
import { dayLabel } from "./labels";

/** At least two weeks on screen; empty days before the first itinerary are cut so the bars stay readable. */
const MIN_DAYS = 14;

export function visibleDays(perDay: DayPoint[]): DayPoint[] {
  const first = perDay.findIndex((d) => d.roteiro > 0 || d.inicio > 0 || d.acessos > 0);
  const from = first < 0 ? perDay.length - MIN_DAYS : Math.min(first, perDay.length - MIN_DAYS);
  return perDay.slice(Math.max(0, from));
}

/** "2026-12-21T13" (UTC) → "10h" in Brasília (UTC−3, no DST). */
export const brHourLabel = (utcHour: string) => `${(Number(utcHour.slice(11, 13)) + 21) % 24}h`;

const n = (v: number, one: string, many: string) => `${v} ${v === 1 ? one : many}`;

export function dayBars(perDay: DayPoint[]): Bar[] {
  const days = visibleDays(perDay);
  const last = days.length - 1;
  return days.map((d, i) => ({
    key: d.day,
    axis: i === last ? "hoje" : dayLabel(d.day),
    roteiro: d.roteiro,
    kept: d.kept,
    partial: i === last,
    readout: `${dayLabel(d.day)}${i === last ? " (hoje, até agora)" : ""}: ${n(d.acessos, "acesso", "acessos")} · ${n(d.roteiro, "roteiro", "roteiros")} · ${d.kept} PDF ou compart. · ${n(d.inicio, "início", "inícios")}`,
  }));
}

export function hourBars(perHour: HourPoint[]): Bar[] {
  const last = perHour.length - 1;
  return perHour.map((h, i) => ({
    key: h.hour,
    axis: i === last ? "agora" : brHourLabel(h.hour),
    roteiro: h.roteiro,
    kept: h.kept,
    partial: i === last,
    readout: `${brHourLabel(h.hour)}${i === last ? " (hora atual)" : ""}: ${n(h.roteiro, "roteiro", "roteiros")} · ${h.kept} PDF ou compart.`,
  }));
}

function Legend() {
  return (
    <ul className="adm-legend" aria-hidden>
      <li>
        <span className="adm-swatch" data-k="rot" /> Roteiros criados
      </li>
      <li>
        <span className="adm-swatch" data-k="kept" /> Viraram PDF ou compartilhamento
      </li>
      <li>
        <span className="adm-swatch" data-k="hoje" /> Em andamento
      </li>
    </ul>
  );
}

/**
 * Itineraries created per hour (last 24 h, where a post shows the same day) and per Brasília day, each trip once,
 * with the computed notes and the full table.
 */
export function DailyChart({ perDay, perHour, insights }: { perDay: DayPoint[]; perHour: HourPoint[]; insights: Insight[] }) {
  const days = visibleDays(perDay);
  return (
    <>
      <Legend />
      <h3 className="adm-h3">Últimas 24 horas</h3>
      <Bars bars={hourBars(perHour)} label="Roteiros criados por hora nas últimas 24 horas. Toque numa barra para ver os números." />
      <h3 className="adm-h3">Por dia</h3>
      <Bars bars={dayBars(perDay)} label="Roteiros criados por dia de Brasília. Toque numa barra para ver os números." />
      {insights.length > 0 && (
        <ul className="adm-insights">
          {insights.map((x) => (
            <li key={x.text}>
              <Icon name={x.icon} size={15} /> {x.text}
            </li>
          ))}
        </ul>
      )}
      <details className="adm-more">
        <summary>Ver em tabela</summary>
        <table className="adm-table">
          <thead>
            <tr>
              <th>Dia</th>
              <th>Acessos</th>
              <th>Inícios</th>
              <th>Roteiros</th>
              <th>PDF/compart.</th>
            </tr>
          </thead>
          <tbody>
            {[...days].reverse().map((d, i) => (
              <tr key={d.day}>
                <td>
                  {dayLabel(d.day)}
                  {i === 0 ? " (hoje)" : ""}
                </td>
                <td>{d.acessos}</td>
                <td>{d.inicio}</td>
                <td>{d.roteiro}</td>
                <td>{d.kept}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
      <p className="adm-meta">Cada roteiro conta uma vez, na hora e no dia de Brasília em que foi criado. Acesso = página carregada (entrada no site), sem contar a navegação dentro do app.</p>
    </>
  );
}
