import { answers, countJourneyPeople, slotsInPortuguese, firstAndLast, firstAnswers, journeyLines, listJourneyPeople, loadJourney, PEOPLE_PAGE, sessions, type JourneyEventRow } from "@/admin/journey";
import { requireAdmin } from "@/admin/session";
import { TRIP_ID } from "@/app/api/evento/trips";
import { JOURNEY_DAYS } from "@/app/api/jornada/journey";
import { AdminHeader } from "../AdminHeader";
import { Icon } from "../icons";
import { Pager } from "../Pager";
import { pageCount, pageHref, parsePage } from "../pager";

export const dynamic = "force-dynamic";

const TIME = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", second: "2-digit" });
const DAY = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const time = (iso: string) => TIME.format(new Date(iso));
const day = (iso: string) => DAY.format(new Date(iso));
const gap = (a: string, b: string) => {
  const s = Math.round((Date.parse(b) - Date.parse(a)) / 1000);
  return s < 60 ? `+${s} s` : s < 3600 ? `+${Math.floor(s / 60)} min ${s % 60} s` : `+${Math.floor(s / 3600)} h`;
};
const span = (a: string, b: string) => {
  const m = Math.round((Date.parse(b) - Date.parse(a)) / 60000);
  return m < 1 ? "menos de 1 min" : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
};

function DaysList({ summary }: { summary: string | null }) {
  if (!summary) return null;
  return (
    <ol className="adm-jn-days">
      {slotsInPortuguese(summary).split("\n").map((line, i) => {
        const [head, rest] = line.split(/:(.*)/s);
        return (
          <li key={i}>
            <strong>{head}</strong>
            {rest ? `: ${rest.trim()}` : ""}
          </li>
        );
      })}
    </ol>
  );
}

function TripCard({ title, item }: { title: string; item: { row: JourneyEventRow; q: string | null } }) {
  return (
    <section className="adm-card adm-jn-trip">
      <h3 className="adm-jn-h3">
        <Icon name="route" size={16} /> {title} <span className="adm-meta">· {day(item.row.at)}</span>
      </h3>
      <p className="adm-meta">{item.row.detail}</p>
      <DaysList summary={item.row.summary} />
      {item.q && (
        <a className="adm-link" href={`/roteiro?${item.q}&interno=1`} target="_blank" rel="noopener">
          Abrir este roteiro <Icon name="external" size={13} />
        </a>
      )}
    </section>
  );
}

function Person({ rows, visitor }: { rows: JourneyEventRow[]; visitor: string }) {
  if (!rows.length) return <p className="adm-empty">Nada registrado para {visitor} nos últimos {JOURNEY_DAYS} dias.</p>;
  const trips = firstAndLast(rows);
  const asked = answers(firstAnswers(rows));
  const swaps = rows.filter((r) => r.kind === "troca");
  const groups = sessions(journeyLines(rows));
  return (
    <>
      <p className="adm-meta">
        Pessoa <code>{visitor}</code> · {rows.length} {rows.length === 1 ? "evento" : "eventos"} · {groups.length} {groups.length === 1 ? "sessão" : "sessões"} · {trips.count} {trips.count === 1 ? "roteiro visto" : "roteiros vistos"} · {swaps.length} {swaps.length === 1 ? "troca" : "trocas"}
      </p>
      <div className="adm-jn-top">
        {asked.length > 0 && (
          <section className="adm-card">
            <h3 className="adm-jn-h3">
              <Icon name="check" size={16} /> Respostas do formulário e do quiz
            </h3>
            <dl className="adm-jn-answers">
              {asked.map((a) => (
                <div key={a.key}>
                  <dt>{a.label}</dt>
                  <dd>{a.value}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
        {trips.first && <TripCard title={trips.last ? "Roteiro inicial" : "Roteiro visto (só um)"} item={trips.first} />}
        {trips.last && <TripCard title="Roteiro final" item={trips.last} />}
      </div>
      {swaps.length > 0 && (
        <section className="adm-card">
          <h3 className="adm-jn-h3">
            <Icon name="sparkles" size={16} /> Trocas
          </h3>
          <ul className="adm-jn-swaps">
            {swaps.map((s) => (
              <li key={s.id}>
                <span className="adm-meta">{time(s.at)}</span> {slotsInPortuguese(s.detail ?? "")}
              </li>
            ))}
          </ul>
        </section>
      )}
      {groups.map((g, i) => (
        <section key={g[0]!.id} className="adm-card adm-jn-session">
          <h3 className="adm-jn-h3">
            Sessão {i + 1} · {day(g[0]!.at)} · {span(g[0]!.at, g[g.length - 1]!.at)}
          </h3>
          <ol className="adm-jn-lines">
            {g.map((l, j) => (
              <li key={l.id} data-kind={l.kind}>
                <span className="adm-jn-time">
                  {time(l.at)}
                  {j > 0 && <small>{gap(g[j - 1]!.at, l.at)}</small>}
                </span>
                <span className="adm-jn-icon" aria-hidden>
                  <Icon name={l.icon} size={14} />
                </span>
                <span className="adm-jn-text">
                  {l.text}
                  {l.changes.length > 0 && <span className="adm-jn-changes">{l.changes.join(" · ")}</span>}
                  {l.summary && (
                    <details>
                      <summary>Ver os dias</summary>
                      <DaysList summary={l.summary} />
                    </details>
                  )}
                </span>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </>
  );
}

type Query = { v?: string; p?: string; todos?: string };

export default async function Jornada({ searchParams }: { searchParams: Promise<Query> }) {
  const env = await requireAdmin();
  const q = await searchParams;
  const db = env.DB;
  const visitor = q.v && TRIP_ID.test(q.v) ? q.v : null;
  const reached = q.todos !== "1";
  const base = "/admin/jornada";
  return (
    <>
      <AdminHeader current="roteiros" />
      <main className="adm-main adm-main-wide">
        <h1 className="adm-h1">Jornadas</h1>
        <p className="adm-meta">
          O que cada pessoa fez, em ordem: respostas, páginas, toques, dias vistos, trocas e o roteiro na tela. Anônimo (o código de 30 dias do aparelho), apagado em {JOURNEY_DAYS} dias. Gestante nunca é gravado.
        </p>
        {!db ? (
          <p className="adm-empty">Sem banco neste ambiente.</p>
        ) : visitor ? (
          <>
            <p>
              <a className="adm-link" href={base}>
                ← Todas as jornadas
              </a>
            </p>
            <Person rows={await loadJourney(db, visitor)} visitor={visitor} />
          </>
        ) : (
          await (async () => {
            const total = await countJourneyPeople(db, reached);
            const pages = pageCount(total, PEOPLE_PAGE);
            const page = parsePage(q.p, pages);
            const people = await listJourneyPeople(db, { limit: PEOPLE_PAGE, offset: (page - 1) * PEOPLE_PAGE, reached });
            const params = { todos: reached ? undefined : "1" };
            return (
              <>
                <p>
                  <a className="adm-toggle" href={reached ? `${base}?todos=1` : base} aria-pressed={reached}>
                    <Icon name={reached ? "check" : "route"} size={15} /> Só quem chegou ao roteiro
                  </a>
                </p>
                {!people.length ? (
                  <p className="adm-empty">Ninguém nos últimos {JOURNEY_DAYS} dias.</p>
                ) : (
                  <ul className="adm-jn-people">
                    {people.map((p) => (
                      <li key={p.visitor}>
                        <a className="adm-card adm-jn-person" href={`${base}?v=${p.visitor}`}>
                          <strong>{day(p.last)}</strong>
                          <span className="adm-meta">
                            {p.events} {p.events === 1 ? "evento" : "eventos"} · {p.roteiros} {p.roteiros === 1 ? "roteiro" : "roteiros"} · {p.dias} {p.dias === 1 ? "dia visto" : "dias vistos"} · {p.trocas} {p.trocas === 1 ? "troca" : "trocas"}
                          </span>
                          <span className="adm-pills">
                            {p.pdf > 0 && (
                              <span className="adm-pill" data-tone="verde">
                                <Icon name="file" size={13} /> PDF
                              </span>
                            )}
                            {p.reservas > 0 && (
                              <span className="adm-pill" data-tone="laranja">
                                <Icon name="ticket" size={13} /> reserva
                              </span>
                            )}
                          </span>
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
                <Pager page={page} pages={pages} href={(n: number) => pageHref(base, params, "p", n)} />
              </>
            );
          })()
        )}
      </main>
    </>
  );
}
