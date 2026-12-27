import { listPeople, listTrips, perPerson, rate, tripsPerDay, tripTotals, tripVias, type ListedTrip, type TripFilter } from "@/admin/metrics";
import { isLive, parsePeriod, periodLabel, periodParams } from "@/admin/period";
import { requireAdmin } from "@/admin/session";
import { TRIP_ID } from "@/app/api/evento/trips";
import { DESTINATION_IDS } from "@/data/destinations";
import { AdminHeader } from "../AdminHeader";
import { AutoRefresh } from "../AutoRefresh";
import { H2, Icon, type IconName } from "../icons";
import { BUDGET_LABEL, destName, hourLabel, monthLabel, num, pct } from "../labels";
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

/** "K3F9": the first 4 characters of the visitor code, enough to tell people apart on one screen. */
const personTag = (t: { visitante: string | null }) => (t.visitante ? t.visitante.slice(0, 4).toUpperCase() : null);
const ord = (n: number) => `${n}º`;

function Kpi({ icon, label, value, note }: { icon: IconName; label: string; value: string; note?: string | undefined }) {
  return (
    <div className="adm-kpi">
      <span className="adm-goal-label">
        <Icon name={icon} size={16} /> {label}
      </span>
      <strong>{value}</strong>
      {note && <span className="adm-meta">{note}</span>}
    </div>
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

function ActionPills({ t }: { t: ListedTrip }) {
  return (
    <>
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
      {t.personalized_at && (
        <span className="adm-pill" data-tone="azul">
          <Icon name="sparkles" size={13} /> personalizou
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
    </>
  );
}

/** The person badge of a trip: links to that person's itineraries; "3º de 4" when they built more than one. */
function PersonBadge({ t, href }: { t: ListedTrip; href: (person: string) => string }) {
  const tag = personTag(t);
  if (!tag)
    return (
      <span className="adm-person" data-none title="Roteiro de antes do código de pessoa (ou navegador sem armazenamento)">
        sem código
      </span>
    );
  return (
    <a
      className="adm-person"
      href={href(t.pessoa)}
      aria-label={`Pessoa ${tag}, ${t.person_pos}º roteiro de ${t.person_trips} guardados: ver todos`}
      title="Pessoa (mesmo navegador, 30 dias): ver os roteiros dela"
    >
      <Icon name="users" size={13} /> {tag}
      {t.person_trips > 1 && (
        <span className="adm-person-n">
          {ord(t.person_pos)} de {t.person_trips}
        </span>
      )}
    </a>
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
  const kept = q.acao === "1";
  const byPerson = q.ver === "pessoas" && !person;
  const f: TripFilter = { from: period.from, to: period.to, ...(destino ? { destino } : {}), ...(via ? { via } : {}), ...(person ? { person } : {}), ...(kept ? { kept } : {}) };
  const params = { ...periodParams(period), destino, via, acao: kept ? "1" : undefined, ver: byPerson ? "pessoas" : undefined, pessoa: person };
  const base = "/admin/roteiros";

  const db = env.DB;
  const [totals, counts, vias] = db ? await Promise.all([tripTotals(db, f), tripsPerDay(db, f), tripVias(db, f)]) : [null, new Map<string, { roteiros: number; pessoas: number }>(), [] as string[]];
  const listed = totals?.roteiros ?? 0;
  // "Por pessoa" lists each itinerary without a visitor code on its own row.
  const rows = (totals?.pessoas ?? 0) + (totals?.semCodigo ?? 0);
  const pages = pageCount(byPerson ? rows : listed, byPerson ? PEOPLE_PAGE : PAGE);
  const page = parsePage(q.p, pages);
  const shown = db && !byPerson ? await listTrips(db, f, { limit: PAGE, offset: (page - 1) * PAGE }) : [];
  const people = db && byPerson ? await listPeople(db, f, { limit: PEOPLE_PAGE, offset: (page - 1) * PEOPLE_PAGE }) : [];
  const href = (p: number) => pageHref(base, params, "p", p, "#lista");
  const personHref = (code: string) => filterHref(base, { ...params, ver: undefined }, { pessoa: code }, "#lista");
  const share = (n: number, of = listed) => (of ? pct(n / of) : undefined);
  const per = (totals && perPerson(totals)?.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })) ?? "–";
  const hidden = { ver: byPerson ? "pessoas" : undefined, acao: kept ? "1" : undefined, pessoa: person };

  return (
    <>
      <AdminHeader current="roteiros" />
      <main className="adm-main adm-main-wide">
        <h1 className="adm-h1">
          <Icon name="route" size={24} /> Roteiros criados
        </h1>
        <AutoRefresh live={isLive(period)} />
        <p>
          <a className="adm-link" href="/admin/jornada">
            <Icon name="users" size={15} /> Jornadas: o passo a passo de cada pessoa (30 dias)
          </a>
        </p>

        <PeriodFilter base={base} period={period} params={params} destino={destino} vias={vias} via={via} hidden={hidden} />

        {person && (
          <p className="adm-msg" data-k="info">
            <Icon name="users" size={16} /> Só os roteiros da pessoa <strong>{person.slice(0, 4).toUpperCase()}</strong> no período.{" "}
            <a href={filterHref(base, params, { pessoa: undefined }, "#lista")}>Ver todas as pessoas</a> · <a href={`/admin/jornada?v=${person}`}>Ver a jornada</a>
          </p>
        )}

        {totals && (
          <section className="adm-card">
            <H2 icon="calendar">
              {periodLabel(period)}
              <span className="adm-h2-note">
                <a href={filterHref("/admin/metricas", { ...periodParams(period), destino }, {})}>ver o gráfico em Métricas</a>
              </span>
            </H2>
            <div className="adm-kpis adm-kpis-compact">
              <Kpi icon="route" label="Roteiros" value={num(totals.roteiros)} />
              <Kpi icon="users" label="Pessoas" value={num(totals.pessoas)} note={`${per} roteiro${per === "1,0" ? "" : "s"} por pessoa${totals.semCodigo ? ` · ${num(totals.semCodigo)} sem código, à parte` : ""}`} />
              <Kpi icon="users" label="Voltaram outro dia" value={num(totals.voltaram)} note={share(totals.voltaram, totals.pessoas) && `${share(totals.voltaram, totals.pessoas)} das pessoas`} />
              <Kpi icon="file" label="Baixaram o PDF" value={num(totals.pdf)} note={share(totals.pdf)} />
              <Kpi icon="share" label="Compartilharam" value={num(totals.shared)} note={share(totals.shared)} />
              <Kpi icon="file" label="Pessoas com PDF ou compart." value={num(totals.keptPessoas)} note={pct(rate(totals.keptPessoas, totals.pessoas))} />
              <Kpi icon="sparkles" label="Abriram o Personalizar" value={num(totals.personalized)} note={share(totals.personalized) && `${share(totals.personalized)} · ${num(totals.personalizedPessoas)} pess.`} />
              <Kpi icon="bookmark" label="Salvaram" value={num(totals.saved)} note={share(totals.saved) && `${share(totals.saved)} · clique em salvar`} />
              <Kpi icon="ticket" label="Clicaram em reserva" value={num(totals.booked)} note={share(totals.booked)} />
              <Kpi icon="star" label="Avaliaram" value={num(totals.rated)} note={share(totals.rated)} />
            </div>
          </section>
        )}

        <div className="adm-toolbar" id="lista">
          {!person && (
            <nav className="adm-seg" aria-label="Como listar">
              <a href={filterHref(base, params, { ver: undefined }, "#lista")} aria-current={!byPerson ? "page" : undefined}>
                <Icon name="clock" size={15} /> Cada roteiro
              </a>
              <a href={filterHref(base, params, { ver: "pessoas" }, "#lista")} aria-current={byPerson ? "page" : undefined}>
                <Icon name="users" size={15} /> Por pessoa
              </a>
            </nav>
          )}
          <a className="adm-toggle" href={filterHref(base, params, { acao: kept ? undefined : "1" }, "#lista")} aria-pressed={kept}>
            <Icon name={kept ? "check" : "file"} size={15} /> Só com PDF ou compartilhamento
          </a>
        </div>

        <section className="adm-card">
          <H2 icon={byPerson ? "users" : "clock"}>
            {byPerson ? "Pessoas, da mais recente" : "Mais recentes"}
            {listed > 0 && <span className="adm-h2-note">{byPerson ? `${num(totals!.pessoas)} pessoas · ${num(listed)} roteiros${totals!.semCodigo ? ` (${num(totals!.semCodigo)} sem código)` : ""}` : `${num(listed)} no total`}</span>}
          </H2>
          {!listed ? (
            <p className="adm-empty">
              <Icon name="inbox" size={20} /> Nenhum roteiro com esses filtros. O registro individual começou em 18/12/2026 e cada roteiro fica 90 dias.
            </p>
          ) : byPerson ? (
            <ul className="adm-people">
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
            <ul className="adm-trips">
              {shown.map((t, i) => {
                const day = dayOf(t.created_hour);
                const head = i === 0 || dayOf(shown[i - 1]!.created_hour) !== day;
                const c = counts.get(brDay(t.created_hour));
                return (
                  <li key={t.id}>
                    {head && (
                      <p className="adm-day">
                        {day} · {num(c?.roteiros ?? 0)} roteiro
                        {c?.roteiros === 1 ? "" : "s"} de {num(c?.pessoas ?? 0)} pessoa{c?.pessoas === 1 ? "" : "s"}
                      </p>
                    )}
                    <div className="adm-trip-head">
                      <strong>
                        <Icon name="pin" size={16} /> {destName(t.destino)}
                      </strong>
                      <span className="adm-trip-side">
                        <PersonBadge t={t} href={personHref} />
                        <span className="adm-meta">{timeAt(t.created_hour, t.created_min)}</span>
                      </span>
                    </div>
                    <p className="adm-meta">{facts(t).join(" · ")}</p>
                    <p className="adm-pills">
                      <a className="adm-pill" href={filterHref(base, params, { via: t.via }, "#lista")}>
                        via {t.via}
                      </a>
                      <ActionPills t={t} />
                    </p>
                  </li>
                );
              })}
            </ul>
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
          4&rdquo; conta os roteiros dela guardados (90 dias). Datas e horas de Brasília; roteiros anteriores a 24/12/2026 só têm a hora. Sem dado pessoal, só os campos acima.
        </p>
      </main>
    </>
  );
}
