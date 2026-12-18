import { feedbackCount, guideVotes, placeReports, recentFeedback } from "@/admin/metrics";
import { requireAdmin } from "@/admin/session";
import { ALL_CONTENT_PAGES, contentPath } from "@/content/pages";
import { AdminHeader } from "../AdminHeader";
import { H2, Icon } from "../icons";
import { destName, placeLabel } from "../labels";
import { Pager } from "../Pager";
import { pageCount, pageHref, parsePage } from "../pager";

export const dynamic = "force-dynamic";

const GUIDE_TITLE = new Map(ALL_CONTENT_PAGES.map((p) => [contentPath(p), p.h1]));
const REPORT_LABEL: Record<string, string> = { closed: "fechou", hours: "horário errado", location: "lugar errado no mapa", wrong: "informação errada" };
/** feedback.created_at is a day (route.ts); older test rows may carry a time. */
const feedbackDay = (v: string) => v.slice(0, 10).split("-").reverse().slice(0, 2).join("/");
const stars = (n: number) => "★".repeat(n) + "☆".repeat(5 - n);

const FEEDBACK_PAGE = 15;
const GUIDES_PAGE = 15;
const REPORTS_PAGE = 15;

type Query = { av?: string; gp?: string; rp?: string };

export default async function Interacoes({ searchParams }: { searchParams: Promise<Query> }) {
  const env = await requireAdmin();
  const q = await searchParams;
  const now = new Date();
  const [nFeedback, allVotes, reports] = env.DB ? await Promise.all([feedbackCount(env.DB), guideVotes(env.DB, now), placeReports(env.DB, now)]) : [0, [], []];
  const avPages = pageCount(nFeedback, FEEDBACK_PAGE);
  const av = parsePage(q.av, avPages);
  const feedback = env.DB ? await recentFeedback(env.DB, FEEDBACK_PAGE, (av - 1) * FEEDBACK_PAGE) : [];
  const gpPages = pageCount(allVotes.length, GUIDES_PAGE);
  const gp = parsePage(q.gp, gpPages);
  const votes = allVotes.slice((gp - 1) * GUIDES_PAGE, gp * GUIDES_PAGE);
  const href = (key: keyof Query, hash: string) => (p: number) => pageHref("/admin/interacoes", { ...q }, key, p, hash);

  // One line per place, with every reason (a place reported as closed and as wrong is one thing to check).
  const byPlace = new Map<string, { key: string; destino: string; place_id: string; kinds: { kind: string; n: number }[]; last: string; total: number }>();
  for (const r of reports) {
    const key = `${r.destino}/${r.place_id}`;
    const pl = byPlace.get(key) ?? { key, destino: r.destino, place_id: r.place_id, kinds: [], last: r.last, total: 0 };
    pl.kinds.push({ kind: r.kind, n: r.n });
    pl.total += r.n;
    if (r.last > pl.last) pl.last = r.last;
    byPlace.set(key, pl);
  }
  const allPlaces = [...byPlace.values()].sort((a, b) => b.total - a.total || b.last.localeCompare(a.last));
  const rpPages = pageCount(allPlaces.length, REPORTS_PAGE);
  const rp = parsePage(q.rp, rpPages);
  const places = allPlaces.slice((rp - 1) * REPORTS_PAGE, rp * REPORTS_PAGE);

  return (
    <>
      <AdminHeader current="interacoes" />
      <main className="adm-main">
        <h1 className="adm-h1">
          <Icon name="message" size={24} /> Avaliações e interações
        </h1>
        <nav className="adm-filter" aria-label="Ir para">
          <a href="#avaliacoes">
            <Icon name="star" size={16} /> Avaliações ({nFeedback})
          </a>
          <a href="#guias">
            <Icon name="heart" size={16} /> Guias ({allVotes.length})
          </a>
          <a href="#reportes">
            <Icon name="flag" size={16} /> Reportes ({allPlaces.length})
          </a>
        </nav>

        <section className="adm-card" id="avaliacoes">
          <H2 icon="star">Avaliações de roteiro</H2>
          {!feedback.length ? (
            <p className="adm-empty">
              <Icon name="inbox" size={20} /> Nenhuma avaliação ainda.
            </p>
          ) : (
            <ul className="adm-feedback">
              {feedback.map((f) => (
                <li key={f.id}>
                  <div className="adm-trip-head">
                    <span className="adm-stars" aria-label={`nota ${f.nota} de 5`} data-low={f.nota <= 3 || undefined}>
                      {stars(f.nota)}
                    </span>
                    <span className="adm-meta">{feedbackDay(f.created_at)}</span>
                  </div>
                  <p className="adm-meta">
                    {destName(f.destino)}
                    {f.dias ? ` · ${f.dias} dias` : ""} · {f.via === "pdf" ? "pelo PDF" : "na tela"}
                    {f.publicavel ? " · autorizou publicar" : ""}
                  </p>
                  {f.texto && <blockquote className="adm-quote">{f.texto}</blockquote>}
                </li>
              ))}
            </ul>
          )}
          <Pager page={av} pages={avPages} href={href("av", "#avaliacoes")} label="Páginas de avaliações" total={nFeedback} size={FEEDBACK_PAGE} />
        </section>

        <section className="adm-card" id="guias">
          <H2 icon="heart">Guias · 28 dias</H2>
          {!votes.length ? (
            <p className="adm-empty">
              <Icon name="inbox" size={20} /> Nenhuma curtida ou compartilhamento ainda.
            </p>
          ) : (
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Guia</th>
                  <th title="curtidas">
                    <Icon name="heart" size={16} />
                    <span className="adm-sr">curtidas</span>
                  </th>
                  <th title="não gostei">
                    <Icon name="thumbsDown" size={16} />
                    <span className="adm-sr">não gostei</span>
                  </th>
                  <th title="compartilhamentos">
                    <Icon name="share" size={16} />
                    <span className="adm-sr">compartilhamentos</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {votes.map((v) => (
                  <tr key={v.path}>
                    <td>
                      <a href={v.path} target="_blank" rel="noopener">
                        {GUIDE_TITLE.get(v.path) ?? v.path}
                      </a>
                    </td>
                    <td>{v.like}</td>
                    <td>{v.dislike}</td>
                    <td>{v.share}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {allVotes.length > 0 && (
            <p className="adm-legend" aria-hidden>
              <Icon name="heart" size={13} /> curtidas · <Icon name="thumbsDown" size={13} /> não gostei · <Icon name="share" size={13} /> compartilhamentos
            </p>
          )}
          <Pager page={gp} pages={gpPages} href={href("gp", "#guias")} label="Páginas de guias" total={allVotes.length} size={GUIDES_PAGE} />
        </section>

        <section className="adm-card" id="reportes">
          <H2 icon="flag">Reportes de lugar · 90 dias</H2>
          <p className="adm-meta">O Claude confere e corrige os dados pelo fluxo de reportes; aqui é só para acompanhar.</p>
          {!reports.length ? (
            <p className="adm-empty">
              <Icon name="inbox" size={20} /> Nenhum reporte.
            </p>
          ) : (
            <ul className="adm-list-plain">
              {places.map((pl) => (
                <li key={pl.key}>
                  <strong>
                    <Icon name="pin" size={16} /> {placeLabel(pl.place_id)}
                  </strong> <span className="adm-meta">({destName(pl.destino)})</span>
                  <br />
                  <span className="adm-meta">
                    {pl.kinds.map((k) => `${REPORT_LABEL[k.kind] ?? k.kind} ${k.n}×`).join(" · ")} · último em {pl.last.split("-").reverse().slice(0, 2).join("/")}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <Pager page={rp} pages={rpPages} href={href("rp", "#reportes")} label="Páginas de reportes" total={allPlaces.length} size={REPORTS_PAGE} />
        </section>
      </main>
    </>
  );
}
