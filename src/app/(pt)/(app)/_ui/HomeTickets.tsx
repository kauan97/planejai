"use client";

import { useEffect, useState } from "react";
import { ticketDay, type TicketOffer } from "@/prototype/tickets";
import { CopyCoupon } from "./CopyCoupon";
import { Icon } from "./Icon";
import { isInternal } from "./track";
import s from "../prototipo.module.css";

export type HomeTicket = { id: string; name: string; city?: string | undefined; offer: TicketOffer };

/** What is still on sale today, on this device. */
function useValid(tickets: HomeTicket[]) {
  const [today, setToday] = useState<string | null>(null);
  useEffect(() => setToday(ticketDay()), []);
  return { today, valid: tickets.filter((t) => !today || today <= t.offer.until) };
}

/** One quiet line in the hero: the block below starts past the first screen of a phone. */
export function TicketJump({ tickets, area }: { tickets: HomeTicket[]; area: string }) {
  const { today, valid } = useValid(tickets);
  if (!valid.length) return null;
  const coupon = valid.some(({ offer }) => offer.coupon && offer.couponUntil && (!today || today <= offer.couponUntil));
  return (
    <a className={s.ticketJump} href="#ingressos">
      {coupon && <Icon name="ticketPercent" size={20} />}
      {coupon && "Tem cupom? "}Ingressos em {area} <span aria-hidden="true">↓</span>
    </a>
  );
}

/**
 * Tickets on the Portuguese home (28/12/2026, docs/desenho-ingressos-afiliados.md): who comes from the Instagram bio
 * looking for the coupon and lands here instead of the seller. Straight to the seller with our link. The home is
 * static, so the device hides what expired since the build. No price and no percentage: the seller is their source.
 */
export function HomeTickets({ tickets, area }: { tickets: HomeTicket[]; area: string }) {
  const { today, valid } = useValid(tickets);
  if (!valid.length) return null;
  const codeOf = ({ offer }: HomeTicket) => (offer.coupon && offer.couponUntil && (!today || today <= offer.couponUntil) ? offer.coupon : null);
  // One code for every ticket: said once, above the list. Otherwise each ticket shows its own.
  const codes = new Set(valid.map(codeOf));
  const shared = codes.size === 1 ? [...codes][0]! : null;
  // Same for the seller: named once in the line above the list.
  const sellers = new Set(valid.map((t) => t.offer.label));
  const seller = sellers.size === 1 ? [...sellers][0]! : null;
  const count = (t: HomeTicket) => {
    if (isInternal()) return;
    try {
      navigator.sendBeacon?.("/api/ingresso", new Blob([JSON.stringify({ place: t.id, seller: t.offer.seller, source: "home" })], { type: "text/plain" }));
    } catch {}
  };
  return (
    <section className={s.homeTickets} aria-labelledby="ingressos" data-nosnippet="">
      <div className={s.homeTicketsHead}>
        <h2 id="ingressos" className={s.h2}>
          Ingressos em {area}
        </h2>
        {shared && <CopyCoupon code={shared} icon={<Icon name="ticketPercent" size={24} />} />}
      </div>
      <p className={`${s.small} ${s.muted}`}>
        {shared && "Copie o cupom e cole no carrinho. "}
        {seller && `Venda pela ${seller}. `}★ Links de parceiro, que ajudam a manter o Roteiro SC grátis.
      </p>
      <ul className={s.homeTicketList}>
        {valid.map((t) => {
          const own = shared ? null : codeOf(t);
          return (
            <li key={t.id}>
              <a className={s.homeTicket} href={t.offer.url} target="_blank" rel="sponsored nofollow noopener" onClick={() => count(t)}>
                <span>
                  <strong>
                    <span aria-hidden="true">★ </span>
                    {t.name}
                  </strong>
                  {(t.city || !seller || own) && <span className={`${s.small} ${s.muted}`}>{[t.city && `em ${t.city}`, !seller && t.offer.label, own && `cupom ${own}`].filter(Boolean).join(" · ")}</span>}
                  <span className={s.srOnly}>, parceiro do Roteiro SC, abre em nova aba</span>
                </span>
                <span className={s.homeTicketGo} aria-hidden="true">Ver ›</span>
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
