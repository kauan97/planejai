import { followerDays, IG_SOURCES, igTraffic, reelStats, type IgSource, type IgTraffic, type ReelStats } from "@/admin/instagram";
import { requireAdmin } from "@/admin/session";
import { AdminHeader } from "../AdminHeader";
import { H2 } from "../icons";
import { num } from "../labels";
import { LineChart, type LinePoint } from "../LineChart";

export const dynamic = "force-dynamic";

const WHEN = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const DAY = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", day: "2-digit", month: "2-digit" });
const dayLabel = (d: string) => DAY.format(new Date(`${d}T12:00:00Z`));
const brDay = (iso: string) => new Date(Date.parse(iso) - 3 * 3_600_000).toISOString().slice(0, 10);
const n = (v: number | null | undefined) => (v === null || v === undefined ? "–" : num(v));
const secs = (ms: number | null | undefined) => (ms === null || ms === undefined ? "–" : `${(ms / 1000).toFixed(1).replace(".", ",")} s`);
const signed = (v: number | null) => (v === null ? "–" : v > 0 ? `+${num(v)}` : num(v));

/** Sort keys of the list (?ordem=); newest first by default. */
const ORDERS = {
  data: { label: "data", by: (r: ReelStats) => Date.parse(r.postedAt) },
  dia1: { label: "~1 dia", by: (r: ReelStats) => r.day1 ?? -1 },
  dia7: { label: "~7 dias", by: (r: ReelStats) => r.day7 ?? -1 },
  site: { label: "site", by: (r: ReelStats) => r.guideVisits * 1000 + r.trips },
  salvos: { label: "salvos", by: (r: ReelStats) => r.now?.saved ?? -1 },
} as const;
type Order = keyof typeof ORDERS;
const isOrder = (v: string | undefined): v is Order => v !== undefined && Object.hasOwn(ORDERS, v);

/** A number not there yet because the reel is too young reads "aguardando" in gray, not a dash. */
function Pace({ v, postedAt, days }: { v: number | null; postedAt: string; days: number }) {
  if (v !== null) return <strong>{num(v)}</strong>;
  const young = Date.now() - Date.parse(postedAt) < (days + 2) * 86_400_000;
  return <span className="adm-meta">{young ? "aguardando" : "–"}</span>;
}

function ReelRow({ r, best, sharedDay }: { r: ReelStats; best: boolean; sharedDay: boolean }) {
  const c = r.now;
  const more: [string, string][] = [
    ["Alcance", n(c?.reach)],
    ["Curtidas", n(c?.likes)],
    ["Comentários", n(c?.comments)],
    ["Salvos", n(c?.saved)],
    ["Compartilhamentos", n(c?.shares)],
    ["Tempo médio assistido", secs(c?.avg_watch_ms)],
    ["Pulam no início", c?.skip_rate === null || c?.skip_rate === undefined ? "–" : `${Math.round(c.skip_rate)}%`],
  ];
  const title = r.caption ?? r.postId ?? r.mediaId;
  return (
    <li className="adm-reel">
      <div className="adm-reel-name">
        {r.permalink ? (
          <a className="adm-reel-title" href={r.permalink}>
            {title} <span aria-hidden>↗</span>
          </a>
        ) : (
          <span className="adm-reel-title">{title}</span>
        )}
        <span className="adm-meta">
          {WHEN.format(new Date(r.postedAt))}
          {best && (
            <>
              {" "}
              <span className="adm-pill" data-tone="verde">
                melhor 1º dia
              </span>
            </>
          )}
        </span>
      </div>
      <div className="adm-reel-num" data-k="Views">
        <strong>{n(c?.views)}</strong>
      </div>
      <div className="adm-reel-num" data-k="~1 dia">
        <Pace v={r.day1} postedAt={r.postedAt} days={1} />
      </div>
      <div className="adm-reel-num" data-k="~7 dias">
        <Pace v={r.day7} postedAt={r.postedAt} days={7} />
      </div>
      <div className="adm-reel-num" data-k="Site: visitas · roteiros">
        <span>
          <strong>{num(r.guideVisits)}</strong> · <strong>{num(r.trips)}</strong>
        </span>
      </div>
      <div className="adm-reel-num adm-reel-acct" data-k="Conta ±1 dia">
        <span>{signed(r.followersAround)}</span>
        {sharedDay && <span className="adm-meta adm-reel-shared">mesmo dia de outro reel</span>}
      </div>
      <details className="adm-reel-more">
        <summary>Mais números</summary>
        <dl>
          {more.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        {r.postId && <p className="adm-meta">Pasta do post: {r.postId}</p>}
      </details>
    </li>
  );
}

const SOURCE_LABEL: Record<IgSource, string> = {
  bio: "Bio (home)",
  ig: "Lista da /ig",
  story: "Story com link direto",
  outros: "Outros links ig-",
};

/** Instagram on the site, whatever the reel: how /ig is reached and what each entry brings. */
function SiteFromInstagram({ t }: { t: IgTraffic }) {
  const opens = t.opens.app + t.opens.typed + t.opens.tagged;
  const rows = IG_SOURCES.filter((k) => k === "bio" || k === "ig" || Object.values(t.bySource[k]).some((v) => v > 0));
  return (
    <section className="adm-card">
      <H2 icon="users">
        Do Instagram no site<span className="adm-h2-note">últimos {t.days} dias</span>
      </H2>
      <p className="adm-reel-opens">
        /ig aberta <strong>{num(opens)}</strong> {opens === 1 ? "vez" : "vezes"}: {num(t.opens.app)} pelo app do Instagram (stories) · {num(t.opens.typed)} digitado
        (comentário ou legenda)
        {t.opens.tagged ? ` · ${num(t.opens.tagged)} por link marcado` : ""}
      </p>
      <table className="adm-table">
        <thead>
          <tr>
            <th>Entrada</th>
            <th>Visitas a guia</th>
            <th>Inícios</th>
            <th>Roteiros</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((k) => (
            <tr key={k}>
              <td>{SOURCE_LABEL[k]}</td>
              <td>{k === "bio" ? "–" : num(t.bySource[k].guides)}</td>
              <td>{num(t.bySource[k].starts)}</td>
              <td>{num(t.bySource[k].trips)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="adm-meta">
        A bio leva à home: ali só contam inícios e roteiros. A lista da /ig marca o post de cada guia, e é ela que preenche a coluna &ldquo;Site&rdquo; de
        cada reel.
      </p>
    </section>
  );
}

export default async function Reels({ searchParams }: { searchParams: Promise<{ ordem?: string }> }) {
  const env = await requireAdmin();
  const q = await searchParams;
  const order: Order = isOrder(q.ordem) ? q.ordem : "data";
  if (!env.DB) {
    return (
      <>
        <AdminHeader current="reels" />
        <main className="adm-main">
          <p className="adm-msg" data-k="erro">
            Banco D1 indisponível.
          </p>
        </main>
      </>
    );
  }
  const [reels, days, traffic] = await Promise.all([reelStats(env.DB), followerDays(env.DB), igTraffic(env.DB)]);
  const sorted = [...reels].sort((a, b) => ORDERS[order].by(b) - ORDERS[order].by(a));
  const withFollowers = days.filter((d) => d.followers !== null);
  const last = withFollowers.at(-1);
  const gain = (span: number) => {
    if (!last) return null;
    const from = withFollowers.find((d) => d.day >= new Date(Date.parse(`${last.day}T12:00:00Z`) - span * 86_400_000).toISOString().slice(0, 10));
    return from && from !== last ? last.followers! - from.followers! : null;
  };
  // Reels per Brasília day: the chart label names all of them, and two on one day share the account's gain.
  const reelDays = new Map<string, string[]>();
  for (const r of reels) {
    const d = brDay(r.postedAt);
    reelDays.set(d, [...(reelDays.get(d) ?? []), r.postId ?? "reel"]);
  }
  const points: LinePoint[] = withFollowers.map((d) => ({
    key: d.day,
    axis: dayLabel(d.day),
    label: `${dayLabel(d.day)}${d.gained !== null ? ` (${signed(d.gained)})` : ""}${reelDays.has(d.day) ? ` · reel: ${reelDays.get(d.day)!.join(", ")}` : ""}`,
    values: [d.followers],
  }));
  const read = reels.filter((r) => r.day1 !== null);
  const bestDay1 = read.length > 1 ? Math.max(...read.map((r) => r.day1!)) : null;
  const views7 = reels.filter((r) => Date.now() - Date.parse(r.postedAt) <= 7 * 86_400_000).reduce((t, r) => t + (r.now?.views ?? 0), 0);
  const profile = days.filter((d) => d.profileViews !== null).at(-1);
  const lastRead = reels
    .map((r) => r.now?.takenAt)
    .filter((t): t is string => !!t)
    .sort()
    .at(-1);
  return (
    <>
      <AdminHeader current="reels" />
      <main className="adm-main">
        <h1 className="adm-h1">Desempenho dos reels</h1>
        <p className="adm-meta adm-pad">
          Uma leitura por dia (~6h40) dos reels dos últimos 60 dias{lastRead ? `; a última em ${WHEN.format(new Date(lastRead))}` : ""}. A Meta pode atrasar os
          números em até 48 h.
        </p>
        {!reels.length && !last ? (
          <section className="adm-card">
            <p className="adm-empty">
              <span>
                Sem números ainda. A leitura diária precisa do token do Instagram com a permissão <code>instagram_manage_insights</code>; o primeiro resultado
              aparece depois da próxima rodada de &ldquo;Métricas do Instagram&rdquo; no GitHub.
              </span>
            </p>
          </section>
        ) : (
          <>
            <section className="adm-kpis adm-kpis-compact adm-reel-kpis" aria-label="Resumo da conta">
              <div className="adm-kpi">
                <span className="adm-goal-label">Seguidores</span>
                <strong>{n(last?.followers)}</strong>
                <span className="adm-meta">
                  7 dias: {signed(gain(7))} · 28 dias: {signed(gain(28))}
                </span>
              </div>
              <div className="adm-kpi">
                <span className="adm-goal-label">Views dos reels postados em 7 dias</span>
                <strong>{num(views7)}</strong>
              </div>
              <div className="adm-kpi">
                <span className="adm-goal-label">Visitas ao perfil</span>
                <strong>{n(profile?.profileViews)}</strong>
                <span className="adm-meta">
                  {profile ? `em ${dayLabel(profile.day)} · ` : ""}link da bio: {n(profile?.linkTaps)}
                </span>
              </div>
            </section>

            {points.length >= 2 && (
              <section className="adm-card">
                <H2 icon="users">
                  Seguidores por dia<span className="adm-h2-note">toque num dia: ganho e reels daquele dia</span>
                </H2>
                <LineChart points={points} series={[{ name: "Seguidores", color: "var(--serie-1)" }]} label="Seguidores por dia" />
              </section>
            )}

            <SiteFromInstagram t={traffic} />

            <section className="adm-card">
              <H2 icon="play">Cada reel</H2>
              {!reels.length ? (
                <p className="adm-empty">Nenhum reel lido ainda.</p>
              ) : (
                <>
                  <p className="adm-reel-order">
                    Ordenar por:{" "}
                    {(Object.keys(ORDERS) as Order[]).map((k, i) => (
                      <span key={k}>
                        {i > 0 && " · "}
                        <a href={k === "data" ? "/admin/reels" : `/admin/reels?ordem=${k}`} aria-current={k === order ? "true" : undefined}>
                          {ORDERS[k].label}
                        </a>
                      </span>
                    ))}
                  </p>
                  <div className="adm-reel adm-reel-headrow" aria-hidden>
                    <span>Reel</span>
                    <span>Views</span>
                    <span>~1 dia</span>
                    <span>~7 dias</span>
                    <span>Site: visitas · roteiros</span>
                    <span>Conta ±1 dia</span>
                  </div>
                  <ul className="adm-reels">
                    {sorted.map((r) => (
                      <ReelRow
                        key={r.mediaId}
                        r={r}
                        best={bestDay1 !== null && r.day1 === bestDay1}
                        sharedDay={(reelDays.get(brDay(r.postedAt))?.length ?? 0) > 1}
                      />
                    ))}
                  </ul>
                  <p className="adm-meta adm-reel-legend">
                    <strong>~1 dia</strong> e <strong>~7 dias</strong>: views na 1ª leitura depois de 20 h e de 6 dias e 20 h, para comparar reels de idades
                    diferentes. <strong>Site</strong>: visitas ao guia e roteiros que vieram pelo link deste reel no /ig. <strong>Conta ±1 dia</strong>: ganho de
                    seguidores da conta toda, do dia anterior ao seguinte ao post (a Meta não informa seguidores por reel), então não é mérito só do reel.
                  </p>
                </>
              )}
            </section>
          </>
        )}
      </main>
    </>
  );
}
