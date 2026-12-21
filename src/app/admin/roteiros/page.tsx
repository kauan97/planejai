import { recentTrips, tripsPerDay, tripTotals } from "@/admin/metrics";
import { requireAdmin } from "@/admin/session";
import { DESTINATION_IDS } from "@/data/destinations";
import { AdminHeader } from "../AdminHeader";
import { AutoRefresh } from "../AutoRefresh";
import { H2, Icon, type IconName } from "../icons";
import { BUDGET_LABEL, destName, hourLabel, monthLabel, num, pct } from "../labels";
import { Pager } from "../Pager";
import { pageCount, pageHref, parsePage } from "../pager";

export const dynamic = "force-dynamic";

const PAGE = 30;
const DAY = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "short", day: "2-digit", month: "2-digit" });
const dayOf = (h: string) => DAY.format(new Date(`${h}:00:00Z`));
/** "2026-12-18T02" (UTC) → "2026-12-17" (Brasília), the key of tripsPerDay. */
const brDay = (h: string) => new Date(Date.parse(`${h}:00:00Z`) - 3 * 3_600_000).toISOString().slice(0, 10);

function Kpi({ icon, label, value, note }: { icon: IconName; label: string; value: number; note?: string }) {
  return (
    <div className="adm-kpi">
      <span className="adm-goal-label">
        <Icon name={icon} size={16} /> {label}
      </span>
      <strong>{num(value)}</strong>
      {note && <span className="adm-meta">{note}</span>}
    </div>
  );
}

export default async function Roteiros({ searchParams }: { searchParams: Promise<{ destino?: string; p?: string }> }) {
  const env = await requireAdmin();
  const q = await searchParams;
  const destino = (DESTINATION_IDS as readonly string[]).includes(q.destino ?? "") ? q.destino : undefined;
  const [totals, counts] = env.DB ? await Promise.all([tripTotals(env.DB), tripsPerDay(env.DB, destino)]) : [null, new Map<string, number>()];
  const listed = [...counts.values()].reduce((a, b) => a + b, 0);
  const pages = pageCount(listed, PAGE);
  const page = parsePage(q.p, pages);
  const shown = env.DB ? await recentTrips(env.DB, { destino, limit: PAGE, offset: (page - 1) * PAGE }) : [];
  const share = (n: number) => (totals && totals.n ? pct(n / totals.n) : undefined);
  const href = (p: number) => pageHref("/admin/roteiros", { destino }, "p", p, "#lista");

  return (
    <>
      <AdminHeader current="roteiros" />
      <main className="adm-main">
        <h1 className="adm-h1">
          <Icon name="route" size={24} /> Roteiros criados
        </h1>
        <AutoRefresh />
        <p className="adm-meta">
          O gráfico por dia, com os destaques, está em <a href="/admin/metricas">Métricas</a>.
        </p>
        {totals && (
          <section className="adm-card">
            <H2 icon="calendar">Últimos 90 dias · cada roteiro uma vez</H2>
            <div className="adm-kpis">
              <Kpi icon="route" label="Roteiros" value={totals.n} />
              <Kpi icon="file" label="Baixaram o PDF" value={totals.pdf} note={share(totals.pdf)} />
              <Kpi icon="share" label="Compartilharam" value={totals.shared} note={share(totals.shared)} />
              <Kpi icon="bookmark" label="Salvaram" value={totals.saved} note={`${share(totals.saved) ?? ""} · clique em salvar`} />
              <Kpi icon="ticket" label="Clicaram em reserva" value={totals.booked} note={share(totals.booked)} />
              <Kpi icon="star" label="Avaliaram" value={totals.rated} note={share(totals.rated)} />
            </div>
          </section>
        )}

        <nav className="adm-filter" aria-label="Filtrar por destino">
          <a href="/admin/roteiros#lista" aria-current={!destino ? "page" : undefined}>
            Todos
          </a>
          {DESTINATION_IDS.map((id) => (
            <a key={id} href={`/admin/roteiros?destino=${id}#lista`} aria-current={destino === id ? "page" : undefined}>
              {destName(id)}
            </a>
          ))}
        </nav>

        <section className="adm-card" id="lista">
          <H2 icon="clock">
            {destino ? destName(destino) : "Mais recentes"}
            {listed > 0 && <span className="adm-h2-note">{num(listed)} no total</span>}
          </H2>
          {!shown.length ? (
            <p className="adm-empty">
              <Icon name="inbox" size={20} /> Nenhum roteiro registrado ainda. O registro individual começou em 18/12/2026.
            </p>
          ) : (
            <ul className="adm-trips">
              {shown.map((t, i) => {
                const day = dayOf(t.created_hour);
                const head = i === 0 || dayOf(shown[i - 1]!.created_hour) !== day;
                const who = [t.adultos != null && `${t.adultos} adulto${t.adultos === 1 ? "" : "s"}`, t.criancas ? `${t.criancas} criança${t.criancas > 1 ? "s" : ""}` : null].filter(Boolean).join(", ");
                const facts = [
                  t.dias && `${t.dias} dias`,
                  who,
                  monthLabel(t.mes),
                  t.orcamento && BUDGET_LABEL[t.orcamento],
                  t.categoria,
                  t.ocasiao,
                  t.origem_uf && `de ${t.origem_uf.toUpperCase()}`,
                ].filter(Boolean);
                return (
                  <li key={t.id}>
                    {head && (
                      <p className="adm-day">
                        {day} · {counts.get(brDay(t.created_hour)) ?? 0} roteiro{counts.get(brDay(t.created_hour)) === 1 ? "" : "s"}
                      </p>
                    )}
                    <div className="adm-trip-head">
                      <strong>
                        <Icon name="pin" size={16} /> {destName(t.destino)}
                      </strong>
                      <span className="adm-meta">{hourLabel(t.created_hour).split(", ").pop()}</span>
                    </div>
                    <p className="adm-meta">{facts.join(" · ")}</p>
                    <p className="adm-pills">
                      <span className="adm-pill">via {t.via}</span>
                      {t.versoes > 1 && <span className="adm-pill">{t.versoes} versões</span>}
                      {t.pdf_at && (
                        <span className="adm-pill" data-tone="verde">
                          <Icon name="file" size={13} /> PDF
                        </span>
                      )}
                      {t.shared_at && (
                        <span className="adm-pill" data-tone="verde">
                          <Icon name="share" size={13} /> compartilhou
                        </span>
                      )}
                      {t.saved_at && (
                        <span className="adm-pill" data-tone="verde">
                          <Icon name="bookmark" size={13} /> salvou
                        </span>
                      )}
                      {t.booked_at && (
                        <span className="adm-pill" data-tone="laranja">
                          <Icon name="ticket" size={13} /> reserva
                        </span>
                      )}
                      {t.rating && (
                        <span className="adm-pill" data-tone="azul">
                          <Icon name="star" size={13} /> nota {t.rating}
                        </span>
                      )}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
          <Pager page={page} pages={pages} href={href} label="Páginas de roteiros" total={listed} size={PAGE} />
        </section>
        <p className="adm-meta adm-pad">Um roteiro é uma aba × destino × duração; trocar de versão não conta como novo. Sem dado pessoal: hora arredondada, só os campos acima.</p>
      </main>
    </>
  );
}
