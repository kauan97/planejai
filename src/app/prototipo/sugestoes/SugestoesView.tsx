"use client";

import Link from "next/link";
import { budgetPlan, buildVersions, destinationOf, exampleRange, fmt, LOCAL_LABEL, originOf, rangeLabel } from "@/prototype/engine";
import type { RawSearchParams } from "@/prototype/params";
import { decodeTrip as parseTrip, travelerCount } from "@/prototype/trip";
import { tripQuery } from "@/prototype/query";
import { destinoOf, recommendDestination } from "@/prototype/recommend";
import { Icon, type IconName } from "../_ui/Icon";
import { Mascot } from "../_ui/Mascot";
import s from "../prototipo.module.css";

const ARRIVAL_ICON: Record<string, IconName> = { flight: "plane", bus: "bus", own_car: "car", local: "mapPin" };

/** The 3 versions and the budget check, computed in the browser (destination data already loaded). */
export function SugestoesView({ raw }: { raw: RawSearchParams }) {
  const trip = parseTrip(raw);
  const destino = destinoOf(trip);
  const recommended = trip.destino === "auto" ? recommendDestination(trip) : null;
  const versions = buildVersions(trip);
  const origin = originOf(trip);
  const people = travelerCount(trip);
  const query = tripQuery(trip);
  const plan = budgetPlan(trip, versions);
  const over = plan?.level === "over";
  // Over budget: the cheapest version first, labelled as the closest to the budget.
  const shown = over ? [...versions].sort((a, b) => a.costs.total - b.costs.total) : versions;
  const best = versions[0]!;
  const dest = destinationOf(destino);
  const maxLine = plan ? Math.max(plan.budget, plan.floor.total) : 1;

  return (
    <div className={s.stackLg}>
      {over && plan ? (
        <Mascot mood="happy">
          {plan.firm
            ? `Com R$ ${fmt(plan.budget)} para ${people} pessoa${people > 1 ? "s" : ""} em ${trip.dias} dias, ${dest.shortName} não fecha saindo de ${origin.name}. A opção mais em conta custa cerca de R$ ${fmt(plan.floor.total)}. Veja abaixo como chegar perto.`
            : `Está apertado: a opção mais em conta custa cerca de R$ ${fmt(plan.floor.total)}, um pouco acima dos seus R$ ${fmt(plan.budget)}. Depende do preço real; veja como chegar perto.`}
        </Mascot>
      ) : (
        <Mascot>
          {recommended ? (
            <>
              Escolhi <strong>{dest.name}</strong>: {recommended.reason.charAt(0).toLowerCase() + recommended.reason.slice(1)}. A primeira versão é a que mais combina com vocês.
            </>
          ) : (
            <>
              Separei 3 jeitos de viver {dest.shortName}. O primeiro é o que mais combina com vocês: <strong>{best.title}</strong>.
            </>
          )}
        </Mascot>
      )}

      <header className={s.stackSm}>
        <h1 className={s.h2}>{over ? `Seu orçamento e a conta de ${dest.shortName}` : "3 versões da sua viagem"}</h1>
        <div className={s.metaRow}>
          <span>
            <Icon name="users" size={16} />
            {people} pessoa{people > 1 ? "s" : ""}
          </span>
          <span>
            <Icon name="calendar" size={16} />
            {trip.dias} dias
          </span>
          <span>
            <Icon name="mapPin" size={16} />
            saindo de {origin.name}
          </span>
          {trip.orcamento ? (
            <span>
              <Icon name="wallet" size={16} />
              até R$ {fmt(trip.orcamento)}
            </span>
          ) : null}
        </div>
        <span className={s.noteLine}>
          <Icon name="info" size={14} />
          Lugares e clima reais; preços são faixas de exemplo, não cotações.
        </span>
      </header>

      {plan && plan.level === "tight" && (
        <div className={s.callout}>
          <Icon name="wallet" size={18} />
          <span>
            Apertado: a versão mais barata fica um pouco acima dos seus R$ {fmt(plan.budget)}.
            {plan.exits[0] && plan.exits[0].id !== "orcamento" ? (
              <>
                {" "}
                <Link className={s.link} href={`/prototipo/sugestoes?${tripQuery({ ...trip, ...plan.exits[0].patch })}`}>
                  {plan.exits[0].label}: R$ {fmt(plan.exits[0].total)}
                </Link>
              </>
            ) : null}
          </span>
        </div>
      )}

      {over && plan && (
        <div className={s.budgetGrid}>
          <section className={`${s.card} ${s.stack}`} aria-labelledby="falta">
            <h2 id="falta" className={s.h3}>
              {plan.missing > 0 ? `Faltam cerca de R$ ${fmt(plan.missing)} para a opção mais em conta` : "A opção mais em conta cabe, por pouco"}
            </h2>
            <div className={s.stackSm}>
              <div className={s.costRow}>
                <span>Seu orçamento</span>
                <strong>R$ {fmt(plan.budget)}</strong>
              </div>
              <div className={s.barTrack}>
                <div className={s.bar} style={{ width: `${(plan.budget / maxLine) * 100}%` }} />
              </div>
              <div className={s.costRow}>
                <span>Opção mais em conta</span>
                <strong>R$ {fmt(plan.floor.total)}</strong>
              </div>
              <div className={s.barTrack}>
                <div className={`${s.bar} ${s.barAccent}`} style={{ width: `${(plan.floor.total / maxLine) * 100}%` }} />
              </div>
            </div>
            <p className={`${s.small} ${s.muted}`} style={{ margin: 0 }}>
              O que mais pesa:{" "}
              {plan.floor.lines
                .filter((l) => l.value > 0)
                .sort((a, b) => b.value - a.value)
                .slice(0, 3)
                .map((l) => `${l.label.toLowerCase()} R$ ${fmt(l.value)}`)
                .join(" · ")}
              .
            </p>
            <p className={s.small} style={{ margin: 0 }}>
              {plan.maxDays >= 1
                ? `Com R$ ${fmt(plan.budget)}, dá para fazer ${plan.maxDays} dia${plan.maxDays > 1 ? "s" : ""} aqui, no modo mais econômico.`
                : `Com R$ ${fmt(plan.budget)}, só a ida e a volta saindo de ${origin.name} já pesam demais para ficar ao menos um dia.`}
            </p>
            <p className={`${s.tiny} ${s.muted}`} style={{ margin: 0 }}>
              Já incluímos 10% para imprevistos. A opção mais em conta usa ônibus ou carro, hostel e cozinha própria.
            </p>
          </section>

          <section className={`${s.card} ${s.stack}`} aria-labelledby="saidas">
            <h2 id="saidas" className={s.h3}>
              Como aproximar o orçamento da viagem
            </h2>
            {plan.exits.map((exit) => (
              <Link key={exit.id} className={s.exitBtn} href={`/prototipo/sugestoes?${tripQuery({ ...trip, ...exit.patch })}`}>
                <span>
                  <strong>{exit.label}</strong>
                  <small>{exit.id === "orcamento" ? "o mínimo para esta viagem, com reserva" : `fica em cerca de R$ ${fmt(exit.total)}${exit.total <= plan.budget ? ", cabe no orçamento" : ""}`}</small>
                </span>
                <Icon name="chevronRight" size={18} />
              </Link>
            ))}
            {!plan.exits.some((e) => e.total <= plan.budget) && (
              <p className={`${s.small} ${s.muted}`} style={{ margin: 0 }}>
                Nenhuma dessas opções fecha em R$ {fmt(plan.budget)}. A mais próxima fica em cerca de R$ {fmt(Math.min(...plan.exits.map((e) => e.total)))}.
              </p>
            )}
          </section>
        </div>
      )}

      {over && <h2 className={s.h3}>Ou veja as versões mesmo assim</h2>}

      <div className={s.suggestGrid}>
        {shown.map((v, i) => (
          <article key={v.id} className={`${s.card} ${s.stack} ${s.suggestCard} ${s.enter}`} data-top={(!over && i === 0) || undefined} style={{ ["--i" as string]: i }}>
            {/* Same slot in every card so prices line up across the grid; only the first one is visible. */}
            <span className={`${s.badgeSun} ${i === 0 ? "" : s.badgeSlot}`} style={{ width: "fit-content" }} aria-hidden={i !== 0 || undefined}>
              <Icon name={over ? "wallet" : "users"} size={14} />
              {over ? "Mais perto do seu orçamento" : "Mais a sua cara"}
            </span>
            <div className={s.stackSm} style={{ gap: 2 }}>
              <h2 className={s.h3}>{v.title}</h2>
              <p className={`${s.muted} ${s.small}`} style={{ margin: 0 }}>
                {v.pitch}
              </p>
            </div>

            <div className={s.row} style={{ alignItems: "baseline" }}>
              <span className={s.price}>{rangeLabel(exampleRange(v.costs.total))}</span>
              <span className={`${s.small} ${s.muted}`}>{rangeLabel(exampleRange(v.costs.perPerson))} por pessoa</span>
            </div>
            {v.costs.gap !== null && v.costs.gap > 0 && (
              <div className={s.overLine}>
                <Icon name="info" size={14} />R$ {fmt(v.costs.gap)} acima do orçamento
              </div>
            )}

            <div className={s.row}>
              <span className={s.badge}>
                <Icon name={ARRIVAL_ICON[v.arrival.mode] ?? "mapPin"} size={14} />
                {v.arrival.mode === "local" ? "Já está no destino" : v.arrival.mode === "flight" ? "Avião" : `${v.arrival.mode === "bus" ? "Ônibus" : "Carro"}, ~${Math.round(v.arrival.hours)} h`}
              </span>
              <span className={s.badge}>{LOCAL_LABEL[v.local]}</span>
            </div>

            <ul className={`${s.checklist} ${s.small}`}>
              {v.reasons.filter((r) => !r.startsWith("Nenhuma categoria")).map((r) => (
                <li key={r}>
                  <Icon name="check" size={16} />
                  {r}
                </li>
              ))}
            </ul>

            <Link
              className={!over && i === 0 ? `${s.btn} ${s.btnBlock}` : `${s.btnGhost} ${s.btnBlock}`}
              href={`/prototipo/roteiro?${tripQuery(trip, { versao: v.id })}`}
              transitionTypes={["forward"]}
            >
              {over ? "Ver mesmo assim" : "Ver roteiro dia a dia"}
              <Icon name="chevronRight" size={18} />
            </Link>
          </article>
        ))}
      </div>

      <Link className={s.linkBtn} href={`/prototipo/planejar?${query}`} transitionTypes={["back"]}>
        <Icon name="arrowLeft" size={16} />
        Ajustar minhas respostas
      </Link>
    </div>
  );
}
