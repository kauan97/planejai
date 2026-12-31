import { listPeople, listTrips, tripsPerDay, tripTotals, tripVias, type ListedTrip, type TripFilter } from "@/admin/metrics";
import { channelSentence } from "@/admin/journey-view";
import { isLive, parsePeriod, periodParams } from "@/admin/period";
import { requireAdmin } from "@/admin/session";
import { JOURNEY_SINCE, swappedTrips } from "@/admin/usage";
import { TRIP_ID } from "@/app/api/evento/trips";
import { DESTINATION_IDS } from "@/data/destinations";
import { AdminHeader } from "../AdminHeader";
import { AutoRefresh } from "../AutoRefresh";
import { Icon, type IconName } from "../icons";
import { BUDGET_LABEL, dayLabel, destName, hourLabel, monthLabel, num } from "../labels";
import { Pager } from "../Pager";
import { pageCount, pageHref, parsePage } from "../pager";
import { filterHref, PeriodFilter } from "../PeriodFilter";

export const dynamic = "force-dynamic";

const PAGE = 30;
const PEOPLE_PAGE = 20;
const DAY = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "short", day: "2-digit", month: "2-digit" });
const dayOf = (h: string) => DAY.format(new Date(`${h}:00:00Z`));
/** "2026-12-18T02" (UTC) → "2026-12-17" (Brasília), the key of tripsPerDay. */
const brDay = (h: string) => new Date(Date.parse(`${h}:00:00Z`) - 3 * 3_600_000).toISOString().slice(0, 10);
const timeOf = (h: string) => hourLabel(h).split(", ").pop();
/** "07:40" when the minute is known (since 24/12/2026), else "07h". */
const timeAt = (h: string, min: number | null) => (min === null ? timeOf(h) : `${timeOf(h)!.replace(/h$/, "")}:${String(min).padStart(2, "0")}`);


/** What was done with the itinerary, as filter chips. "1" is the old link of the PDF filter. */
const ACTIONS = [
  { key: "baixou", label: "Baixou ou enviou", filter: { kept: true } },
  { key: "reservou", label: "Clicou em reserva", filter: { booked: true } },
  { key: "trocou", label: "Trocou parada", filter: { swapped: true } },
  { key: "nota", label: "Com nota", filter: { rated: true } },
] as const satisfies readonly { key: string; label: string; filter: Partial<TripFilter> }[];

const WEEKDAY = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", weekday: "long" });
/** "Hoje", "Ontem", "Terça, 29/12". */
function dayTitle(day: string, today: string): string {
  const d = new Date(`${day}T12:00:00Z`);
  if (day === today) return "Hoje";
  if (d.getTime() === Date.parse(`${today}T12:00:00Z`) - 86_400_000) return "Ontem";
  const w = WEEKDAY.format(d).replace("-feira", "");
  return `${w.charAt(0).toUpperCase()}${w.slice(1)}, ${dayLabel(day)}`;
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function whoOf(t: ListedTrip): string | null {
  const kids = t.criancas ? `${t.criancas} criança${t.criancas > 1 ? "s" : ""}` : null;
  if (t.adultos === 2 && !kids) return "Casal";
  return [t.adultos != null && `${t.adultos} adulto${t.adultos === 1 ? "" : "s"}`, kids].filter(Boolean).join(", ") || null;
}

function Kpi({ icon, label, value }: { icon: IconName; label: string; value: number }) {
  return (
    <div className="adm-jn-card">
      <Icon name={icon} size={18} />
      <strong>{num(value)}</strong>
      <span>{label}</span>
    </div>
  );
}

function Menu({ name, all, current, items }: { name: string; all: { label: string; href: string }; current: string | undefined; items: { key: string; label: string; href: string }[] }) {
  return (
    <details className="adm-rt-menu" data-on={current ? "" : undefined} name="adm-rt-menu">
      <summary>
        {items.find((i) => i.key === current)?.label ?? name} <Icon name="chevronDown" size={15} />
      </summary>
      <ul>
        <li>
          <a href={all.href} aria-current={!current ? "page" : undefined}>
            {all.label}
          </a>
        </li>
        {items.map((i) => (
          <li key={i.key}>
            <a href={i.href} aria-current={i.key === current ? "page" : undefined}>
              {i.label}
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}

function facts(t: ListedTrip): string[] {
  const who = [t.adultos != null && `${t.adultos} adulto${t.adultos === 1 ? "" : "s"}`, t.criancas ? `${t.criancas} criança${t.criancas > 1 ? "s" : ""}` : null].filter(Boolean).join(", ");
  return [
    t.dias && `${t.dias} dias`,
    who,
    monthLabel(t.mes),
    t.orcamento && BUDGET_LABEL[t.orcamento],
    t.categoria,
    t.ocasiao,
    t.origem_uf && (t.origem_uf === "ex" ? "do exterior" : `de ${t.origem_uf.toUpperCase()}`),
  ].filter((x): x is string => !!x);
}

function ActionPills({ t, swapped = false }: { t: ListedTrip; swapped?: boolean }) {
  return (
    <>
      {t.versoes > 1 && <span className="adm-pill">{t.versoes} versões</span>}
      {t.pdf_at && (
        <span className="adm-pill" data-tone="verde">
          <Icon name="download" size={13} /> Baixou o PDF
        </span>
      )}
      {t.shared_at && (
        <span className="adm-pill" data-tone="verde">
          <Icon name="share" size={13} /> Enviou
        </span>
      )}
      {t.saved_at && (
        <span className="adm-pill" data-tone="verde">
          <Icon name="bookmark" size={13} /> Salvou
        </span>
      )}
      {t.personalized_at && (
        <span className="adm-pill" data-tone="azul">
          <Icon name="sparkles" size={13} /> Personalizou
        </span>
      )}
      {swapped && (
        <span className="adm-pill" data-tone="azul">
          <Icon name="sliders" size={13} /> Trocou parada
        </span>
      )}
      {t.booked_at && (
        <span className="adm-pill" data-tone="laranja">
          <Icon name="ticket" size={13} /> Clicou em reserva
        </span>
      )}
      {t.rating && (
        <span className="adm-pill" data-tone="azul">
          <Icon name="star" size={13} /> Nota {t.rating}
        </span>
      )}
    </>
  );
}

type Query = { periodo?: string; de?: string; ate?: string; destino?: string; via?: string; acao?: string; ver?: string; pessoa?: string; p?: string };

export default async function Roteiros({ searchParams }: { searchParams: Promise<Query> }) {
  const env = await requireAdmin();
  const q = await searchParams;
  const now = new Date();
  const period = parsePeriod(q, now, "90d");
  const destino = (DESTINATION_IDS as readonly string[]).includes(q.destino ?? "") ? q.destino : undefined;
  const via = q.via && /^[a-z0-9._-]{1,40}$/.test(q.via) ? q.via : undefined;
  const person = q.pessoa && TRIP_ID.test(q.pessoa) ? q.pessoa : undefined;
  const action = ACTIONS.find((a) => a.key === (q.acao === "1" ? "baixou" : q.acao));
  const byPerson = q.ver === "pessoas" && !person;
  const every: TripFilter = { from: period.from, to: period.to, ...(destino ? { destino } : {}), ...(via ? { via } : {}), ...(person ? { person } : {}) };
  const f: TripFilter = { ...every, ...action?.filter };
  const params = { ...periodParams(period), destino, via, acao: action?.key, ver: byPerson ? "pessoas" : undefined, pessoa: person };
  const base = "/admin/roteiros";

  const db = env.DB;
  const [overall, narrowed, counts, vias] = db ? await Promise.all([tripTotals(db, every), action ? tripTotals(db, f) : null, tripsPerDay(db, f), tripVias(db, f)]) : [null, null, new Map<string, { roteiros: number; pessoas: number }>(), [] as string[]];
  // The cards on top keep the whole period; the chips narrow only the list.
  const totals = narrowed ?? overall;
  const listed = totals?.roteiros ?? 0;
  // "Por pessoa" lists each itinerary without a visitor code on its own row.
  const rows = (totals?.pessoas ?? 0) + (totals?.semCodigo ?? 0);
  const pages = pageCount(byPerson ? rows : listed, byPerson ? PEOPLE_PAGE : PAGE);
  const page = parsePage(q.p, pages);
  const shown = db && !byPerson ? await listTrips(db, f, { limit: PAGE, offset: (page - 1) * PAGE }) : [];
  const people = db && byPerson ? await listPeople(db, f, { limit: PEOPLE_PAGE, offset: (page - 1) * PEOPLE_PAGE }) : [];
  const href = (p: number) => pageHref(base, params, "p", p, "#lista");
  const personHref = (code: string) => filterHref(base, { ...params, ver: undefined }, { pessoa: code }, "#lista");
  const byDay: { day: string; trips: ListedTrip[] }[] = [];
  for (const t of shown) {
    const day = brDay(t.created_hour);
    if (byDay.at(-1)?.day !== day) byDay.push({ day, trips: [] });
    byDay.at(-1)!.trips.push(t);
  }
  const swapped = db ? await swappedTrips(db, shown) : new Set<string>();
  const hidden = { destino, via, ver: byPerson ? "pessoas" : undefined, acao: action?.key, pessoa: person };
  const today = brDay(now.toISOString().slice(0, 13));
  const go = (change: Record<string, string | undefined>) => filterHref(base, params, change, "#lista");

  return (
    <>
      <AdminHeader current="roteiros" />
      <main className="adm-main adm-main-wide adm-jn">
        <div className="adm-jn-head">
          <h1 className="adm-h1">Roteiros criados</h1>
          <PeriodFilter base={base} period={period} params={params} destino={destino} via={via} hidden={hidden} datesOnly />
        </div>
        <AutoRefresh live={isLive(period)} />

        {person && (
          <p className="adm-msg" data-k="info">
            <Icon name="users" size={16} /> Só os roteiros da pessoa <strong>{person.slice(0, 4).toUpperCase()}</strong> no período.{" "}
            <a href={filterHref(base, params, { pessoa: undefined }, "#lista")}>Ver todas as pessoas</a> · <a href={`/admin/jornada?v=${person}`}>Ver a jornada</a>
          </p>
        )}

        {overall && (
          <div className="adm-rt-kpis">
            <Kpi icon="route" label={overall.roteiros === 1 ? "roteiro criado" : "roteiros criados"} value={overall.roteiros} />
            <Kpi icon="users" label={overall.pessoas === 1 ? "pessoa" : "pessoas"} value={overall.pessoas} />
            <Kpi icon="download" label={overall.keptPessoas === 1 ? "pessoa baixou ou enviou" : "pessoas baixaram ou enviaram"} value={overall.keptPessoas} />
            <Kpi icon="ticket" label={overall.bookedPessoas === 1 ? "pessoa clicou em reserva" : "pessoas clicaram em reserva"} value={overall.bookedPessoas} />
          </div>
        )}

        <div className="adm-rt-tools" id="lista">
          <nav className="adm-filter" aria-label="O que fizeram com o roteiro">
            <a href={go({ acao: undefined })} aria-current={!action ? "page" : undefined}>
              Todos
            </a>
            {ACTIONS.map((a) => (
              <a key={a.key} href={go({ acao: a.key })} aria-current={action?.key === a.key ? "page" : undefined}>
                {a.label}
              </a>
            ))}
          </nav>
          <div className="adm-rt-menus">
            <Menu name="Destino" all={{ label: "Todos os destinos", href: go({ destino: undefined }) }} current={destino} items={DESTINATION_IDS.map((id) => ({ key: id, label: destName(id), href: go({ destino: id }) }))} />
            <Menu
              name="Origem"
              all={{ label: "Todas as origens", href: go({ via: undefined }) }}
              current={via}
              items={[...new Set([...(via ? [via] : []), ...vias])].map((v) => ({ key: v, label: cap(v), href: go({ via: v }) }))}
            />
            {!person && (
              <a href={go({ ver: byPerson ? undefined : "pessoas" })} aria-current={byPerson ? "true" : undefined}>
                <Icon name={byPerson ? "check" : "users"} size={15} /> Por pessoa
              </a>
            )}
          </div>
        </div>

        <section aria-label={byPerson ? "Pessoas, da mais recente" : "Roteiros, do mais recente"}>
          {action && listed > 0 && (
            <p className="adm-rt-showing">
              Mostrando {num(listed)} de {num(overall?.roteiros ?? 0)} roteiros
            </p>
          )}
          {!listed ? (
            <p className="adm-jn-card adm-empty">
              <Icon name="inbox" size={20} /> Nenhum roteiro com esses filtros. O registro individual começou em 18/12/2026 e cada roteiro fica 12 meses.
            </p>
          ) : byPerson ? (
            <ul className="adm-people adm-jn-card">
              {people.map((p) => {
                const tag = p.coded ? p.pessoa.slice(0, 4).toUpperCase() : null;
                const dests = p.destinos.split(",").map(destName);
                return (
                  <li key={p.pessoa}>
                    <div className="adm-people-head">
                      <strong>
                        {tag ? (
                          <a className="adm-person" href={personHref(p.pessoa)}>
                            <Icon name="users" size={13} /> {tag}
                          </a>
                        ) : (
                          <span className="adm-person" data-none>
                            sem código
                          </span>
                        )}{" "}
                        {p.roteiros} roteiro{p.roteiros === 1 ? "" : "s"}
                        {p.dias > 1 && <span className="adm-meta"> em {p.dias} dias</span>}
                      </strong>
                      <span className="adm-meta">{`${dayOf(p.last)}, ${timeAt(p.last, p.last_min)}`}</span>
                    </div>
                    <p className="adm-meta">
                      {dests.join(", ")} · via {p.vias.split(",").join(", ")}
                    </p>
                    <p className="adm-pills">
                      {p.kept > 0 && (
                        <span className="adm-pill" data-tone="verde">
                          <Icon name="file" size={13} /> {p.kept === p.roteiros ? "todos" : `${p.kept} de ${p.roteiros}`} com PDF ou compart.
                        </span>
                      )}
                      {p.personalized > 0 && (
                        <span className="adm-pill" data-tone="azul">
                          <Icon name="sparkles" size={13} /> personalizou
                        </span>
                      )}
                      {p.booked > 0 && (
                        <span className="adm-pill" data-tone="laranja">
                          <Icon name="ticket" size={13} /> reserva
                        </span>
                      )}
                    </p>
                    {p.coded > 0 && (
                      <p>
                        <a className="adm-link" href={`/admin/jornada?v=${p.pessoa}`}>
                          Ver a jornada passo a passo
                        </a>
                      </p>
                    )}
                    <ol className="adm-person-trips">
                      {p.trips.map((t) => (
                        <li key={t.id}>
                          <span className="adm-person-when">
                            {dayOf(t.created_hour)} {timeAt(t.created_hour, t.created_min)}
                          </span>
                          <span>
                            <strong>{destName(t.destino)}</strong> <span className="adm-meta">{facts(t).slice(0, 3).join(" · ")}</span>
                          </span>
                          <span className="adm-pills">
                            <ActionPills t={t} />
                          </span>
                        </li>
                      ))}
                    </ol>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="adm-rt-card">
              <table className="adm-rt-table" role="table">
                <thead role="rowgroup">
                  <tr role="row">
                    <th scope="col" role="columnheader">Hora</th>
                    <th scope="col" role="columnheader">Destino</th>
                    <th scope="col" role="columnheader">Duração</th>
                    <th scope="col" role="columnheader">Quem vai</th>
                    <th scope="col" role="columnheader">Mês</th>
                    <th scope="col" role="columnheader">Orçamento</th>
                    <th scope="col" role="columnheader">Origem</th>
                    <th scope="col" role="columnheader">O que fez</th>
                    <th scope="col" role="columnheader">
                      <span className="adm-sr">Jornada</span>
                    </th>
                  </tr>
                </thead>
                {byDay.map(({ day, trips }) => {
                  const c = counts.get(day);
                  return (
                    <tbody key={day} role="rowgroup">
                      <tr className="adm-rt-day" role="row">
                        <th colSpan={9} scope="rowgroup" role="rowheader">
                          {dayTitle(day, today)}
                          {c && (
                            <small>
                              {num(c.roteiros)} roteiro{c.roteiros === 1 ? "" : "s"} de {num(c.pessoas)} pessoa{c.pessoas === 1 ? "" : "s"}
                            </small>
                          )}
                        </th>
                      </tr>
                      {trips.map((t) => {
                        const who = whoOf(t);
                        const month = monthLabel(t.mes);
                        const budget = t.orcamento ? BUDGET_LABEL[t.orcamento] : null;
                        const did = !!(t.pdf_at || t.shared_at || t.saved_at || t.personalized_at || t.booked_at || t.rating || t.versoes > 1 || swapped.has(t.id));
                        return (
                          <tr key={t.id} className="adm-rt-trip" role="row">
                            <td role="cell" className="adm-rt-time">{timeAt(t.created_hour, t.created_min)}</td>
                            <td role="cell" className="adm-rt-dest">
                              <strong>{destName(t.destino)}</strong>
                              {!person && t.person_trips > 1 && (
                                <a href={personHref(t.pessoa)}>
                                  {t.person_pos}º de {t.person_trips} desta pessoa
                                </a>
                              )}
                            </td>
                            <td role="cell" className="adm-rt-days">{t.dias ? `${t.dias} ${t.dias === 1 ? "dia" : "dias"}` : null}</td>
                            <td role="cell" className="adm-rt-fact">{who && <><Icon name="users" size={15} />{who}</>}</td>
                            <td role="cell" className="adm-rt-fact">{month && <><Icon name="calendar" size={15} />{cap(month)}</>}</td>
                            <td role="cell" className="adm-rt-fact">{budget && <><Icon name="target" size={15} />{cap(budget)}</>}</td>
                            <td role="cell" className="adm-rt-via">{channelSentence(t.via)}</td>
                            <td role="cell" className="adm-rt-did">
                              <span className="adm-pills">{did ? <ActionPills t={t} swapped={swapped.has(t.id)} /> : <span className="adm-pill">Só olhou o roteiro</span>}</span>
                            </td>
                            <td role="cell" className="adm-rt-go">
                              {t.visitante && day >= JOURNEY_SINCE && (
                                <a href={`/admin/jornada?v=${t.visitante}`} aria-label={`Ver a jornada: ${destName(t.destino)}, ${timeAt(t.created_hour, t.created_min)}`}>
                                  Ver jornada <Icon name="chevronRight" size={15} />
                                </a>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  );
                })}
              </table>
            </div>
          )}
          <Pager
            page={page}
            pages={pages}
            href={href}
            label={byPerson ? "Páginas de pessoas" : "Páginas de roteiros"}
            total={byPerson ? rows : listed}
            size={byPerson ? PEOPLE_PAGE : PAGE}
          />
        </section>
        <p className="adm-meta adm-pad">
          Um roteiro é uma aba × destino × duração; trocar de versão não conta como novo. Uma pessoa é o mesmo aparelho e navegador, por um código aleatório que troca a cada 30 dias; &ldquo;3º de
          4&rdquo; conta os roteiros dela guardados (12 meses). Datas e horas de Brasília; roteiros anteriores a 24/12/2026 só têm a hora. Sem dado pessoal, só os campos acima.
        </p>
      </main>
    </>
  );
}
