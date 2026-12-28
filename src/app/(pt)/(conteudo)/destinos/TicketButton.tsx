"use client";

import { useEffect, useState } from "react";
import { ticketDay, type TicketOffer } from "@/prototype/tickets";
import { isInternal } from "../../(app)/_ui/track";
import s from "../../(app)/prototipo.module.css";

/**
 * The sight's ticket on a guide or place page (docs/desenho-ingressos-afiliados.md). The offer comes from the server;
 * the page is static, so the device hides it (or only the coupon) when the check behind it expires before the next
 * build. No price and no percentage: the seller's page is the source of both.
 * `short`: in a list with several tickets the full notice comes once, above the list; each card keeps "Publicidade".
 */
export function TicketButton({ place, name, offer, short = false }: { place: string; name: string; offer: TicketOffer; short?: boolean }) {
  const [today, setToday] = useState<string | null>(null);
  useEffect(() => setToday(ticketDay()), []);
  if (today && today > offer.until) return null;
  const coupon = offer.coupon && offer.couponUntil && (!today || today <= offer.couponUntil) ? offer.coupon : null;
  const count = () => {
    if (isInternal()) return;
    try {
      navigator.sendBeacon?.("/api/ingresso", new Blob([JSON.stringify({ place, seller: offer.seller, source: "guia" })], { type: "text/plain" }));
    } catch {}
  };
  return (
    <div style={{ marginTop: 8 }}>
      <a className={s.btnSoft} href={offer.url} target="_blank" rel="sponsored nofollow noopener" onClick={count}>
        <span aria-hidden="true">★ </span>
        Ver ingresso ({offer.label})
        <span className={s.srOnly}> de {name}, parceiro do Roteiro SC, abre em nova aba</span>
      </a>
      <p className={`${s.small} ${s.muted}`} style={{ margin: "6px 0 0" }} data-nosnippet="">
        {short ? (
          <>
            Publicidade{coupon && <> · cupom <strong>{coupon}</strong></>}
          </>
        ) : (
          <>
            {coupon && (
              <>
                Use o cupom <strong>{coupon}</strong> no carrinho.{" "}
              </>
            )}
            Publicidade: link de parceiro, que ajuda a manter o Roteiro SC grátis.
          </>
        )}
      </p>
    </div>
  );
}
