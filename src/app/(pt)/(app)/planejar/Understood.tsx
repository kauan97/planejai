"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { DESTINATIONS, LISTED_IDS } from "@/data/destinations";
import { readTell, type TellSummary } from "../_ui/tell-store";
import { DATES_ANCHOR } from "./Planner";
import s from "../prototipo.module.css";

/**
 * "Entendi": what the free text gave. Above the form, or above the first question when the text had
 * everything the form asks (then "Corrigir" opens the form with it all filled in).
 */
const MONTHS_PT = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/**
 * `onlyMonth`: the trip has a month but no dates. When the text had everything, the form (and its dates
 * card) is skipped, so a traveler never saw where to give exact dates (interview, 06/12/2026): say the
 * engine picks the days and offer the dates in one tap.
 */
export function Understood({ fixHref, onlyMonth }: { fixHref: string | null; onlyMonth: number | null }) {
  const [tell, setTell] = useState<TellSummary | null>(null);
  useEffect(() => setTell(readTell()), []);
  if (!tell) return null;
  return (
    <div className={`${s.card} ${s.stackSm} ${s.enter}`} role="status">
      <strong>Entendi assim:</strong>
      {tell.chips.length ? (
        <ul className={s.tellChips}>
          {tell.chips.map((c) => (
            <li key={c} className={s.badge}>
              {c}
            </li>
          ))}
        </ul>
      ) : (
        <span className={`${s.small} ${s.muted}`}>Não consegui tirar muita coisa do texto. Complete abaixo, é rápido.</span>
      )}
      {tell.outside.length > 0 && (
        <p className={`${s.small} ${s.warnText}`} style={{ margin: 0 }}>
          Ainda não temos {listPt(shortOutside(tell.outside))}. Por enquanto, só {listPt(LISTED_IDS.map((id) => DESTINATIONS[id].name))}, com dados conferidos: deixei “Me
          recomende” marcado, e você pode escolher um deles abaixo.
        </p>
      )}
      {tell.unused && tell.unused.length > 0 && (
        <p className={`${s.small} ${s.muted}`} style={{ margin: 0 }}>
          Não consegui usar: {tell.unused.join("; ")}.
        </p>
      )}
      {tell.originAsked && !tell.originFound && (
        <p className={`${s.small} ${s.warnText}`} style={{ margin: 0 }}>
          Não achei a cidade “{tell.originAsked}”. Confira o campo “Saindo de”.
        </p>
      )}
      {tell.kidsWithoutAge > 0 && (
        <p className={`${s.small} ${s.warnText}`} style={{ margin: 0 }}>
          Faltou a idade de {tell.kidsWithoutAge === 1 ? "uma criança" : `${tell.kidsWithoutAge} crianças`}: ela muda praia, trilha e horários. Informe abaixo.
        </p>
      )}
      {tell.noDates ? (
        // Nothing about when in the text (tech lead, 08/12/2026): never name a month they did not say; dates in one tap.
        <div className={s.stackSm}>
          <p className={s.small} style={{ margin: 0 }}>
            Você não disse quando: indico o melhor período, com menos fila e chuva. Já tem as datas?
          </p>
          <DatesButton fixHref={fixHref} />
        </div>
      ) : onlyMonth !== null && (
        <div className={s.stackSm}>
          <p className={s.small} style={{ margin: 0 }}>
            Só o mês de {MONTHS_PT[onlyMonth - 1]}: escolho os dias com menos fila e chuva. Já tem as datas?
            {!fixHref && " Informe em “Quando e por quanto tempo?”, abaixo."}
          </p>
          {fixHref && (
            <Link className={`${s.btnSoft} ${s.understoodDates}`} href={`${fixHref}#${DATES_ANCHOR}`} transitionTypes={["back"]}>
              Informar as datas
            </Link>
          )}
        </div>
      )}
      {fixHref ? (
        <span className={`${s.small} ${s.muted}`}>
          Agora só o que ficou faltando.{" "}
          <Link className={`${s.link} ${s.linkInline}`} href={fixHref} transitionTypes={["back"]}>
            Corrigir algo
          </Link>
        </span>
      ) : (
        <span className={`${s.small} ${s.muted}`}>Confira e ajuste abaixo. Depois eu só pergunto o que ficou faltando.</span>
      )}
    </div>
  );
}

/**
 * "Informar as datas": back to the form on its dates card when the form was skipped; with the form below, the
 * same #datas glide in place (the dates card listens to the hash).
 */
function DatesButton({ fixHref }: { fixHref: string | null }) {
  return fixHref ? (
    <Link className={`${s.btnSoft} ${s.understoodDates}`} href={`${fixHref}#${DATES_ANCHOR}`} transitionTypes={["back"]}>
      Informar as datas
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
      Informar as datas
    </button>
  );
}

/** "Europa, Paris, França, Lisboa" → the cities, at most two: one clear sentence, not a list. */
const REGIONS = new Set(["Europa", "França", "Itália", "Portugal", "Chile"]);
const shortOutside = (items: string[]) => {
  const cities = items.filter((i) => !REGIONS.has(i));
  return (cities.length ? cities : items).slice(0, 2);
};
const listPt = (items: string[]) => (items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} e ${items.at(-1)}`);
