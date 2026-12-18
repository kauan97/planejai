import { GOALS, overview, rate, SMALL_N, topPlaces, type Delta } from "@/admin/metrics";
import { requireAdmin } from "@/admin/session";
import { AdminHeader } from "../AdminHeader";
import { H2, Icon, type IconName } from "../icons";
import { dayLabel, destName, num, pct, placeLabel } from "../labels";

export const dynamic = "force-dynamic";

const KPI_ICON: Record<string, IconName> = { Inícios: "play", Roteiros: "route", "PDF ou compartilhado": "file", Salvaram: "bookmark", "Cliques de reserva": "ticket", "Curtidas em guias": "heart" };

function DeltaLine({ d }: { d: Delta }) {
  if (d.small) return <span className="adm-delta">antes: {num(d.before)} · n pequeno</span>;
  if (d.pct === null) return <span className="adm-delta">antes: 0</span>;
  const up = d.pct >= 0;
  return (
    <span className="adm-delta" data-dir={up ? "up" : "down"}>
      <span aria-hidden>{up ? "▲" : "▼"}</span> <span className="adm-sr">{up ? "subiu" : "caiu"}</span> {Math.abs(d.pct)}% vs. 7 dias antes
    </span>
  );
}

function Goal({ label, value, goal, n, help }: { label: string; value: number | null; goal: number; n: number; help: string }) {
  const small = n < SMALL_N;
  const ok = value !== null && value >= goal;
  return (
    <div className="adm-goal" data-tone={small || value === null ? "cinza" : ok ? "verde" : "vermelho"}>
      <span className="adm-goal-label">{label}</span>
      <strong>{pct(value)}</strong>
      <span className="adm-goal-verdict"><Icon name={small || value === null ? "hourglass" : ok ? "check" : "x"} size={14} /> {small || value === null ? `Amostra pequena (${n})` : ok ? "Meta atingida" : "Abaixo da meta"}</span>
      <span className="adm-meta">meta {pct(goal)}</span>
      <span className="adm-meta">{help}</span>
    </div>
  );
}

const VITAL_UNIT: Record<string, (v: number) => string> = {
  LCP: (v) => `${(v / 1000).toFixed(1).replace(".", ",")} s`,
  INP: (v) => `${Math.round(v)} ms`,
  CLS: (v) => v.toFixed(2).replace(".", ","),
};
const TONE_WORD: Record<string, string> = { verde: "bom", amarelo: "atenção", vermelho: "ruim", cinza: "sem dados" };
const VITAL_GOOD: Record<string, string> = { LCP: "bom ≤ 2,5 s", INP: "bom ≤ 200 ms", CLS: "bom ≤ 0,1" };

export default async function Metricas() {
  const env = await requireAdmin();
  const now = new Date();
  if (!env.DB) {
    return (
      <>
        <AdminHeader current="metricas" />
        <main className="adm-main">
          <p className="adm-msg" data-k="erro">Banco D1 indisponível.</p>
        </main>
      </>
    );
  }
  const [o, places] = await Promise.all([overview(env.DB, now), topPlaces(env.DB, now)]);
  const f = o.funnel28;
  const kpi = (label: string) => o.kpis.find((k) => k.label === label)!;
  const rot = kpi("Roteiros");
  const kept7 = kpi("PDF ou compartilhado");
  const max = Math.max(1, ...o.perDay.map((d) => d.roteiro));
  const totalRot = o.perDay.reduce((a, d) => a + d.roteiro, 0);
  const totalPdf = o.perDay.reduce((a, d) => a + d.pdf, 0);
  const stale = o.lastEventDay && Date.parse(`${o.lastEventDay}T00:00:00Z`) < now.getTime() - 2 * 86_400_000;
  const byDest = new Map<string, typeof places>();
  for (const p of places) byDest.set(p.destino, [...(byDest.get(p.destino) ?? []), p]);

  return (
    <>
      <AdminHeader current="metricas" />
      <main className="adm-main">
        <h1 className="adm-h1">
          <Icon name="chart" size={24} /> Métricas
        </h1>
        {stale && (
          <p className="adm-msg" data-k="erro" role="alert">
            Nenhum evento desde {dayLabel(o.lastEventDay!)}. Confira se o site está no ar e o beacon do funil.
          </p>
        )}

        <p className="adm-verdict">
          <strong>{num(rot.d.now)}</strong> roteiros em 7 dias
          {rot.d.pct !== null && !rot.d.small ? <> ({rot.d.pct >= 0 ? "subiu" : "caiu"} {Math.abs(rot.d.pct)}%)</> : rot.d.small ? <> (amostra pequena)</> : null} · <strong>{num(kept7.d.now)}</strong> baixaram ou compartilharam
        </p>
        <section className="adm-card">
          <H2 icon="calendar">Últimos 7 dias completos</H2>
          <div className="adm-kpis">
            {o.kpis.map((k) => (
              <div className="adm-kpi" key={k.label}>
                <span className="adm-goal-label">
                  <Icon name={KPI_ICON[k.label] ?? "chart"} size={16} /> {k.label}
                </span>
                <strong>{num(k.d.now)}</strong>
                <DeltaLine d={k.d} />
                
              </div>
            ))}
          </div>
        </section>

        <section className="adm-card">
          <H2 icon="target">Metas da fase 1 · 28 dias, por evento</H2>
          <div className="adm-goals">
            <Goal label="Chegam ao roteiro" value={rate(f.roteiro, f.inicio)} goal={GOALS.reach} n={f.inicio} help={`${num(f.roteiro)} roteiros de ${num(f.inicio)} inícios`} />
            <Goal label="Baixam ou compartilham" value={rate(f.acao, f.roteiro)} goal={GOALS.keep} n={f.roteiro} help={`${num(f.acao)} de ${num(f.roteiro)} roteiros`} />
            <div className="adm-goal" data-tone={o.rating.n < SMALL_N || o.rating.avg === null ? "cinza" : o.rating.avg >= 4.5 ? "verde" : "vermelho"}>
              <span className="adm-goal-label">
                <Icon name="star" size={16} /> Nota média
              </span>
              <strong>{o.rating.avg === null ? "–" : o.rating.avg.toFixed(1).replace(".", ",")}</strong>
              <span className="adm-goal-verdict">
                <Icon name={o.rating.n < SMALL_N || o.rating.avg === null ? "hourglass" : o.rating.avg >= 4.5 ? "check" : "x"} size={14} />{" "}
                {o.rating.n < SMALL_N || o.rating.avg === null ? `Amostra pequena (${o.rating.n})` : o.rating.avg >= 4.5 ? "Meta atingida" : "Abaixo da meta"}
              </span>
              <span className="adm-meta">meta 4,5 · {o.rating.n} avaliações</span>
              <a className="adm-meta" href="/admin/interacoes#avaliacoes">
                Ver avaliações
              </a>
            </div>
          </div>
        </section>

        <section className="adm-card">
          <H2 icon="chart">Roteiros por dia · 28 dias até ontem</H2>
          <p className="adm-meta">
            {num(totalRot)} roteiros e {num(totalPdf)} PDFs. Os números de cada dia estão na tabela.
          </p>
          <div className="adm-chart" role="img" aria-label={`Roteiros por dia nos últimos 28 dias, máximo de ${max} em um dia`}>
            {o.perDay.map((d) => (
              <span key={d.day} className="adm-col" tabIndex={0} title={`${dayLabel(d.day)}: ${d.roteiro} roteiros, ${d.pdf} PDFs`}>
                <span style={{ height: `${(d.roteiro / max) * 100}%` }} data-zero={d.roteiro === 0 || undefined} />
              </span>
            ))}
          </div>
          <div className="adm-chart-axis" aria-hidden>
            <span>{dayLabel(o.perDay[0]?.day ?? "")}</span>
            <span>máx. {max}</span>
            <span>{dayLabel(o.perDay.at(-1)?.day ?? "")}</span>
          </div>
          <details className="adm-more">
            <summary>Ver em tabela</summary>
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Dia</th>
                  <th>Roteiros</th>
                  <th>PDFs</th>
                </tr>
              </thead>
              <tbody>
                {[...o.perDay].reverse().map((d) => (
                  <tr key={d.day}>
                    <td>{dayLabel(d.day)}</td>
                    <td>{d.roteiro}</td>
                    <td>{d.pdf}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </section>

        <section className="adm-card">
          <H2 icon="share">Por canal · 28 dias</H2>
          <p className="adm-meta">Entre parênteses: quanto dos inícios chega ao roteiro e quanto dos roteiros vira PDF ou compartilhamento. Em vermelho, canal abaixo de 15% com amostra.</p>
          {!o.byVia.length ? (
            <p className="adm-empty">Sem eventos ainda.</p>
          ) : (
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Canal</th>
                  <th>Inícios</th>
                  <th>Roteiros</th>
                  <th>PDF+comp.</th>
                </tr>
              </thead>
              <tbody>
                {o.byVia.map((v) => {
                  const keep = rate(v.acao, v.roteiro);
                  const low = v.roteiro >= SMALL_N && keep !== null && keep < GOALS.keep;
                  return (
                    <tr key={v.via}>
                      <td>{v.via}</td>
                      <td>{num(v.inicio)}</td>
                      <td>
                        {num(v.roteiro)} <span className="adm-meta">({pct(rate(v.roteiro, v.inicio))})</span>
                      </td>
                      <td data-low={low || undefined}>
                        {num(v.acao)} <span className="adm-meta">({pct(keep)})</span>
                        {low && <span className="adm-sr"> abaixo da meta</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>

        <section className="adm-card">
          <H2 icon="pin">Por destino · 28 dias</H2>
          {!o.byDestino.length ? (
            <p className="adm-empty">Sem roteiros ainda.</p>
          ) : (
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Destino</th>
                  <th>Roteiros</th>
                  <th>PDF+comp.</th>
                </tr>
              </thead>
              <tbody>
                {o.byDestino.map((d) => (
                  <tr key={d.destino}>
                    <td>
                      <a href={`/admin/roteiros?destino=${d.destino}`}>{destName(d.destino)}</a>
                    </td>
                    <td>{num(d.roteiro)}</td>
                    <td>
                      {num(d.acao)} <span className="adm-meta">({pct(rate(d.acao, d.roteiro))})</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="adm-card" id="lugares">
          <H2 icon="star">Lugares que mais aparecem · 28 dias</H2>
          {!byDest.size ? (
            <p className="adm-empty">O ranking começa com os próximos roteiros (registro a partir de 18/12/2026).</p>
          ) : (
            [...byDest].map(([destino, rows]) => (
              <div key={destino} className="adm-places">
                <h3>
                  <Icon name="pin" size={15} /> {destName(destino)}
                </h3>
                <ol>
                  {rows.map((p) => (
                    <li key={p.place_id}>
                      <span>{placeLabel(p.place_id)}</span>
                      <span className="adm-meta">
                        {p.roteiro} roteiro{p.roteiro === 1 ? "" : "s"} · {p.pdf} PDF{p.pdf === 1 ? "" : "s"}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            ))
          )}
        </section>

        <section className="adm-card">
          <H2 icon="gauge">Core Web Vitals em campo · p75, 28 dias</H2>
          <ul className="adm-vitals">
            {o.vitals.map((v) => (
              <li key={v.metric} data-tone={v.tone}>
                <span aria-hidden>●</span> <strong>{v.metric}</strong> {v.p75 === null ? "–" : (VITAL_UNIT[v.metric] ?? String)(v.p75)} <span className="adm-meta">{TONE_WORD[v.tone]} · {VITAL_GOOD[v.metric]}</span>
              </li>
            ))}
          </ul>
        </section>

        <p className="adm-meta adm-pad">
          Métricas contam eventos (um roteiro baixado duas vezes conta duas); Roteiros criados conta cada roteiro uma vez. Dias em UTC, até ontem.
          &ldquo;Salvaram&rdquo; conta o clique em salvar (não diz se a pessoa voltou). Funil diário (sem dado pessoal) desde o lançamento. Roteiros individuais desde {o.sinceTrips ? dayLabel(o.sinceTrips.slice(0, 10)) : "o próximo roteiro"}, guardados por 90 dias.
        </p>
      </main>
    </>
  );
}
