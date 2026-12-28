"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { DESTINATIONS, LISTED_IDS } from "@/data/destinations";
import { useI18n } from "@/i18n/context";
import { readTell, type TellSummary } from "../_ui/tell-store";
import { DATES_ANCHOR } from "./anchors";
import s from "../prototipo.module.css";

/**
 * "Entendi": what the free text gave. Above the form, or above the first question when the text had
 * everything the form asks (then "Corrigir" opens the form with it all filled in).
 */

/**
 * `onlyMonth`: the trip has a month but no dates. When the text had everything, the form (and its dates
 * card) is skipped, so a traveler never saw where to give exact dates (interview, 06/12/2026): say the
 * engine picks the days and offer the dates in one tap.
 */
export function Understood({ fixHref, onlyMonth }: { fixHref: string | null; onlyMonth: number | null }) {
  const { t, T } = useI18n();
  const L = t.tell;
  const list = (items: string[]) => (items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} ${L.and} ${items.at(-1)}`);
  const [tell, setTell] = useState<TellSummary | null>(null);
  useEffect(() => setTell(readTell()), []);
  if (!tell) return null;
  return (
    <div className={`${s.card} ${s.stackSm} ${s.enter}`} role="status">
      <strong>{L.understood}</strong>
      {tell.chips.length ? (
        <ul className={s.tellChips}>
          {tell.chips.map((c) => (
            <li key={c} className={s.badge}>
              {c}
            </li>
          ))}
        </ul>
      ) : (
        <span className={`${s.small} ${s.muted}`}>{L.little}</span>
      )}
      {tell.outside.length > 0 && (
        <p className={`${s.small} ${s.warnText}`} style={{ margin: 0 }}>
          {L.outside(list(shortOutside(tell.outside)), list(LISTED_IDS.map((id) => DESTINATIONS[id].name)))}
        </p>
      )}
      {tell.unused && tell.unused.length > 0 && (
        <p className={`${s.small} ${s.muted}`} style={{ margin: 0 }}>
          {L.unused(tell.unused.join("; "))}
        </p>
      )}
      {tell.originAsked && !tell.originFound && (
        <p className={`${s.small} ${s.warnText}`} style={{ margin: 0 }}>
          {L.originMissing(tell.originAsked)}
        </p>
      )}
      {!tell.originAsked && !tell.originFound && (
        <p className={`${s.small} ${s.warnText}`} style={{ margin: 0 }}>
          {L.originUnsaid}
        </p>
      )}
      {tell.kidsWithoutAge > 0 && (
        <p className={`${s.small} ${s.warnText}`} style={{ margin: 0 }}>
          {L.kidsAge(tell.kidsWithoutAge)}
        </p>
      )}
      {tell.noDates ? (
        // Nothing about when in the text (tech lead, 08/12/2026): never name a month they did not say; dates in one tap.
        <div className={s.stackSm}>
          <p className={s.small} style={{ margin: 0 }}>
            {L.noDates}
          </p>
          <DatesButton fixHref={fixHref} />
        </div>
      ) : onlyMonth !== null && (
        <div className={s.stackSm}>
          <p className={s.small} style={{ margin: 0 }}>
            {L.onlyMonth(T.months[onlyMonth - 1]!)}
            {!fixHref && L.datesBelow}
          </p>
          {fixHref && (
            <Link className={`${s.btnSoft} ${s.understoodDates}`} href={`${fixHref}#${DATES_ANCHOR}`} transitionTypes={["back"]}>
              {L.giveDates}
            </Link>
          )}
        </div>
      )}
      {fixHref ? (
        <span className={`${s.small} ${s.muted}`}>
          {L.onlyMissing}{" "}
          <Link className={`${s.link} ${s.linkInline}`} href={fixHref} transitionTypes={["back"]}>
            {L.fix}
          </Link>
        </span>
      ) : (
        <span className={`${s.small} ${s.muted}`}>{L.checkBelow}</span>
      )}
    </div>
  );
}

/**
 * "Informar as datas": back to the form on its dates card when the form was skipped; with the form below, the
 * same #datas glide in place (the dates card listens to the hash).
 */
function DatesButton({ fixHref }: { fixHref: string | null }) {
  const label = useI18n().t.tell.giveDates;
  return fixHref ? (
    <Link className={`${s.btnSoft} ${s.understoodDates}`} href={`${fixHref}#${DATES_ANCHOR}`} transitionTypes={["back"]}>
      {label}
    </Link>
  ) : (
    <button
      type="button"
      className={`${s.btnSoft} ${s.understoodDates}`}
      onClick={() => {
        history.replaceState(null, "", `${location.pathname}${location.search}#${DATES_ANCHOR}`);
        window.dispatchEvent(new HashChangeEvent("hashchange"));
      }}
    >
      {label}
    </button>
  );
}

/** "Europa, Paris, França, Lisboa" → the cities, at most two: one clear sentence, not a list. */
const REGIONS = new Set(["Europa", "França", "Itália", "Portugal", "Chile", "Francia", "Italia"]);
const shortOutside = (items: string[]) => {
  const cities = items.filter((i) => !REGIONS.has(i));
  return (cities.length ? cities : items).slice(0, 2);
};
