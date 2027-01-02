"use client";

import { LISTED_IDS, type DestinationId } from "@/data/destinations";
import { rememberOriginal } from "../../roteiro/original-trip";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { budgetFit, budgetPlan, buildItinerary, buildVersions, destinationOf, exampleRange, fmt, itineraryCosts, originOf, rangeLabel, townOf } from "@/prototype/engine";
import { localOriginName } from "@/prototype/origins";
import { buildCombo, comboCosts } from "@/prototype/combo";
import { previewPlaces } from "@/prototype/preview-places";
import type { RawSearchParams } from "@/prototype/params";
import { decodeTrip, travelerCount, withLang } from "@/prototype/trip";
import { useI18n } from "@/i18n/context";
import type { Lang } from "@/i18n/lang";
import { tripQuery } from "@/prototype/query";
import { orderVersions } from "@/prototype/version-order";
import { CORE_KEYS } from "@/prototype/core-keys";
import { chooseDestination, cityReason } from "@/prototype/choose-destination";
import { destinoOf, recommendDestination } from "@/prototype/recommend";
import { Icon, type IconName } from "../../_ui/Icon";
import { Mascot } from "../../_ui/Mascot";
import { WHO_ANCHOR } from "../anchors";
import { track } from "../../_ui/track";
import s from "../../toolStyles";

/** From the simplest to the most expensive. */
const CATEGORY_ORDER = ["mochileiro", "economico", "conforto", "luxo"];

const ARRIVAL_ICON: Record<string, IconName> = { flight: "plane", bus: "bus", own_car: "car", local: "mapPin" };

/**
 * Everything the engine computes for this screen: the city choice, the versions, their itineraries and the budget.
 * Hundreds of ms on a slow phone, so it is kept apart from the render (see useMemo below).
 */
function computeSuggestions(raw: RawSearchParams, lang: Lang) {
  const trip = withLang(decodeTrip(raw), lang);
  const destino = destinoOf(trip);
  // "Me recomende": chosen at "Montando" (rec=1); an old link with destino=auto keeps the old rules and wording.
  const choice = trip.rec ? chooseDestination({ ...trip, destino: "auto" }, true) : null;
  // The trip changed since the choice (a budget exit): keep the city, with no word on what the budget did.
  const current = choice?.id === destino ? choice : null;
  const reason = trip.rec ? cityReason(trip, destino) : trip.destino === "auto" ? recommendDestination(trip).reason : null;
  const versions = buildVersions(trip);
  // Card price = the itinerary's own estimate (same number the roteiro shows before any edit).
  // Combined trip: each card is the whole trip with that version in the first city (combo.ts).
  const combos = new Map(versions.map((v) => [v.id, buildCombo(trip, v)]));
  const costsOf = new Map<string, ReturnType<typeof itineraryCosts>>();
  const daysOf: ReturnType<typeof buildItinerary>["days"][] = [];
  for (const v of versions) {
    const combo = combos.get(v.id);
    const itinerary = combo ?? buildItinerary(trip, v);
    costsOf.set(v.id, combo ? comboCosts(trip, combo) : itineraryCosts(trip, itinerary));
    daysOf.push(itinerary.days);
  }
  const places = previewPlaces(daysOf);
  const previewOf = new Map(versions.map((v, i) => [v.id, places[i]!]));
  return { trip, destino, current, reason, versions, combos, costsOf, previewOf, plan: budgetPlan(trip, versions) };
}

/** The 3 versions and the budget check, computed in the browser (destination data already loaded). */
export function SugestoesView({ raw }: { raw: RawSearchParams }) {
  /** The version whose "Abrir roteiro grátis" was tapped: its button spins until the itinerary opens. */
  const [opening, setOpening] = useState<string | null>(null);
  const { lang, t, T, path } = useI18n();
  const S = t.suggestions;
  // Memoized (30/12/2026): the spinner's own state used to run the engine again inside the tap, before the paint
  // (485 of the 568 ms of that tap, CPU 6x slower).
  const { trip, destino, current, reason, versions, combos, costsOf, previewOf, plan } = useMemo(() => computeSuggestions(raw, lang), [raw, lang]);
  const placeName = (id: DestinationId) => (id === "urubici" ? S.serra : destinationOf(id).name);
  const cost = (v: (typeof versions)[number]) => costsOf.get(v.id)!;
  const origin = originOf(trip);
  const originName = localOriginName(origin.name, lang);
  const people = travelerCount(trip);
  const query = tripQuery(trip);
  const over = plan?.level === "over";
  // Over budget, or a cheap trip asked for: the cheapest version first (version-order.ts).
  const { shown, cheapest, lead, saving } = orderVersions(versions, (v) => cost(v).total, {
    over,
    budget: trip.orcamento,
    categoria: trip.categoria,
    fragile: trip.criancas.length > 0 || trip.idosos > 0 || trip.gest || trip.mobilidade,
  });
  /** The badge of a card, or null: the first one always has it; the recommended one keeps its own when it is not first. */
  const badgeOf = (v: (typeof versions)[number], i: number): { icon: IconName; text: string } | null =>
    i === 0
      ? { over: { icon: "wallet" as const, text: S.closest }, cheapest: { icon: "wallet" as const, text: S.cheapestBadge }, both: { icon: "users" as const, text: S.bestCheapest }, best: { icon: "users" as const, text: S.best } }[lead]
      : lead === "cheapest" && v.id === versions[0]!.id
        ? { icon: "users", text: S.best }
        : saving > 0 && v.id === cheapest?.id
          ? { icon: "wallet", text: S.cheapestBadge }
          : null;
  const best = versions[0]!;
  /** Lives in the destination and sleeps at home: no lodging in the price, so no word about it. */
  const sleepsHome = best.arrival.mode === "local" && !trip.hosp;
  /** The middle of the range fits and its top does not: said on the card, not only in the itinerary (27/12/2026). */
  const maybeOf = (v: (typeof versions)[number]) => {
    const fit = budgetFit(cost(v).total, trip.orcamento);
    return fit?.kind === "maybe" ? fit.overTop : 0;
  };
  /** What the estimate counts, and only that: no lodging for who sleeps at home, no tickets when none has a price. */
  const includedOf = (v: (typeof versions)[number]) => {
    const has = (...keys: string[]) => cost(v).lines.some((l) => keys.includes(l.key) && l.value > 0);
    return S.included({ lodging: has("lodging"), meals: has("meals"), transport: has("arrival", "local", "transfer"), activities: has("activities") }, cost(v).unpriced.length > 0);
  };
  /** Two reasons at most: why this price, and where to stay (the last one the engine gives). */
  const reasonsOf = (v: (typeof versions)[number]) => {
    const all = v.reasons.filter((r) => r !== T.version.noneFits && !(saving > 0 && v.id === cheapest?.id && r === T.version.cheapest));
    return all.length > 2 ? [all[0]!, all[all.length - 1]!] : all;
  };
  /** A cheaper category than the recommended one: the card says what changes, the price alone looks like a free gain. */
  const simplerOf = (v: (typeof versions)[number]) =>
    CATEGORY_ORDER.indexOf(v.category) >= CATEGORY_ORDER.indexOf(best.category) ? null : v.category === "mochileiro" && !(v.arrival.mode === "local" && !trip.hosp) ? S.simplerHostel : S.simpler;
  const dest = destinationOf(destino);
  // Funnel: the versions were shown (once per destination and length in this tab).
  useEffect(() => {
    track("sugestoes", destino, `sugestoes:${destino}:${trip.dias}`);
  }, [destino, trip.dias]);
  const cardFits = Boolean(plan && current?.fits && cost(best).total <= plan.budget);
  // Came from "Prefere X?": the way back to the city we had picked (`ou`, only on this screen).
  const before = LISTED_IDS.find((id) => id === raw.ou && id !== destino) ?? null;
  const other = before ?? current?.second ?? null;
  // The floor counts on the family's own car and no card drives: said out loud, or the two prices look like a mistake.
  const floorByCar = plan?.floor.mode === "own_car" && !versions.some((v) => v.arrival.mode === "own_car");
  const maxLine = plan ? Math.max(plan.budget, plan.floor.total) : 1;

  return (
    <div className={s.stackLg}>
      <div className={s.stackSm}>
        {over && plan ? (
          <Mascot mood="worried">
            {plan.firm
              ? S.firm(fmt(plan.budget), t.common.people(people), trip.dias, dest.shortName, originName, fmt(plan.floor.total), floorByCar)
              : (plan.floor.total <= plan.budget ? S.barelyOwl : S.tightOwl)(fmt(plan.floor.total), fmt(plan.budget), floorByCar)}
          </Mascot>
        ) : (
          <Mascot mood="wave">
            {reason ? (
              <>
                {S.picked[0]}
                <strong>{dest.name}</strong>
                {S.picked[1]}
                {reason.charAt(0).toLowerCase() + reason.slice(1)}
                {/* Only with the card's own price inside the budget: what the owl says must match what is on screen. */}
                {plan && cardFits && S.pickedFits(fmt(plan.budget))}
                {plan && cardFits && current?.overBudget && S.pickedOver(placeName(current.overBudget))}
                {/* The first card already says "Mais a sua cara"; old links keep their sentence. */}
                {trip.rec ? "." : lead === "cheapest" ? S.pickedCheapest : S.picked[2]}
              </>
            ) : (
              <>
                {(lead === "cheapest" ? S.threeCheapest : S.three)(trip.com && combos.get(best.id) ? combos.get(best.id)!.combo.legs.map((l) => l.name).join(" + ") : versions.some((v) => townOf(destino, v.region) !== townOf(destino, versions[0]!.region)) && destino === "urubici" ? S.serra : dest.shortName)}
                <strong>{best.title}</strong>.
              </>
            )}
          </Mascot>
        )}

        {other && (before || !over) && (
          <Link
            className={`${s.linkBtn} ${s.tapTarget}`}
            href={`${path("/planejar/sugestoes")}?${tripQuery({ ...trip, destino: other, rec: Boolean(before), quero: [], hosp: undefined }, before ? {} : { ou: destino })}`}
            transitionTypes={[before ? "back" : "forward"]}
          >
            {before ? S.secondBack(placeName(other)) : S.second(placeName(other))}
          </Link>
        )}
      </div>

      <header className={s.stackSm}>
        <h1 className={s.h2}>{over ? S.overTitle(dest.shortName) : S.title}</h1>
        {/* People stopped here thinking the next tap was a purchase (02/01/2027). */}
        <p className={s.small} style={{ margin: 0 }}>
          {S.free}
        </p>
        <div className={s.metaRow}>
          <span>
            <Icon name="users" size={16} />
            {S.party(trip.adultos, trip.criancas.length, trip.idosos)}
            {/* The number of people sets the price: a wrong one is fixed here, before choosing (26/12/2026). `ja`: the questions
                were answered, so "Continuar" comes straight back here. */}
            <Link className={s.link} style={{ paddingBlock: 6, marginBlock: -6 }} href={`${path("/planejar")}?${tripQuery(trip, { ja: CORE_KEYS.join(",") })}#${WHO_ANCHOR}`} aria-label={S.changePartyLabel} transitionTypes={["back"]}>
              {S.changeParty}
            </Link>
          </span>
          <span>
            <Icon name="calendar" size={16} />
            {S.days(trip.dias)}
          </span>
          <span>
            <Icon name="mapPin" size={16} />
            {S.from(originName)}
          </span>
          {trip.orcamento ? (
            <span>
              <Icon name="wallet" size={16} />
              {S.upTo(fmt(trip.orcamento))}
            </span>
          ) : null}
        </div>
      </header>

      {plan && plan.level === "tight" && (
        <div className={s.callout}>
          <Icon name="wallet" size={18} />
          <span>
            {S.tight(fmt(plan.budget))}
            {plan.exits[0] && plan.exits[0].id !== "orcamento" ? (
              <>
                {" "}
                <Link className={s.link} href={`${path("/planejar/sugestoes")}?${tripQuery({ ...trip, ...plan.exits[0].patch })}`}>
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
              {plan.missing > 0 ? S.missing(fmt(plan.missing)) : S.barelyFits}
            </h2>
            <div className={s.stackSm}>
              <div className={s.costRow}>
                <span>{S.yourBudget}</span>
                <strong>R$ {fmt(plan.budget)}</strong>
              </div>
              <div className={s.barTrack}>
                <div className={s.bar} style={{ width: `${(plan.budget / maxLine) * 100}%` }} />
              </div>
              <div className={s.costRow}>
                <span>{S.cheapest}</span>
                <strong>R$ {fmt(plan.floor.total)}</strong>
              </div>
              <div className={s.barTrack}>
                <div className={`${s.bar} ${s.barAccent}`} style={{ width: `${(plan.floor.total / maxLine) * 100}%` }} />
              </div>
            </div>
            <p className={`${s.small} ${s.muted}`} style={{ margin: 0 }}>
              {S.weighs}{" "}
              {plan.floor.lines
                .filter((l) => l.value > 0)
                .sort((a, b) => b.value - a.value)
                .slice(0, 3)
                .map((l) => `${l.label.toLowerCase()} R$ ${fmt(l.value)}`)
                .join(" · ")}
              .
            </p>
            <p className={s.small} style={{ margin: 0 }}>
              {plan.maxDays >= 1 ? S.maxDays(fmt(plan.budget), plan.maxDays) : S.noDay(fmt(plan.budget), originName)}
            </p>
            <p className={`${s.tiny} ${s.muted}`} style={{ margin: 0 }}>
              {sleepsHome ? S.reserveNoteHome : S.reserveNote}
            </p>
          </section>

          <section className={`${s.card} ${s.stack}`} aria-labelledby="saidas">
            <h2 id="saidas" className={s.h3}>
              {S.exitsTitle}
            </h2>
            {plan.exits.map((exit) => (
              <Link key={exit.id} className={s.exitBtn} href={`${path("/planejar/sugestoes")}?${tripQuery({ ...trip, ...exit.patch })}`}>
                <span>
                  <strong>{exit.label}</strong>
                  <small>{exit.id === "orcamento" ? S.exitMin : S.exitTotal(fmt(exit.total), exit.total <= plan.budget)}</small>
                </span>
                <Icon name="chevronRight" size={18} />
              </Link>
            ))}
            {!plan.exits.some((e) => e.total <= plan.budget) && (
              <p className={`${s.small} ${s.muted}`} style={{ margin: 0 }}>
                {S.noExit(fmt(plan.budget), fmt(Math.min(...plan.exits.map((e) => e.total))))}
              </p>
            )}
          </section>
        </div>
      )}

      {over && plan && (
        <div className={s.stackSm} style={{ gap: 4 }}>
          <h2 className={s.h3}>{S.anyway}</h2>
          {cost(shown[0]!).total > plan.floor.total + 50 && (
            <p className={`${s.small} ${s.muted}`} style={{ margin: 0 }}>
              {S.anywayNote(fmt(plan.floor.total), sleepsHome)}
            </p>
          )}
        </div>
      )}

      <div className={s.suggestGrid}>
        {shown.map((v, i) => {
          const badge = badgeOf(v, i);
          const preview = previewOf.get(v.id);
          return (
          <article key={v.id} className={`${s.card} ${s.stack} ${s.suggestCard} ${s.enter}`} data-top={(!over && i === 0) || undefined} style={{ ["--i" as string]: i }}>
            <div className={s.stackSm}>
              {/* Same slot in every card so prices line up across the grid; without a badge it is there but not visible. */}
              <span className={`${s.badgeSun} ${badge ? "" : s.badgeSlot}`} style={{ width: "fit-content" }} aria-hidden={!badge || undefined}>
                <Icon name={badge?.icon ?? "users"} size={14} />
                {badge?.text ?? S.best}
              </span>
              <div className={s.stackSm} style={{ gap: 2 }}>
                <h2 id={`versao-${v.id}`} className={s.h3}>
                  {v.title}
                </h2>
                <p className={`${s.muted} ${s.small}`} style={{ margin: 0 }}>
                  {v.pitch}
                </p>
                {combos.get(v.id) && (
                  <p className={`${s.small} ${s.comboBand}`} style={{ margin: "6px 0 0" }}>
                    <Icon name="route" size={16} />
                    <span>{S.comboLine(combos.get(v.id)!.combo.legs.map((l) => S.comboNights(l.name, l.nights)).join(" → "))}</span>
                  </p>
                )}
              </div>
              {preview && preview.length > 0 && (
                <p className={s.small} style={{ margin: 0 }}>
                  <strong>{S.preview}</strong> {preview.join(", ")}
                </p>
              )}
              <div className={s.stackSm} style={{ gap: 2 }}>
                <p style={{ margin: 0 }}>
                  <span className={s.small}>{S.estimate}</span> <strong className={s.estimate}>{rangeLabel(exampleRange(cost(v).total))}</strong>
                </p>
                {people > 1 && <p className={`${s.small} ${s.muted}`} style={{ margin: 0 }}>{S.perPerson(rangeLabel(exampleRange(cost(v).perPerson)))}</p>}
                <p className={`${s.small} ${s.muted}`} style={{ margin: 0 }}>
                  {includedOf(v)}
                </p>
                {budgetFit(cost(v).total, trip.orcamento)?.kind === "fits" && (
                  <p className={s.small} style={{ margin: 0 }}>
                    {S.fits}
                  </p>
                )}
              </div>
              {cost(v).gap !== null && cost(v).gap! > 0 && (
                <div className={s.overLine}>
                  <Icon name="info" size={14} />
                  {S.over(fmt(cost(v).gap!))}
                </div>
              )}
              {maybeOf(v) > 0 && (
                <p className={`${s.small} ${s.muted}`} style={{ margin: 0 }}>
                  {S.mayExceed(fmt(maybeOf(v)))}
                </p>
              )}
            </div>

            <Link
              className={`${!over && i === 0 ? s.btn : s.btnGhost} ${s.btnBlock} ${opening === v.id ? s.linkBusy : ""}`}
              href={`${path("/roteiro")}?${tripQuery(trip, { versao: v.id })}`}
              aria-busy={opening === v.id || undefined}
              aria-describedby={`versao-${v.id}`}
              onClick={(e) => {
                // The recommended itinerary: what "Desfazer alterações" goes back to.
                rememberOriginal(tripQuery(trip, { versao: v.id }));
                track("escolha", destino, `escolha:${destino}:${trip.dias}:${v.id}`, `versao-${i + 1}${v.id === cheapest?.id ? "-barata" : ""}`);
                // The itinerary page takes a moment: a spinner on the tapped button until it opens (08/12/2026).
                if (!(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0)) setOpening(v.id);
              }}
              transitionTypes={["forward"]}
            >
              {over ? S.seeAnyway : S.see}
              <Icon name="chevronRight" size={18} />
            </Link>

            <div className={s.stackSm}>
              <div className={s.row}>
                <span className={s.badge}>
                  <Icon name={ARRIVAL_ICON[v.arrival.mode] ?? "mapPin"} size={14} />
                  {v.arrival.mode === "local" ? S.local : v.arrival.mode === "flight" ? S.flight : S.road(v.arrival.mode === "bus", Math.round(v.arrival.hours))}
                </span>
                <span className={s.badge}>{T.local[v.local]}</span>
              </div>
              <ul className={`${s.checklist} ${s.small}`}>
                {reasonsOf(v).map((r) => (
                  <li key={r}>
                    <Icon name="check" size={16} />
                    {r}
                  </li>
                ))}
              </ul>
              {saving > 0 && v.id === cheapest?.id && (
                <p className={`${s.small} ${s.muted}`} style={{ margin: 0 }}>
                  {S.saves(fmt(saving))}
                </p>
              )}
              {simplerOf(v) && (
                <p className={s.small} style={{ margin: 0 }}>
                  {simplerOf(v)}
                </p>
              )}
            </div>
          </article>
          );
        })}
      </div>

      <span className={s.noteLine}>
        <Icon name="info" size={14} />
        {S.note}
      </span>

      <Link className={s.linkBtn} href={`${path("/planejar")}?${query}`} transitionTypes={["back"]}>
        <Icon name="arrowLeft" size={16} />
        {S.adjust}
      </Link>
    </div>
  );
}
