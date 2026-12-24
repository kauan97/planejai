"use client";

import { useContext, useEffect } from "react";
import { useI18n } from "@/i18n/context";
import type { Itinerary } from "@/prototype/engine";
import { Icon } from "../_ui/Icon";
import { track } from "../_ui/track";
import s from "../prototipo.module.css";
import r from "./RegisteredStay.module.css";
import { ReplaceContext } from "./replace";
import { stayMessage, stayReasons, stayWhatsappLink, type StayTrip } from "./registered-stay";

type Card = Itinerary["registered"][number];

/**
 * "Sugestão cadastrada no Roteiro SC" (docs/desenho-hospedagem-cadastrada.md, 24/12/2026): up to two cards on top of
 * "Onde ficar", only when a registered lodging fits the trip. Never a price or availability, never "parceiro" (that
 * word is for affiliate links). Counted shown once per tab and trip, and by button.
 */
export function RegisteredStays({
  cards,
  destino,
  neighborhoodName,
  trip,
  needs,
  tripKey,
}: {
  cards: Itinerary["registered"];
  destino: string;
  neighborhoodName: (id: string | null) => string | null;
  trip: StayTrip;
  needs: { pet: boolean; mobilidade: boolean; kids: boolean };
  tripKey: string;
}) {
  const { t } = useI18n();
  const S = t.itinerary.stay;
  const ids = cards.map((c) => c.place.id).join(",");
  useEffect(() => {
    for (const id of ids.split(",").filter(Boolean)) track("cadastrada", destino, `${id}|${tripKey}`, `${id}-exibida`);
  }, [ids, destino, tripKey]);
  if (!cards.length) return null;
  return (
    <section className={r.list} aria-label={S.heading}>
      {cards.map((card) => (
        <StayCard key={card.place.id} card={card} destino={destino} area={neighborhoodName(card.place.neighborhood)} trip={trip} needs={needs} />
      ))}
    </section>
  );
}

function StayCard({ card, destino, area, trip, needs }: { card: Card; destino: string; area: string | null; trip: StayTrip; needs: { pet: boolean; mobilidade: boolean; kids: boolean } }) {
  const { t, T } = useI18n();
  const S = t.itinerary.stay;
  const replace = useContext(ReplaceContext);
  const { place, stay } = card;
  const id = place.id;
  // Capacity and distance are in "Por que esta?": the top says only what it is and where (ux-critic, 24/12/2026).
  const facts = [T.lodgingType[place.tags.tourism ?? ""] ?? t.itinerary.lodgingFallback, ...(area ? [area] : [])];
  const contact = stay.whatsapp ? { href: stayWhatsappLink(stay.whatsapp, stayMessage(S, trip)), label: S.whatsapp, kind: "whatsapp" as const } : stay.listing ? { href: stay.listing, label: S.listing, kind: "anuncio" as const } : null;
  const stayHere = () => {
    track("cadastrada", destino, undefined, `${id}-ficar`);
    const url = new URL(window.location.href);
    url.searchParams.set("hosp", id);
    url.searchParams.delete("fixo"); // a new base makes a fresh itinerary, as in "Já tenho hospedagem"
    replace(`${url.pathname}${url.search}`);
  };
  return (
    <article className={r.card} aria-labelledby={`stay-${id}`}>
      <p className={r.tag}>{t.itinerary.ownerSource}</p>
      <div className={r.top}>
        {stay.photo && (
          <img className={r.photo} src={stay.photo.src} width={stay.photo.width} height={stay.photo.height} alt={stay.photo.alt} loading="lazy" decoding="async" title={S.photoCredit} />
        )}
        <div className={r.body}>
          <h4 className={r.name} id={`stay-${id}`}>
            {place.name}
          </h4>
          <p className={`${s.small} ${s.muted} ${r.line}`}>{facts.join(" · ")}</p>
          {stay.cadastur && <p className={`${s.tiny} ${r.line}`}>{S.cadastur}</p>}
        </div>
      </div>
      <p className={`${s.small} ${r.why}`}>
        <strong>{S.why}</strong> {stayReasons(S, card, needs)}
      </p>
      <div className={r.actions}>
        {contact && (
          <a className={`${s.btnSoft} ${r.action}`} href={contact.href} target="_blank" rel="nofollow noopener" onClick={() => track("cadastrada", destino, undefined, `${id}-${contact.kind}`)}>
            <Icon name={contact.kind === "whatsapp" ? "message" : "externalLink"} size={18} />
            {contact.label}
            <span className={s.srOnly}>{t.common.newTab}</span>
          </a>
        )}
        <button type="button" className={`${s.btnGhost} ${r.action}`} onClick={stayHere} title={S.stayHereHint(place.name)}>
          <Icon name="house" size={18} />
          {S.stayHere}
        </button>
      </div>
      <p className={`${s.muted} ${r.note}`}>{S.notPaid}</p>
    </article>
  );
}
