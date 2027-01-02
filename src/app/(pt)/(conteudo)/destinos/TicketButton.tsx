"use client";

import { useEffect, useState } from "react";
import { ticketDay, type TicketOffer } from "@/prototype/tickets";
import { CopyCoupon } from "../../(app)/_ui/CopyCoupon";
import { TapLabel } from "../../(app)/_ui/TapLabel";
import { useTicketTap } from "../../(app)/_ui/ticket-tap";
import s from "../../(app)/prototipo.module.css";

/**
 * The sight's ticket on a guide or place page (docs/desenho-ingressos-afiliados.md). The offer comes from the server;
 * the page is static, so the device hides it (or only the coupon) when the check behind it expires before the next
 * build. No price and no percentage: the seller's page is the source of both.
 * `short`: in a list with several tickets the full notice comes once, above the list; each card keeps "Link de parceiro".
 */
export function TicketButton({ place, name, offer, short = false }: { place: string; name: string; offer: TicketOffer; short?: boolean }) {
  const [today, setToday] = useState<string | null>(null);
  const { opening, tap } = useTicketTap("guia");
  useEffect(() => setToday(ticketDay()), []);
  if (today && today > offer.until) return null;
  const coupon = offer.coupon && offer.couponUntil && (!today || today <= offer.couponUntil) ? offer.coupon : null;
  return (
    <div className={s.ticketCard}>
      {coupon && <CopyCoupon code={coupon} />}
      <a className={s.ticketBuy} href={offer.url} target="_blank" rel="sponsored nofollow noopener" onClick={() => tap(place, offer.seller)}>
        <span aria-hidden="true">★ </span>
        <TapLabel opening={opening === place}>{`Ver ingresso${short ? "" : ` (${offer.label})`}`}</TapLabel>
        <span className={s.srOnly}> de {name}, parceiro do Roteiro SC, abre em nova aba</span>
      </a>
      <span className={s.srOnly} role="status">
        {opening && `Abrindo ${name}`}
      </span>
      <p className={s.ticketNote} data-nosnippet="">
        {short ? `${offer.label} · link de parceiro` : <>{coupon && "O cupom já vai no link; se o desconto não aparecer, cole no carrinho. "}Link de parceiro, que ajuda a manter o Roteiro SC grátis.</>}
      </p>
    </div>
  );
}

/** Tickets of the sights a text block talks about: one card, one coupon, a named button for each sight. */
export function TicketList({ tickets }: { tickets: { place: string; name: string; offer: TicketOffer }[] }) {
  const [today, setToday] = useState<string | null>(null);
  const { opening, tap } = useTicketTap("guia");
  useEffect(() => setToday(ticketDay()), []);
  const valid = tickets.filter((t) => !today || today <= t.offer.until);
  if (valid.length === 0) return null;
  // One coupon for the whole card: only while every sight in it takes the same code.
  const codes = new Set(valid.map(({ offer: o }) => (o.coupon && o.couponUntil && (!today || today <= o.couponUntil) ? o.coupon : null)));
  const coupon = codes.size === 1 ? [...codes][0] : null;
  return (
    <div className={s.ticketCard}>
      <strong className={s.ticketTitle}>{valid.length > 1 ? "Ingressos" : "Ingresso"}</strong>
      {coupon && <CopyCoupon code={coupon} />}
      {valid.map(({ place, name, offer }) => (
        <a key={place} className={s.ticketBuy} href={offer.url} target="_blank" rel="sponsored nofollow noopener" onClick={() => tap(place, offer.seller)}>
          <span aria-hidden="true">★ </span>
          <span className={s.srOnly}>Ver ingresso de </span>
          <TapLabel opening={opening === place}>{name}</TapLabel>
          <span className={s.srOnly}>, parceiro do Roteiro SC, abre em nova aba</span>
        </a>
      ))}
      <span className={s.srOnly} role="status">
        {opening && `Abrindo ${valid.find((t) => t.place === opening)?.name ?? ""}`}
      </span>
      <p className={s.ticketNote} data-nosnippet="">
        Pela {[...new Set(valid.map((t) => t.offer.label))].join(" e ")}. {coupon && "O cupom já vai no link; se o desconto não aparecer, cole no carrinho. "}★ Link de parceiro, que ajuda a manter o Roteiro SC grátis.
      </p>
    </div>
  );
}
