import type { ReactNode } from "react";
import { bookingSummary, type BookingLine } from "@/admin/booking-summary";
import { GOALS, rate, SMALL_N, type BookingSegment, type TicketRow, type TripTotals } from "@/admin/metrics";
import { periodParams, type Period } from "@/admin/period";
import { JOURNEY_SINCE, type ReachStep, type Usage } from "@/admin/usage";
import { TICKET_SIGHTS } from "@/prototype/ticket-list";
import { Icon } from "../icons";
import { dayLabel, destName, num, pct, placeLabel } from "../labels";
import { filterHref } from "../PeriodFilter";

const GOAL_RATING = 4.5;
const STEP_NAME: Record<ReachStep["key"], string> = { formulario: "Abriram o formulário", quiz: "Começaram o quiz", sugestoes: "Viram as sugestões", roteiro: "Abriram o roteiro" };
const LINE_NAME: Record<BookingLine["key"], string> = { hospedagem: "Hospedagem", ingressos: "Ingressos", passagem: "Passagem", carro: "Carro", passeio: "Passeios", outros: "Seguro e chip" };
const people = (n: number) => `${num(n)} ${n === 1 ? "pessoa" : "pessoas"}`;
const width = (part: number, whole: number) => ({ width: `${whole ? Math.min(100, (part / whole) * 100) : 0}%` });

function Bar({ value, max }: { value: number; max: number }) {
  return (
    <span className="adm-jn-bar" aria-hidden>
      <i style={width(value, max)} />
    </span>
  );
}

function Row({ label, value, max, href, children }: { label: ReactNode; value: number; max: number; href?: string; children?: ReactNode }) {
  return (
    <li>
      <div className="adm-mt-row">
        <span>{href ? <a href={href}>{label}</a> : label}</span>
        <Bar value={value} max={max} />
        <strong>{num(value)}</strong>
      </div>
      {children}
    </li>
  );
}

function Verdict({ value, goal, n, few }: { value: number | null; goal: number; n: number; few: string }) {
  if (value === null) return null;
  const small = n < SMALL_N;
  const ok = value >= goal;
  return (
    <span className="adm-mt-verdict" data-tone={small || !ok ? "laranja" : "verde"}>
      <Icon name={small ? "hourglass" : ok ? "check" : "alert"} size={15} /> {small ? few : ok ? "no alvo" : "abaixo da meta"}
    </span>
  );
}

/** The top of Métricas (31/12/2026): what matters first, each number with what it is counted over. */
export function Summary({
  usage: u,
  totals: t,
  swapped,
  rating,
  bookings,
  tickets,
  byDestino,
  period,
  destino,
}: {
  usage: Usage;
  totals: TripTotals;
  swapped: number;
  rating: { avg: number | null; n: number };
  bookings: BookingSegment[];
  tickets: TicketRow[];
  byDestino: { destino: string; roteiros: number }[];
  period: Period;
  destino: string | undefined;
}) {
  const reach = rate(u.reached, u.started);
  const keep = rate(t.keptPessoas, t.pessoas);
  const per100 = reach === null ? null : Math.round(reach * 100);
  const goal100 = GOALS.reach * 100;
  const booking = bookingSummary(bookings, tickets, destino);
  const maxLine = Math.max(1, ...booking.lines.map((l) => l.cliques));
  const maxDest = Math.max(1, ...byDestino.map((d) => d.roteiros));
  const maxChannel = Math.max(1, ...u.channels.map((c) => c.comecaram));
  const jornadas = (etapa: number) => filterHref("/admin/jornada", { ...periodParams(period), destino }, { etapa: String(etapa) });
  const did = [
    { label: "Personalizaram", n: t.personalizedPessoas },
    { label: "Baixaram ou enviaram", n: t.keptPessoas },
    { label: "Trocaram uma parada", n: swapped },
    { label: "Clicaram em reserva", n: t.bookedPessoas },
    { label: "Salvaram", n: t.savedPessoas },
  ].sort((a, b) => b.n - a.n);

  if (!u.started && !t.roteiros && !booking.cliques) {
    return (
      <div className="adm-mt">
        <section className="adm-mt-hero" aria-label="Chegam ao roteiro">
          <p>Ninguém começou neste período. Escolha um período maior.</p>
        </section>
      </div>
    );
  }

  return (
    <div className="adm-mt">
      <section className="adm-mt-hero" aria-label="Chegam ao roteiro">
        {per100 === null ? (
          <p>Ninguém começou a montar um roteiro neste período.</p>
        ) : (
          <>
            <p>De cada 100 pessoas que começam,</p>
            <strong>
              {num(per100)} {per100 === 1 ? "chega" : "chegam"} ao roteiro
            </strong>
            <p className="adm-mt-hero-goal">
              <Icon name={u.started < SMALL_N ? "hourglass" : reach! >= GOALS.reach ? "check" : "alert"} size={16} />{" "}
              {u.started < SMALL_N ? `só ${people(u.started)} no período; a meta é ${goal100}` : `${reach! >= GOALS.reach ? "acima" : "abaixo"} da meta, que é ${goal100}`}
            </p>
          </>
        )}
      </section>

      <section className="adm-jn-card adm-mt-goal" aria-label="Baixam ou enviam o roteiro">
        <strong>{pct(keep)}</strong>
        <p>
          <b>baixam ou enviam o roteiro</b>
          <span>
            {t.pessoas > 0 && `${num(t.keptPessoas)} de ${num(t.pessoas)} que ${t.pessoas === 1 ? "criou" : "criaram"} · `}meta {pct(GOALS.keep)}
          </span>
          <Verdict value={keep} goal={GOALS.keep} n={t.pessoas} few={`só ${people(t.pessoas)}`} />
        </p>
      </section>
      <section className="adm-jn-card adm-mt-goal" aria-label="Nota média">
        <strong>{rating.avg === null ? "–" : rating.avg.toFixed(1).replace(".", ",")}</strong>
        <p>
          <b>
            <a href="/admin/interacoes#avaliacoes">nota média</a>
          </b>
          <span>meta 4,5</span>
          {rating.avg === null ? <span>sem notas no período</span> : <Verdict value={rating.avg} goal={GOAL_RATING} n={rating.n} few={`só ${num(rating.n)} ${rating.n === 1 ? "nota" : "notas"}`} />}
        </p>
      </section>

      <section className="adm-jn-card adm-mt-wide">
        <h2>Até onde as pessoas chegam</h2>
        <p className="adm-jn-sub">{u.started ? <>Toque em &ldquo;pararam aqui&rdquo; para ver as jornadas dessas pessoas.</> : "Ninguém começou neste período."}</p>
        {u.started > 0 && (
          <ol className="adm-mt-steps">
            {u.steps.map((s, i) => (
              <li key={s.key}>
                <span className="adm-mt-step-name">{STEP_NAME[s.key]}</span>
                <span className="adm-mt-step-n">
                  <strong>{num(s.pessoas)}</strong> {pct(s.rate)}
                </span>
                <Bar value={s.pessoas} max={u.started} />
                {s.stopped > 0 && (
                  <a href={jornadas(i + 1)} data-worst={s.worst || undefined}>
                    {num(s.stopped)} {s.stopped === 1 ? "parou" : "pararam"} aqui{s.worst && ", a maior perda"}
                  </a>
                )}
              </li>
            ))}
          </ol>
        )}
        {(u.byLink > 0 || period.from < JOURNEY_SINCE) && (
          <p className="adm-jn-note">
            {u.byLink > 0 && <>Fora da conta: {people(u.byLink)} que {u.byLink === 1 ? "abriu" : "abriram"} um roteiro pronto por link. </>}
            {period.from < JOURNEY_SINCE && <>As jornadas são registradas desde {dayLabel(JOURNEY_SINCE)}.</>}
          </p>
        )}
      </section>

      <section className="adm-jn-card">
        <h2>Até onde leram o roteiro</h2>
        {!u.reading ? (
          <p className="adm-jn-sub">Sem leituras registradas neste período. O registro começou em 31/12/2026.</p>
        ) : (
          <>
            <p className="adm-jn-sub">
              {u.reading.opened === 1 ? "Da pessoa que abriu" : `Das ${people(u.reading.opened)} que abriram`} um roteiro, inclusive por link, desde 31/12/2026.
            </p>
            <ul className="adm-mt-rows">
              {u.reading.days.map((n, i) => (
                <Row key={i} label={`Leram o dia ${i + 1} todo`} value={n} max={u.reading!.opened} />
              ))}
              <Row label="Foram até o fim" value={u.reading.end} max={u.reading.opened} />
            </ul>
          </>
        )}
      </section>

      <section className="adm-jn-card">
        <h2>O que fizeram com o roteiro</h2>
        {!t.pessoas ? (
          <p className="adm-jn-sub">Nenhum roteiro criado neste período.</p>
        ) : (
          <>
            <p className="adm-jn-sub">{t.pessoas === 1 ? "Da pessoa que criou" : `Das ${people(t.pessoas)} que criaram`} um roteiro.</p>
            <ul className="adm-mt-rows">
              {did.map((d) => (
                <Row key={d.label} label={d.label} value={d.n} max={t.pessoas} />
              ))}
            </ul>
          </>
        )}
      </section>

      <section className="adm-jn-card adm-mt-last">
        <h2>Cliques em reserva</h2>
        {!booking.cliques ? (
          <p className="adm-jn-sub">Nenhum clique neste período.</p>
        ) : (
          <>
            <p className="adm-jn-sub">
              {num(booking.cliques)} {booking.cliques === 1 ? "clique" : "cliques"}, {num(booking.parceiro)} em links com comissão
            </p>
            <ul className="adm-mt-rows">
              {booking.lines.map((l) => (
                <Row key={l.key} label={LINE_NAME[l.key]} value={l.cliques} max={maxLine}>
                  {l.sights.length > 0 && (
                    <ul className="adm-mt-sub">
                      {l.sights.map((s) => (
                        <li key={s.place}>
                          <span>{TICKET_SIGHTS.find((x) => x.id === s.place)?.name ?? placeLabel(s.place)}</span> <span>{num(s.cliques)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </Row>
              ))}
            </ul>
          </>
        )}
      </section>

      <div className="adm-mt-wide adm-mt-pair">
        <section className="adm-jn-card">
          <h2>De onde vieram</h2>
          {!u.channels.length ? (
            <p className="adm-jn-sub">Ninguém começou neste período.</p>
          ) : (
            <>
              <p className="adm-jn-sub">Quem começou e quantos chegaram ao roteiro.</p>
              <ul className="adm-mt-channels">
                {u.channels.map((c) => (
                  <li key={c.canal}>
                    <span>{c.canal}</span>
                    <span>
                      <strong>{num(c.chegaram)}</strong> de {num(c.comecaram)}
                    </span>
                    <span className="adm-jn-bar" aria-hidden>
                      <i data-back style={width(c.comecaram, maxChannel)} />
                      <i style={width(c.chegaram, maxChannel)} />
                    </span>
                  </li>
                ))}
              </ul>
              <p className="adm-mt-legend" aria-hidden>
                <i data-back /> começaram <i /> chegaram ao roteiro
              </p>
              {u.channels.some((c) => c.canal === "Sem origem") && <p className="adm-jn-note">Sem origem: quase todos de antes de 31/12/2026, quando a origem de quem começa passou a ser registrada.</p>}
            </>
          )}
        </section>

        <section className="adm-jn-card">
          <h2>Destinos dos roteiros</h2>
          {!byDestino.length ? (
            <p className="adm-jn-sub">Nenhum roteiro criado neste período.</p>
          ) : (
            <>
              <p className="adm-jn-sub">
                {num(t.roteiros)} {t.roteiros === 1 ? "roteiro criado" : "roteiros criados"}.
              </p>
              <ul className="adm-mt-rows">
                {byDestino.map((d) => (
                  <Row key={d.destino} label={destName(d.destino)} value={d.roteiros} max={maxDest} href={filterHref("/admin/roteiros", { ...periodParams(period), destino: d.destino }, {})} />
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
