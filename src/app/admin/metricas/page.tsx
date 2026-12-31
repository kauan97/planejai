import { bookingClicks, GOALS, GUIDE_MIN_VISITS, guideStats, needsTrigger, overview, rate, SMALL_N, stepFunnel, ticketClicks, topPlaces, type BookingSegment, type Delta, type Dist, type Kpi, type StepRow, type TicketRow } from "@/admin/metrics";
import { isHourly, isLive, parsePeriod, periodLabel, periodParams, previousLabel } from "@/admin/period";
import { requireAdmin } from "@/admin/session";
import { siteErrors } from "@/admin/site-errors";
import { DESTINATION_IDS } from "@/data/destinations";
import { TICKET_SIGHTS } from "@/prototype/ticket-list";
import { TICKET_SOURCES, type TicketSource } from "@/prototype/tickets";
import { AdminHeader } from "../AdminHeader";
import { AutoRefresh } from "../AutoRefresh";
import { brHour, dayWithWeekday, TRIP_SERIES, trafficPoints, tripPoints } from "../chart-points";
import { Heatmap } from "../Heatmap";
import { H2, Icon, type IconName } from "../icons";
import { BOOKING_KIND_LABEL, BUDGET_LABEL, dayLabel, destName, num, pct, placeLabel, programLabel, secsLabel, STEP_LABEL } from "../labels";
import { LineChart } from "../LineChart";
import { filterHref, PeriodFilter } from "../PeriodFilter";
import { SiteErrorsCard } from "./SiteErrorsCard";

export const dynamic = "force-dynamic";

const KPI_ICON: Record<string, IconName> = {
  acessos: "external",
  inicio: "play",
  roteiros: "route",
  pessoas: "users",
  porPessoa: "users",
  keptPessoas: "file",
  bookedPessoas: "ticket",
  personalizedPessoas: "sparkles",
  salvar: "bookmark",
  curtidas: "heart",
};

const dec = (v: number) => v.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** `neutral`: a change that is neither good nor bad (roteiros por pessoa), so no green or red. */
function DeltaLine({ d, against, neutral }: { d: Delta; against: string; neutral?: boolean }) {
  if (d.small) return <span className="adm-delta">antes: {num(d.before)} (amostra pequena)</span>;
  if (d.pct === null) return <span className="adm-delta">antes: 0</span>;
  const up = d.pct >= 0;
  return (
    <span className="adm-delta" data-dir={neutral ? undefined : up ? "up" : "down"}>
      <span aria-hidden>{up ? "▲" : "▼"}</span> <span className="adm-sr">{up ? "subiu" : "caiu"}</span> {Math.abs(d.pct)}% vs. {against}
    </span>
  );
}

function KpiTile({ k, against }: { k: Kpi; against: string }) {
  return (
    <div className="adm-kpi" data-main={k.key === "roteiros" || k.key === "pessoas" || undefined}>
      <span className="adm-goal-label">
        <Icon name={KPI_ICON[k.key] ?? "chart"} size={16} /> {k.label}
      </span>
      <strong>{k.decimal ? dec(k.d.now) : num(k.d.now)}</strong>
      <DeltaLine d={k.d} against={against} neutral={k.key === "porPessoa"} />
      {k.note && <span className="adm-meta">{k.note}</span>}
    </div>
  );
}

function Goal({ label, value, goal, n, help }: { label: string; value: number | null; goal: number; n: number; help: string }) {
  const small = n < SMALL_N;
  const ok = value !== null && value >= goal;
  return (
    <div className="adm-goal" data-tone={small || value === null ? "cinza" : ok ? "verde" : "vermelho"}>
      <span className="adm-goal-label">{label}</span>
      <strong>{pct(value)}</strong>
      <span className="adm-goal-verdict">
        <Icon name={small || value === null ? "hourglass" : ok ? "check" : "x"} size={14} /> {small || value === null ? `Amostra pequena (${n})` : ok ? "Meta atingida" : "Abaixo da meta"}
      </span>
      <span className="adm-meta">meta {pct(goal)}</span>
      <span className="adm-meta">{help}</span>
    </div>
  );
}

const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replace(/-/g, " ");
const DIST_LABEL: Record<string, (k: string) => string> = {
  orcamento: (k) => BUDGET_LABEL[k] ?? k,
  origem: (k) => (k === "ex" ? "Exterior" : k.toUpperCase()),
  mes: (k) => cap(MONTHS[Number(k) - 1] ?? k),
  ocasiao: cap,
};

/**
 * Funnel per person (23/12/2026): of the people who opened the form in the period, how many reached each step and
 * after how long (median since the form). PDF and share are parallel ways out of the itinerary, rated on who saw it.
 * The biggest loss and the slowest jump are marked on their own row, with the number (ux-critic).
 */
function StepFunnel({ rows, label, filtered }: { rows: StepRow[]; label: string; filtered: boolean }) {
  const starters = rows[0]?.pessoas ?? 0;
  const at = (step: string) => rows.find((r) => r.step === step);
  const seen = at("roteiro")?.pessoas ?? 0;
  // The cards of the form are optional touches (someone may change nothing), so they stay out of the losses.
  const cards = rows.filter((r) => r.step.startsWith("f-"));
  const chain = rows.filter((r) => !r.step.startsWith("f-") && r.step !== "pdf" && r.step !== "compartilhar");
  const outs = rows.filter((r) => r.step === "pdf" || r.step === "compartilhar");
  // Losses and time jumps along the chain; the PDF counts against the itinerary (it is the goal of phase 1).
  const pairs = [...chain.slice(1).map((r, i) => [chain[i]!, r] as const), ...(at("pdf") && at("roteiro") ? [[at("roteiro")!, at("pdf")!] as const] : [])];
  let drop: { step: string; n: number } | null = null;
  let slow: { step: string; secs: number } | null = null;
  for (const [prev, r] of pairs) {
    const loss = prev.pessoas - r.pessoas;
    if (loss > 0 && loss > (drop?.n ?? 0)) drop = { step: r.step, n: loss };
    const gap = r.medianSecs !== null && prev.medianSecs !== null ? r.medianSecs - prev.medianSecs : 0;
    if (gap > 0 && gap > (slow?.secs ?? 0)) slow = { step: r.step, secs: gap };
  }
  const row = (r: StepRow, base: number, of?: string) => (
    <li key={r.step} data-mark={r.step === drop?.step ? "drop" : undefined}>
      <span className="adm-funnel-k">
        {STEP_LABEL[r.step] ?? r.step}
        {r.step === drop?.step && <span className="adm-pill">maior perda: −{num(drop.n)}</span>}
        {r.step === slow?.step && <span className="adm-pill" data-tone="azul">mais lenta: +{secsLabel(slow.secs)}</span>}
      </span>
      <span className="adm-dist-bar" aria-hidden>
        <span style={{ width: `${(r.rate ?? 0) * 100}%` }} />
      </span>
      <span className="adm-dist-n">
        {num(r.pessoas)} <span className="adm-meta">{pct(rate(r.pessoas, base))}</span>
        {of && <span className="adm-sr"> {of}</span>}
      </span>
      <span className="adm-funnel-t">{r.step === "form" ? "" : secsLabel(r.medianSecs)}</span>
    </li>
  );
  return (
    <section className="adm-card" id="etapas">
      <H2 icon="route">
        Onde as pessoas param<span className="adm-h2-note">{label} · por pessoa</span>
      </H2>
      {!starters ? (
        <p className="adm-empty">Sem dados ainda: a contagem por pessoa de cada etapa começou em 23/12/2026.</p>
      ) : (
        <>
          <p className="adm-meta">
            Das {num(starters)} pessoas que abriram o formulário (quem chega por link compartilhado fica de fora
            {filtered ? "; vale para todos os destinos" : ""}).{starters < SMALL_N ? " Amostra pequena." : ""}
          </p>
          <div className="adm-funnel-head" aria-hidden>
            <span>pessoas</span>
            <span>tempo¹</span>
          </div>
          <ol className="adm-funnel">{chain.map((r) => row(r, starters))}</ol>
          {cards.some((r) => r.pessoas > 0) && (
            <>
              <h3 className="adm-h3">
                No formulário, quem mexeu em… <span className="adm-meta">% de quem abriu ({num(starters)}) · desde 27/12/2026</span>
              </h3>
              <ul className="adm-funnel">{cards.map((r) => row(r, starters, "de quem abriu o formulário"))}</ul>
            </>
          )}
          <h3 className="adm-h3">
            No roteiro, quem… <span className="adm-meta">% de quem viu o roteiro ({num(seen)}) · PDF: até 26/12/2026 incluía o toque dentro do Instagram, que não baixa</span>
          </h3>
          <ul className="adm-funnel">{outs.map((r) => row(r, seen, "de quem viu o roteiro"))}</ul>
          <p className="adm-meta">¹ Mediana do tempo desde o formulário; o selo &ldquo;mais lenta&rdquo; mostra o maior salto entre duas etapas seguidas.</p>
        </>
      )}
    </section>
  );
}

const TICKET_SOURCE_LABEL: Record<TicketSource, string> = { roteiro: "roteiro", guia: "guias", home: "home", ig: "/ig", story: "stories", reel: "reels" };

/** Taps on ticket links by sight and origin (28/12/2026): what each story, reel and guide brought. */
function TicketCard({ rows, label }: { rows: TicketRow[]; label: string }) {
  const max = Math.max(1, ...rows.map((r) => r.cliques));
  return (
    <section className="adm-card" id="ingressos">
      <H2 icon="ticket">
        Cliques em ingressos<span className="adm-h2-note">{label} · {num(rows.reduce((t, r) => t + r.cliques, 0))} cliques</span>
      </H2>
      {!rows.length ? (
        <p className="adm-empty">Nenhum clique em ingresso no período.</p>
      ) : (
        <>
          <p className="adm-meta">Cliques no nosso link de cada atração e de onde vieram. Venda e comissão aparecem só no painel do parceiro.</p>
          <div className="adm-dist">
            <ul>
              {rows.map((r) => (
                <li key={r.place}>
                  <span className="adm-dist-k">
                    {TICKET_SIGHTS.find((x) => x.id === r.place)?.name ?? placeLabel(r.place)}
                    <span className="adm-meta" style={{ display: "block" }}>
                      {TICKET_SOURCES.filter((x) => r.bySource[x]).map((x) => `${TICKET_SOURCE_LABEL[x]} ${num(r.bySource[x]!)}`).join(" · ")}
                    </span>
                  </span>
                  <span className="adm-dist-bar" aria-hidden>
                    <span style={{ width: `${(r.cliques / max) * 100}%` }} />
                  </span>
                  <span className="adm-dist-n">{num(r.cliques)}</span>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </section>
  );
}

/** Booking clicks by segment and company (23/12/2026): one scale for every bar; ★ = through our partner link. */
function BookingCard({ segments, label }: { segments: BookingSegment[]; label: string }) {
  const total = segments.reduce((t, s) => t + s.cliques, 0);
  const max = Math.max(1, ...segments.flatMap((s) => s.programs.map((p) => p.cliques)));
  return (
    <section className="adm-card" id="reservas">
      <H2 icon="ticket">
        Cliques de reserva<span className="adm-h2-note">{label} · {num(total)} cliques</span>
      </H2>
      {!total ? (
        <p className="adm-empty">Nenhum clique de reserva no período.</p>
      ) : (
        <>
          <p className="adm-meta">Em cada empresa: cliques e, com ★, quantos foram pelo nosso link de parceiro (o que pode render comissão). Conta cada clique, não pessoas; a mesma escala em todas as barras.</p>
          <div className="adm-dists adm-book">
            {segments.map((seg) => (
              <div className="adm-dist" key={seg.kind}>
                <h3 className="adm-h3 adm-book-seg">
                  <span>{BOOKING_KIND_LABEL[seg.kind] ?? seg.kind}</span>
                  <span>
                    {num(seg.cliques)} <span className="adm-meta">{pct(rate(seg.cliques, total))}</span>
                  </span>
                </h3>
                <ul>
                  {seg.programs.map((p) => (
                    <li key={p.program}>
                      <span className="adm-dist-k">{programLabel(p.program)}</span>
                      <span className="adm-dist-bar" aria-hidden>
                        <span style={{ width: `${(p.cliques / max) * 100}%` }} />
                      </span>
                      <span className="adm-dist-n">{num(p.cliques)}</span>
                      <span className="adm-book-star">
                        {p.parceiro ? `★ ${num(p.parceiro)}` : "—"}
                        <span className="adm-sr">{p.parceiro ? " pelo link de parceiro" : " sem link de parceiro"}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

/** Horizontal bars, each labeled with its number and share: no hover needed, the label is on the mark. */
function DistBars({ title, rows, kind, total }: { title: string; rows: Dist; kind: string; total: number }) {
  const known = rows.filter((r) => r.k !== "-");
  const max = Math.max(1, ...known.map((r) => r.n));
  const label = DIST_LABEL[kind] ?? ((k: string) => k);
  return (
    <div className="adm-dist">
      <h3 className="adm-h3">{title}</h3>
      {!known.length ? (
        <p className="adm-empty">Sem dados.</p>
      ) : (
        <ul>
          {known.map((r) => (
            <li key={r.k}>
              <span className="adm-dist-k">{label(r.k)}</span>
              <span className="adm-dist-bar" aria-hidden>
                <span style={{ width: `${(r.n / max) * 100}%` }} />
              </span>
              <span className="adm-dist-n">
                {num(r.n)} <span className="adm-meta">{pct(rate(r.n, total))}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const VITAL_UNIT: Record<string, (v: number) => string> = { LCP: (v) => `${(v / 1000).toFixed(1).replace(".", ",")} s`, INP: (v) => `${Math.round(v)} ms`, CLS: (v) => v.toFixed(2).replace(".", ",") };
const TONE_WORD: Record<string, string> = { verde: "bom", amarelo: "atenção", vermelho: "ruim", cinza: "sem dados" };
const VITAL_GOOD: Record<string, string> = { LCP: "bom ≤ 2,5 s", INP: "bom ≤ 200 ms", CLS: "bom ≤ 0,1" };

type Query = { periodo?: string; de?: string; ate?: string; destino?: string };

export default async function Metricas({ searchParams }: { searchParams: Promise<Query> }) {
  const env = await requireAdmin();
  const q = await searchParams;
  const now = new Date();
  if (!env.DB) {
    return (
      <>
        <AdminHeader current="metricas" />
        <main className="adm-main">
          <p className="adm-msg" data-k="erro">
            Banco D1 indisponível.
          </p>
        </main>
      </>
    );
  }
  const period = parsePeriod(q, now);
  const destino = (DESTINATION_IDS as readonly string[]).includes(q.destino ?? "") ? q.destino : undefined;
  const [o, places, guides, steps, bookings, tickets, errors] = await Promise.all([
    overview(env.DB, now, period, { ...(destino ? { destino } : {}), destName }),
    topPlaces(env.DB, period, destino ? { destino } : {}),
    guideStats(env.DB, period, destino ? { destino } : {}),
    stepFunnel(env.DB, period),
    bookingClicks(env.DB, period, destino ? { destino } : {}),
    ticketClicks(env.DB, period),
    siteErrors(env.DB, period.from, period.to),
  ]);
  const params = { ...periodParams(period), destino };
  const against = previousLabel(period);
  const f = o.funnel;
  const t = o.totals;
  const stale = o.lastEventDay && Date.parse(`${o.lastEventDay}T00:00:00Z`) < now.getTime() - 2 * 86_400_000;
  const byDest = new Map<string, typeof places>();
  for (const p of places) byDest.set(p.destino, [...(byDest.get(p.destino) ?? []), p]);
  const points = tripPoints(o);
  // No previous line when that period starts before the first stored trip: a flat zero there would be a lie.
  const prevCovered = !!o.sinceTrips && brHour(o.sinceTrips).day <= o.previous.from;
  const compareName = !prevCovered ? undefined : period.preset === "hoje" ? "Ontem" : period.days === 1 ? "Dia anterior" : "Período anterior";
  const visitorDay = o.sinceVisitor ? brHour(o.sinceVisitor).day : null;
  const roteirosHref = (extra: Record<string, string | undefined>) => filterHref("/admin/roteiros", params, extra, "#lista");

  return (
    <>
      <AdminHeader current="metricas" />
      <main className="adm-main adm-main-wide">
        <h1 className="adm-h1">
          <Icon name="chart" size={24} /> Métricas
        </h1>
        <AutoRefresh live={isLive(period)} />
        {stale && (
          <p className="adm-msg" data-k="erro" role="alert">
            Nenhum evento desde {dayLabel(o.lastEventDay!)}. Confira se o site está no ar e o beacon do funil.
          </p>
        )}

        <p className="adm-verdict">
          Hoje até agora: <strong>{num(o.now.roteiros)}</strong> roteiros de <strong>{num(o.now.pessoas)}</strong> pessoas{" "}
          <span className="adm-meta">(ontem até esta hora: {num(o.now.yesterdaySameHour)} roteiros)</span> · <strong>{num(o.now.kept)}</strong> PDF ou compart. · {num(o.now.acessos)} acessos ·{" "}
          {num(o.now.inicio)} inícios
        </p>

        <PeriodFilter base="/admin/metricas" period={period} params={params} destino={destino} />

        <section className="adm-card">
          <H2 icon="route">
            Roteiros criados
            <span className="adm-h2-note">
              {isHourly(period) ? "por hora" : "por dia"} · {periodLabel(period)}
            </span>
          </H2>
          <div className="adm-kpis adm-kpis-hero">
            <KpiTile k={o.kpis.find((k) => k.key === "roteiros")!} against={against} />
            <KpiTile k={o.kpis.find((k) => k.key === "pessoas")!} against={against} />
            <KpiTile k={o.kpis.find((k) => k.key === "porPessoa")!} against={against} />
            <KpiTile k={o.kpis.find((k) => k.key === "keptPessoas")!} against={against} />
          </div>
          {t.roteiros === 0 && o.prevTotals.roteiros === 0 ? (
            <p className="adm-empty">
              <Icon name="inbox" size={20} /> Nenhum roteiro neste período.
            </p>
          ) : (
            <LineChart
              points={points}
              series={TRIP_SERIES}
              compareName={compareName}
              label={`Roteiros, pessoas e pessoas com PDF ou compartilhamento, ${isHourly(period) ? "por hora" : "por dia"}, ${periodLabel(period)}.`}
            />
          )}
          {o.insights.length > 0 && (
            <ul className="adm-insights">
              {o.insights.map((x) => (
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
                  <th>{isHourly(period) ? "Hora" : "Dia"}</th>
                  <th>Roteiros</th>
                  <th>Pessoas</th>
                  <th>PDF/comp.</th>
                  {compareName && <th>{compareName}</th>}
                </tr>
              </thead>
              <tbody>
                {points
                  .map((p, i) => ({ p, s: o.series[i]! }))
                  .filter(({ s }) => s.roteiros !== null)
                  .reverse()
                  .map(({ p, s }) => (
                    <tr key={p.key}>
                      <td>
                        {p.label}
                        {p.partial ? " (parcial)" : ""}
                      </td>
                      <td>{s.roteiros}</td>
                      <td>{s.pessoas}</td>
                      <td>
                        {s.kept} <span className="adm-meta">({s.keptPessoas} pess.)</span>
                      </td>
                      {compareName && <td>{p.compare ?? "–"}</td>}
                    </tr>
                  ))}
              </tbody>
            </table>
          </details>
          <p className="adm-meta">
            Cada roteiro conta uma vez, na hora e no dia de Brasília em que foi criado; cada pessoa conta uma vez no período (o mesmo aparelho e navegador, por até 30 dias).
            {t.semCodigo > 0 && <> {num(t.semCodigo)} {t.semCodigo === 1 ? "roteiro sem código de visitante não entra" : "roteiros sem código de visitante não entram"} nas pessoas nem nas taxas por pessoa{visitorDay ? ` (o código começou em ${dayLabel(visitorDay)})` : ""}.</>}
          </p>
        </section>

        <section className="adm-card">
          <H2 icon="calendar">
            Resumo do período
            <span className="adm-h2-note">vs. {against}</span>
          </H2>
          <div className="adm-kpis">
            {o.kpis
              .filter((k) => !["roteiros", "pessoas", "porPessoa", "keptPessoas"].includes(k.key))
              .map((k) => (
                <KpiTile key={k.key} k={k} against={against} />
              ))}
          </div>
          {t.voltaram > 0 && (
            <p className="adm-meta">
              {num(t.voltaram)} de {num(t.pessoas)} pessoas montaram roteiros em mais de um dia do período.
            </p>
          )}
        </section>

        <section className="adm-card">
          <H2 icon="target">
            Metas da fase 1<span className="adm-h2-note">{periodLabel(period)}</span>
          </H2>
          <div className="adm-goals">
            <Goal
              label={f.starters ? "Chegam ao roteiro (por pessoa)" : "Chegam ao roteiro (por formulário)"}
              value={f.starters ? rate(f.reached, f.starters) : rate(f.form, f.inicio)}
              goal={GOALS.reach}
              n={f.starters || f.inicio}
              help={
                f.starters
                  ? `${num(f.reached)} de ${num(f.starters)} pessoas que abriram o formulário montaram um roteiro; por formulário: ${pct(rate(f.form, f.inicio))} (${num(f.form)} de ${num(f.inicio)}). Por pessoa desde 23/12/2026`
                  : `${num(f.form)} de ${num(f.inicio)} formulários abertos chegaram ao roteiro (por pessoa a partir de 23/12/2026)`
              }
            />
            <Goal
              label="Baixam ou compartilham (por pessoa)"
              value={rate(f.keptPessoas, f.pessoas)}
              goal={GOALS.keep}
              n={f.pessoas}
              help={`${num(f.keptPessoas)} de ${num(f.pessoas)} pessoas; por roteiro: ${pct(rate(f.kept, f.roteiros))} (${num(f.kept)} de ${num(f.roteiros)})`}
            />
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

        <StepFunnel rows={steps} label={periodLabel(period)} filtered={!!destino} />

        <BookingCard segments={bookings} label={periodLabel(period)} />

        <TicketCard rows={tickets} label={periodLabel(period)} />

        {period.days >= 3 && (
          <section className="adm-card">
            <H2 icon="clock">
              Quando as pessoas montam
              <span className="adm-h2-note">dia da semana × hora de Brasília</span>
            </H2>
            {t.roteiros < 20 ? (
              <p className="adm-empty">Amostra pequena ({num(t.roteiros)} roteiros): o padrão aparece a partir de uns 20. A tabela por hora está abaixo.</p>
            ) : (
              <Heatmap heat={o.heat} />
            )}
            <details className="adm-more">
              <summary>Ver por hora em tabela</summary>
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Hora</th>
                    <th>Roteiros</th>
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: 24 }, (_, h) => (
                    <tr key={h}>
                      <td>
                        {h}h–{h + 1}h
                      </td>
                      <td>{o.heat.reduce((a, row) => a + row[h]!, 0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </section>
        )}

        {o.traffic.length >= 2 && (
          <section className="adm-card">
            <H2 icon="external">
              Acessos e inícios<span className="adm-h2-note">por dia</span>
            </H2>
            <LineChart
              points={trafficPoints(o)}
              series={[
                { name: "Acessos", color: "var(--serie-1)" },
                { name: "Inícios do formulário", color: "var(--serie-2)" },
              ]}
              label={`Acessos e inícios do formulário por dia, ${periodLabel(period)}.`}
            />
            <p className="adm-meta">
              Acesso = página carregada (entrada no site), sem a navegação dentro do app{destino ? ", de todo o site (não tem destino)" : ""}. Contadores diários: não há versão por hora.
            </p>
          </section>
        )}

        <section className="adm-card">
          <H2 icon="share">
            Por canal<span className="adm-h2-note">{periodLabel(period)}</span>
          </H2>
          <p className="adm-meta">Pessoas e roteiros vêm de cada roteiro, uma vez. Em vermelho, canal abaixo de 15% de pessoas com PDF ou compartilhamento, com amostra.</p>
          {!o.byVia.length ? (
            <p className="adm-empty">Sem eventos ainda.</p>
          ) : (
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Canal</th>
                  <th>Inícios</th>
                  <th>Pessoas</th>
                  <th>Roteiros</th>
                  <th>PDF/comp.</th>
                </tr>
              </thead>
              <tbody>
                {o.byVia.map((v) => {
                  const keep = rate(v.keptPessoas, v.pessoas);
                  const low = v.pessoas >= SMALL_N && keep !== null && keep < GOALS.keep;
                  return (
                    <tr key={v.via}>
                      <td>
                        <a href={roteirosHref({ via: v.via })}>{v.via}</a>
                      </td>
                      <td>{num(v.inicio)}</td>
                      <td>{num(v.pessoas)}</td>
                      <td>{num(v.roteiros)}</td>
                      <td data-low={low || undefined}>
                        {num(v.keptPessoas)} <span className="adm-meta">({pct(keep)})</span>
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
          <H2 icon="pin">
            Por destino
            <span className="adm-h2-note">{periodLabel(period)}</span>
          </H2>
          {!o.byDestino.length ? (
            <p className="adm-empty">Sem roteiros ainda.</p>
          ) : (
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Destino</th>
                  <th>Pessoas</th>
                  <th>Roteiros</th>
                  <th>PDF/comp.</th>
                </tr>
              </thead>
              <tbody>
                {o.byDestino.map((d) => (
                  <tr key={d.destino}>
                    <td>
                      <a href={roteirosHref({ destino: d.destino })}>{destName(d.destino)}</a>
                    </td>
                    <td>{num(d.pessoas)}</td>
                    <td>{num(d.roteiros)}</td>
                    <td>
                      {num(d.keptPessoas)} <span className="adm-meta">({pct(rate(d.keptPessoas, d.pessoas))})</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="adm-card">
          <H2 icon="users">
            Quem monta
            <span className="adm-h2-note">pessoas · {periodLabel(period)}</span>
          </H2>
          <div className="adm-dists">
            <DistBars title="Grupo" rows={o.profile.grupo} kind="grupo" total={t.pessoas} />
            <DistBars title="Duração" rows={o.profile.dias} kind="dias" total={t.pessoas} />
            <DistBars title="Orçamento" rows={o.profile.orcamento} kind="orcamento" total={t.pessoas} />
            <DistBars title="Estado de origem" rows={o.profile.origem} kind="origem" total={t.pessoas} />
            <DistBars title="Mês da viagem" rows={o.profile.mes} kind="mes" total={t.pessoas} />
            <DistBars title="Ocasião" rows={o.profile.ocasiao} kind="ocasiao" total={t.pessoas} />
          </div>
          <p className="adm-meta">Cada pessoa conta uma vez em cada opção que montou (quem montou 3 e 5 dias aparece nas duas faixas). Sem resposta não entra.</p>
        </section>

        <section className="adm-card" id="guias">
          <H2 icon="star">
            Guias mais lidos
            <span className="adm-h2-note">{periodLabel(period)}</span>
          </H2>
          {!guides.length ? (
            <p className="adm-empty">Nenhuma leitura de guia no período (contagem a partir de 23/12/2026).</p>
          ) : (
            <>
              <p className="adm-meta">
                Metade e fim = parte das visitas que chegou ali no texto; clicaram = tocaram num link para montar o roteiro; roteiros = montados na mesma visita, depois do guia. Em laranja, guia muito
                lido e pouco clicado: candidato a um gatilho novo (a partir de {GUIDE_MIN_VISITS} visitas).
              </p>
              <ol className="adm-guides">
                {guides.map((g) => {
                  const [, , city, slug] = g.path.split("/");
                  const flag = needsTrigger(g);
                  return (
                    <li key={g.path}>
                      <p className="adm-guides-head">
                        <a href={g.path} target="_blank" rel="noopener">
                          {slug ? placeLabel(slug) : "Página da cidade"}
                        </a>{" "}
                        <span className="adm-meta">{destName(city ?? "")}</span>
                        {flag && (
                          <span className="adm-pill" data-tone="laranja">
                            gatilho?
                          </span>
                        )}
                      </p>
                      <p className="adm-guides-stats">
                        <span>
                          <b>{num(g.visitas)}</b> visita{g.visitas === 1 ? "" : "s"}
                        </span>
                        {/* The city page only counts opens and clicks: 0% here would read as "nobody reads it". */}
                        {slug && (
                          <>
                            <span>
                              metade <b>{pct(rate(g.meio, g.visitas))}</b>
                            </span>
                            <span>
                              fim <b>{pct(rate(g.fim, g.visitas))}</b>
                            </span>
                          </>
                        )}
                        <span data-low={flag || undefined}>
                          clicaram <b>{num(g.cta)}</b> ({pct(rate(g.cta, g.visitas))})
                        </span>
                        <span>
                          <b>{num(g.roteiros)}</b> roteiro{g.roteiros === 1 ? "" : "s"}
                          {g.pessoas !== g.roteiros && ` de ${num(g.pessoas)} pessoas`}
                        </span>
                        {g.curtidas > 0 && (
                          <span>
                            <b>{num(g.curtidas)}</b> curtida{g.curtidas === 1 ? "" : "s"}
                          </span>
                        )}
                      </p>
                    </li>
                  );
                })}
              </ol>
            </>
          )}
        </section>

        <section className="adm-card" id="lugares">
          <H2 icon="star">
            Lugares que mais aparecem
            <span className="adm-h2-note">{periodLabel(period)}</span>
          </H2>
          {!byDest.size ? (
            <p className="adm-empty">Nenhum lugar no período (registro a partir de 18/12/2026).</p>
          ) : (
            [...byDest].map(([dest, rows]) => (
              <div key={dest} className="adm-places">
                <h3>
                  <Icon name="pin" size={15} /> {destName(dest)}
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
          <H2 icon="gauge">
            Core Web Vitals em campo
            <span className="adm-h2-note">p75 · {periodLabel(period)}</span>
          </H2>
          <ul className="adm-vitals">
            {o.vitals.map((v) => (
              <li key={v.metric} data-tone={v.tone}>
                <span aria-hidden>●</span> <strong>{v.metric}</strong> {v.p75 === null ? "–" : (VITAL_UNIT[v.metric] ?? String)(v.p75)}{" "}
                <span className="adm-meta">
                  {TONE_WORD[v.tone]} · {VITAL_GOOD[v.metric]}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <SiteErrorsCard data={errors} period={periodLabel(period)} />

        <p className="adm-meta adm-pad">
          Período em dias de Brasília ({dayWithWeekday(period.from)} a {dayWithWeekday(period.to)}), comparado com {against}. Roteiros, pessoas, PDF e compartilhamento vêm de cada roteiro; inícios,
          acessos e curtidas são contadores diários (sem dado pessoal). &ldquo;Salvaram&rdquo; conta o clique em salvar. Roteiros individuais desde{" "}
          {o.sinceTrips ? dayLabel(brHour(o.sinceTrips).day) : "o próximo roteiro"}, guardados por 90 dias.
        </p>
      </main>
    </>
  );
}
