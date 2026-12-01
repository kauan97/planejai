"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { readTell, type TellSummary } from "../_ui/tell-store";
import s from "../prototipo.module.css";

/**
 * "Entendi": what the free text gave. Above the form, or above the first question when the text had
 * everything the form asks (then "Corrigir" opens the form with it all filled in).
 */
export function Understood({ fixHref }: { fixHref: string | null }) {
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
          Ainda não temos {listPt(shortOutside(tell.outside))}. Por enquanto, só Florianópolis, Bombinhas e Urubici, com dados conferidos: deixei “Me recomende” marcado, e você
          pode escolher um deles abaixo.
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
      {fixHref ? (
        <span className={`${s.small} ${s.muted}`}>
          Agora só o que ficou faltando.{" "}
          <Link className={s.link} href={fixHref} transitionTypes={["back"]}>
            Corrigir algo
          </Link>
        </span>
      ) : (
        <span className={`${s.small} ${s.muted}`}>Confira e ajuste abaixo. Depois eu só pergunto o que ficou faltando.</span>
      )}
    </div>
  );
}

/** "Europa, Paris, França, Lisboa" → the cities, at most two: one clear sentence, not a list. */
const REGIONS = new Set(["Europa", "França", "Itália", "Portugal", "Chile"]);
const shortOutside = (items: string[]) => {
  const cities = items.filter((i) => !REGIONS.has(i));
  return (cities.length ? cities : items).slice(0, 2);
};
const listPt = (items: string[]) => (items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} e ${items.at(-1)}`);
