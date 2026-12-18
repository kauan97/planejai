"use client";

import Link from "next/link";
import { useContext, useEffect, useState, type ReactNode } from "react";
import {
  getTrip,
  saveTrip,
  updateTrip,
  type TripFacts,
} from "@/prototype/saved-trips";
import s from "../prototipo.module.css";
import { ReplaceContext } from "./replace";
import { useI18n } from "@/i18n/context";
import { track } from "../_ui/track";

/**
 * "Salvar em Minhas viagens": keeps the trip on this device (no account). Once saved, the URL carries
 * `salva=<id>` and every swap or edit updates the saved copy ("Salva agora"), with no Save button.
 */
export function SaveTrip({
  savedId,
  facts,
  defaultName,
  icon,
}: {
  savedId: string | null;
  facts: TripFacts;
  defaultName: string;
  icon: ReactNode;
}) {
  const replace = useContext(ReplaceContext);
  const [saved, setSaved] = useState(false);
  const [failed, setFailed] = useState(false);
  const { t, path } = useI18n();
  const S = t.save;

  // Keep the saved copy in step with the screen. A link with someone else's `salva` id is just a link.
  useEffect(() => {
    if (!savedId || !getTrip(savedId)) return setSaved(false);
    setSaved(
      updateTrip(savedId, {
        query: facts.query,
        destino: facts.destino,
        dias: facts.dias,
        mes: facts.mes,
        inicio: facts.inicio,
        people: facts.people,
      }),
    );
  }, [
    savedId,
    facts.query,
    facts.destino,
    facts.dias,
    facts.mes,
    facts.inicio,
    facts.people,
  ]);

  const save = () => {
    const trip = saveTrip(facts, defaultName);
    if (!trip) return setFailed(true);
    // Funnel and admin metrics: the click only (the copy stays on this device; nothing says the person came back).
    track("salvar", facts.destino);
    const url = new URL(window.location.href);
    url.searchParams.set("salva", trip.id);
    replace(`${url.pathname}${url.search}`);
  };

  if (saved)
    return (
      <p className={`${s.savedBadge} ${s.noPrint}`} role="status">
        {icon}
        <span>
          {S.saved}{" "}
          <Link className={s.link} href={path("/viagens")}>
            {S.trips}
          </Link>
        </span>
      </p>
    );
  // One compact button; the "no account, this device only" explanation is its tooltip, not a paragraph.
  return (
    <div className={`${s.stackSm} ${s.noPrint} ${s.saveWrap}`}>
      <button
        type="button"
        className={`${s.btnSoft} ${s.tapTarget} ${s.saveBtn}`}
        onClick={save}
        title={S.title}
      >
        {icon} {S.button}
      </button>
      {failed && (
        <span className={`${s.tiny} ${s.warnText}`} role="status">
          {S.failed}
        </span>
      )}
    </div>
  );
}
