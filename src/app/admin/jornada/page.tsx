import { countJourneyStages, firstAndLast, journeyLines, journeyVia, listJourneyPeople, loadJourney, loadJourneys, PEOPLE_PAGE, slotsInPortuguese, type JourneyEventRow, type JourneyPerson, type Stage } from "@/admin/journey";
import { actions, activeMs, channelLabel, chosenSuggestion, durationLabel, moments, outcome, quizAnswers, READ_LABEL, reading, readingSentence, STAGE_LABEL, stagesSeen, tripFacts, type Moment } from "@/admin/journey-view";
import { addDays, hourRange, parsePeriod, periodLabel, periodParams } from "@/admin/period";
import { requireAdmin } from "@/admin/session";
import { TRIP_ID } from "@/app/api/evento/trips";
import { JOURNEY_DAYS } from "@/app/api/jornada/journey";
import { DESTINATION_IDS } from "@/data/destinations";
import { AdminHeader } from "../AdminHeader";
import { Icon } from "../icons";
import { Pager } from "../Pager";
import { pageCount, pageHref, parsePage } from "../pager";
import { filterHref, PeriodFilter, type FilterParams } from "../PeriodFilter";

export const dynamic = "force-dynamic";

const BASE = "/admin/jornada";
const TZ = { timeZone: "America/Sao_Paulo" } as const;
const TIME = new Intl.DateTimeFormat("pt-BR", { ...TZ, hour: "2-digit", minute: "2-digit", second: "2-digit" });
const HOUR = new Intl.DateTimeFormat("pt-BR", { ...TZ, hour: "2-digit", minute: "2-digit" });
const DATE = new Intl.DateTimeFormat("pt-BR", { ...TZ, day: "2-digit", month: "2-digit" });
const WEEKDAY = new Intl.DateTimeFormat("pt-BR", { ...TZ, weekday: "long" });
const ISO_DAY = new Intl.DateTimeFormat("en-CA", { ...TZ, year: "numeric", month: "2-digit", day: "2-digit" });
const time = (iso: string) => TIME.format(new Date(iso));
const day = (iso: string) => `${DATE.format(new Date(iso))} às ${HOUR.format(new Date(iso))}`;
const localDay = (iso: string | Date) => ISO_DAY.format(new Date(iso));
const people = (n: number) => (n === 1 ? "1 pessoa" : `${n} pessoas`);

function dayTitle(iso: string, today: string): string {
  const d = localDay(iso);
  if (d === today) return "Hoje";
  if (d === addDays(today, -1)) return "Ontem";
  const w = WEEKDAY.format(new Date(iso)).replace("-feira", "");
  return `${w.charAt(0).toUpperCase()}${w.slice(1)}, ${DATE.format(new Date(iso))}`;
}

/** The five squares: how far the person went. The words beside them say the same thing. */
/** `seen`: only the stages this person went through (a shared link skips the form and the quiz). */
function Dots({ stage, seen }: { stage: number; seen?: Set<Stage> }) {
  return (
    <span className="adm-jn-dots" aria-hidden>
      {([1, 2, 3, 4, 5] as Stage[]).map((i) => (
        <i key={i} data-on={(seen ? seen.has(i) : i <= stage) || undefined} />
      ))}
    </span>
  );
}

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

const TRACK: [Stage, string][] = [[1, "Formulário"], [2, "Quiz"], [3, "Sugestões"], [4, "Roteiro"], [5, "Baixou ou enviou"]];

function Track({ rows }: { rows: JourneyEventRow[] }) {
  const seen = stagesSeen(rows);
  return (
    <ol className="adm-jn-track">
      {TRACK.map(([stage, label]) => (
        <li key={stage} data-on={seen.has(stage) || undefined}>
          <span aria-hidden>{seen.has(stage) && <Icon name="check" size={16} />}</span>
          {label}
          <span className="adm-sr">{seen.has(stage) ? ": passou" : ": não passou"}</span>
        </li>
      ))}
    </ol>
  );
}

function InsideTrip({ rows }: { rows: JourneyEventRow[] }) {
  const read = reading(rows);
  if (!read) return null;
  const did = actions(rows);
  return (
    <section className="adm-jn-card">
      <h3>O que fez dentro do roteiro</h3>
      <p className="adm-jn-sub">{readingSentence(read)}</p>
      <div className="adm-jn-two">
        <div>
          <h4>Quanto leu de cada dia</h4>
          <ul className="adm-jn-read">
            {read.days.map((d) => (
              <li key={d.day}>
                <strong>Dia {d.day}</strong>
                <span className="adm-jn-bar" data-fill={d.state} aria-hidden />
                <span>{READ_LABEL[d.state]}</span>
              </li>
            ))}
            <li>
              <strong>Fim</strong>
              <span className="adm-jn-bar" data-fill={read.end === "chegou" ? "leu" : "nao"} aria-hidden />
              <span>{read.end === "chegou" ? "chegou" : read.end === "nao" ? "não chegou" : "sem registro"}</span>
            </li>
          </ul>
          {read.old && <p className="adm-jn-note">Visita anterior ao registro de leitura: só dá para saber que o dia apareceu na tela.</p>}
        </div>
        <div>
          <h4>O que mudou e clicou</h4>
          {did.length ? (
            <ul className="adm-jn-did">
              {did.map((a) => (
                <li key={a.id}>
                  <span className="adm-jn-ic" data-tone={a.tone} aria-hidden>
                    <Icon name={a.icon} size={18} />
                  </span>
                  <span>
                    <small>{a.label}</small>
                    {a.from && <>{a.from} → </>}
                    <strong>{a.text}</strong>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="adm-jn-sub">Só olhou: não trocou nada, não baixou e não clicou em reserva nem em ingresso.</p>
          )}
        </div>
      </div>
    </section>
  );
}

function Quiz({ rows }: { rows: JourneyEventRow[] }) {
  const asked = quizAnswers(rows);
  const seen = stagesSeen(rows);
  // A shared link opens the itinerary with the sender's answers: this person answered nothing.
  if (!asked.length || (!seen.has(2) && !seen.has(3))) return null;
  const picked = chosenSuggestion(rows);
  return (
    <section className="adm-jn-card">
      <h3>O que escolheu no quiz</h3>
      {asked.some((a) => !a.note) && <p className="adm-jn-sub">Em azul, a resposta da pessoa.</p>}
      <div className="adm-jn-quiz">
        {asked.map((a) => (
          <div key={a.key}>
            <h4>{a.title}</h4>
            {!a.note && (
              <ul className="adm-jn-chips">
                {a.options.map((o) => (
                  <li key={o.value} data-on={o.chosen || undefined}>
                    <span aria-hidden>{o.emoji}</span> {o.label}
                    {o.chosen && <span className="adm-sr"> (escolhida)</span>}
                  </li>
                ))}
              </ul>
            )}
            {a.note && <p className="adm-jn-note">{a.note}</p>}
          </div>
        ))}
      </div>
      {seen.has(3) && (
        <div className="adm-jn-picked">
          <h4>Qual sugestão abriu</h4>
          <ul>
            {[1, 2, 3].map((n) => (
              <li key={n} data-on={picked === n || undefined}>
                {picked === n && <Icon name="check" size={15} />} {n}ª{picked === n && <span className="adm-sr"> (aberta)</span>}
              </li>
            ))}
          </ul>
          {!picked && <span className="adm-jn-note">Nenhuma</span>}
        </div>
      )}
    </section>
  );
}

function MomentCard({ m }: { m: Moment }) {
  const lines = journeyLines(m.rows);
  return (
    <li>
      <span className="adm-jn-ic" data-tone={m.rows.length ? "azul" : "cinza"} aria-hidden>
        <Icon name={m.icon} size={19} />
      </span>
      <div>
        <h4>{m.title}</h4>
        <small>{m.rows.length ? durationLabel(m.ms) : "não passou"}</small>
        <span className="adm-jn-bar" aria-hidden>
          <i style={{ width: `${Math.round(m.share * 100)}%` }} />
        </span>
        <p>{m.text}</p>
        {lines.length > 0 && (
          <details>
            <summary>{lines.length === 1 ? "Ver 1 registro" : `Ver ${lines.length} registros`}</summary>
            <ol className="adm-jn-lines">
              {lines.map((l) => (
                <li key={l.id}>
                  <span className="adm-jn-time">{time(l.at)}</span>
                  <span className="adm-jn-text">
                    {l.text}
                    {l.changes.length > 0 && <span className="adm-jn-changes">{l.changes.join(" · ")}</span>}
                  </span>
                </li>
              ))}
            </ol>
          </details>
        )}
      </div>
    </li>
  );
}

function Person({ rows, via, outside, allHref }: { rows: JourneyEventRow[]; via: string | null; outside: number; allHref: string }) {
  if (!rows.length)
    return (
      <p className="adm-empty">
        Nada desta pessoa neste período. {outside > 0 ? <a href={allHref}>Ver a jornada inteira</a> : `Os registros duram ${JOURNEY_DAYS} dias.`}
      </p>
    );
  const trip = tripFacts(rows);
  const trips = firstAndLast(rows);
  const from = channelLabel(rows, via);
  const facts: [string, string][] = trip.who || trip.from ? [["Saindo de", trip.from ?? "Não registrado"], ["Quem vai", trip.who ?? "Não registrado"], ["Quando", trip.when ?? "Não registrado"], ["Orçamento", trip.budget ?? "Não registrado"]] : [];
  return (
    <>
      <section className="adm-jn-card adm-jn-hero">
        <div>
          <h2>{trip.place ? `Viagem para ${trip.place}` : "Sem destino ainda"}</h2>
          <p className="adm-jn-sub">{[day(rows[0]!.at), durationLabel(activeMs(rows)), from].filter(Boolean).join(", ")}</p>
        </div>
        <Track rows={rows} />
      </section>
      {outside > 0 && (
        <p className="adm-jn-note">
          Só o período escolhido. <a href={allHref}>{outside === 1 ? "Ver também 1 registro de outra data" : `Ver também ${outside} registros de outras datas`}</a>
        </p>
      )}
      {facts.length > 0 && (
        <dl className="adm-jn-facts">
          {facts.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      )}
      <InsideTrip rows={rows} />
      <Quiz rows={rows} />
      <section className="adm-jn-card">
        <h3>O caminho, em 4 momentos</h3>
        <p className="adm-jn-sub">A barra mostra quanto do tempo cada um levou.</p>
        <ol className="adm-jn-moments">
          {moments(rows).map((m) => (
            <MomentCard key={m.title} m={m} />
          ))}
        </ol>
      </section>
      {trips.first && (
        <details className="adm-jn-card adm-jn-trips">
          <summary>{trips.last ? "Ver o roteiro inicial e o final" : "Ver o roteiro que apareceu"}</summary>
          <div className="adm-jn-two">
            <TripCard title={trips.last ? "Roteiro inicial" : "Roteiro"} item={trips.first} />
            {trips.last && <TripCard title="Roteiro final" item={trips.last} />}
          </div>
        </details>
      )}
    </>
  );
}

function PersonLink({ p, rows, href, current }: { p: JourneyPerson; rows: JourneyEventRow[]; href: string; current: boolean }) {
  const trip = tripFacts(rows);
  const end = outcome(rows, p.stage);
  return (
    <li>
      <a href={href} aria-current={current ? "true" : undefined}>
        <span>
          <strong data-none={!trip.place || undefined}>{trip.place ?? "Sem destino ainda"}</strong>
          <small>{[trip.party, HOUR.format(new Date(p.last)), `durou ${durationLabel(activeMs(rows))}`].filter(Boolean).join(", ")}</small>
        </span>
        <span>
          <Dots stage={p.stage} seen={stagesSeen(rows)} />
          <small data-tone={end.tone}>{end.text}</small>
        </span>
      </a>
    </li>
  );
}

type Query = { v?: string; p?: string; etapa?: string; destino?: string; periodo?: string; de?: string; ate?: string };

export default async function Jornada({ searchParams }: { searchParams: Promise<Query> }) {
  const env = await requireAdmin();
  const q = await searchParams;
  const db = env.DB;
  const now = new Date();
  const period = parsePeriod(q, now, "7d");
  const [start, end] = hourRange(period);
  const destino = q.destino && (DESTINATION_IDS as readonly string[]).includes(q.destino) ? q.destino : undefined;
  const etapa = /^[0-5]$/.test(q.etapa ?? "") ? (Number(q.etapa) as Stage) : undefined;
  const params: FilterParams = { ...periodParams(period), destino, etapa: etapa === undefined ? undefined : String(etapa) };
  const asked = q.v && TRIP_ID.test(q.v) ? q.v : null;
  // A link from Roteiros brings only the person: their whole history, not a period.
  const whole = !!asked && !q.periodo && !q.de;
  const scope = { start, end, destino };

  const header = <AdminHeader current="jornada" />;
  if (!db)
    return (
      <>
        {header}
        <main className="adm-main adm-main-wide adm-jn">
          <h1 className="adm-h1">Jornadas</h1>
          <p className="adm-empty">Sem banco neste ambiente.</p>
        </main>
      </>
    );

  const counts = await countJourneyStages(db, scope);
  const total = etapa === undefined ? counts.slice(1).reduce((a, b) => a + b, 0) : counts[etapa]!;
  const pages = pageCount(total, PEOPLE_PAGE);
  const page = parsePage(q.p, pages);
  const list = await listJourneyPeople(db, { ...scope, stage: etapa, started: true, limit: PEOPLE_PAGE, offset: (page - 1) * PEOPLE_PAGE });
  const shown = asked ?? list[0]?.visitor ?? null;
  const [events, history, via] = await Promise.all([
    loadJourneys(db, list.map((p) => p.visitor), { start, end }),
    shown ? loadJourney(db, shown) : [],
    shown ? journeyVia(db, shown) : null,
  ]);
  const rows = whole ? history : history.filter((r) => r.at >= start && r.at < end);
  const today = localDay(now);
  const groups: { title: string; people: JourneyPerson[] }[] = [];
  for (const p of list) {
    const title = dayTitle(p.last, today);
    if (groups.at(-1)?.title !== title) groups.push({ title, people: [] });
    groups.at(-1)!.people.push(p);
  }
  const personHref = (v: string) => pageHref(BASE, { ...params, v }, "p", page);
  const stageHref = (n: Stage) => filterHref(BASE, params, { etapa: etapa === n ? undefined : String(n) });

  return (
    <>
      {header}
      <main className="adm-main adm-main-wide adm-jn" data-person={asked ? "" : undefined}>
        <div className="adm-jn-head">
          <h1 className="adm-h1">Jornadas</h1>
          <PeriodFilter base={BASE} period={period} params={params} destino={destino} hidden={{ etapa: params.etapa }} />
        </div>
        <div className="adm-jn-split">
          <div className="adm-jn-side">
            <section className="adm-jn-card adm-jn-stages">
              <h2>Onde cada pessoa parou</h2>
              <p className="adm-jn-sub">Toque numa linha para filtrar a lista.</p>
              <ul>
                {([1, 2, 3, 4, 5] as const).map((n) => (
                  <li key={n}>
                    <a href={stageHref(n)} aria-current={etapa === n ? "true" : undefined}>
                      <Dots stage={n} />
                      <span>{STAGE_LABEL[n]}</span>
                      <strong>{counts[n]}</strong>
                    </a>
                  </li>
                ))}
              </ul>
              {counts[0]! > 0 && (
                <a className="adm-jn-only" href={stageHref(0)} aria-current={etapa === 0 ? "true" : undefined}>
                  Outras {people(counts[0]!)} só {counts[0] === 1 ? "olhou" : "olharam"} o site
                </a>
              )}
            </section>
            {etapa !== undefined && (
              <p className="adm-jn-filter">
                {STAGE_LABEL[etapa]}: {people(total)}. <a href={filterHref(BASE, params, { etapa: undefined })}>Mostrar todas</a>
              </p>
            )}
            {!list.length && <p className="adm-empty">Ninguém começou a montar roteiro neste período ({periodLabel(period)}).</p>}
            {groups.map((g) => (
              <section key={g.title} className="adm-jn-group">
                <h2>{g.title}</h2>
                <ul className="adm-jn-card">
                  {g.people.map((p) => (
                    <PersonLink key={p.visitor} p={p} rows={events.get(p.visitor) ?? []} href={personHref(p.visitor)} current={p.visitor === shown} />
                  ))}
                </ul>
              </section>
            ))}
            <Pager page={page} pages={pages} href={(n: number) => pageHref(BASE, params, "p", n)} label="Páginas de pessoas" total={total} size={PEOPLE_PAGE} />
            <p className="adm-jn-note">Anônimo: o código do aparelho muda a cada 30 dias e tudo é apagado em {JOURNEY_DAYS === 365 ? "12 meses" : `${JOURNEY_DAYS} dias`}. Gestante nunca é gravado.</p>
          </div>
          {shown && (
            <div className="adm-jn-person">
              <a className="adm-jn-back" href={pageHref(BASE, params, "p", page)}>
                <Icon name="chevronLeft" size={16} /> Jornadas
              </a>
              <Person rows={rows} via={via} outside={history.length - rows.length} allHref={`${BASE}?v=${shown}`} />
            </div>
          )}
        </div>
      </main>
    </>
  );
}
