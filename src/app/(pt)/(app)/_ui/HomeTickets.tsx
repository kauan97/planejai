"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { TICKET_IMAGE } from "@/prototype/ticket-image-size";
import { ticketDay, type TicketOffer } from "@/prototype/tickets";
import { CopyCoupon } from "./CopyCoupon";
import { Icon } from "./Icon";
import { TapLabel } from "./TapLabel";
import { useTicketTap } from "./ticket-tap";
import s from "../prototipo.module.css";

/** `credit`: the photo's "i", rendered on the server; none on a drawing. */
export type HomeTicket = { id: string; name: string; offer: TicketOffer; image?: string | undefined; credit?: ReactNode };
export type HomeTicketCity = { city: string; tickets: HomeTicket[] };

/**
 * The one shown above the tabs (tech lead, 02/01/2027): the state's biggest park was only behind the "Penha" tab, and
 * who visits Balneário Camboriú does not know it is there. An editorial pick, never by commission. It stays in its
 * tab too: hiding the card when that tab opens would pull the tabs from under the finger.
 */
const FEATURED = { id: "beto-carrero-world", line: "Em Penha, perto de Balneário Camboriú. Reserve o dia inteiro." };

/** What is still on sale today, on this device; a city with nothing left loses its tab. */
function useValid(cities: HomeTicketCity[]) {
  const [today, setToday] = useState<string | null>(null);
  useEffect(() => setToday(ticketDay()), []);
  const valid = cities.map((c) => ({ ...c, tickets: c.tickets.filter((t) => !today || today <= t.offer.until) })).filter((c) => c.tickets.length);
  return { valid, area: valid.length === 1 ? valid[0]!.city : "Santa Catarina", codeOf: ({ offer }: HomeTicket) => (offer.coupon && offer.couponUntil && (!today || today <= offer.couponUntil) ? offer.coupon : null) };
}

/** One quiet line in the hero: the block below starts past the first screen of a phone. */
export function TicketJump({ cities }: { cities: HomeTicketCity[] }) {
  const { valid, area, codeOf } = useValid(cities);
  if (!valid.length) return null;
  const coupon = valid.some((c) => c.tickets.some(codeOf));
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
 *
 * One tab per city since 29/12/2026. The coupon stays outside the panels and sticks under the app bar, so it is in
 * sight in every tab and down the list. Every panel is in the HTML; the images of a hidden one do not load.
 */
export function HomeTickets({ cities }: { cities: HomeTicketCity[] }) {
  const { valid, area, codeOf } = useValid(cities);
  const [chosen, setChosen] = useState<string | null>(null);
  const tabs = useRef<HTMLDivElement>(null);
  const { opening, tap } = useTicketTap("home");
  if (!valid.length) return null;
  const selected = Math.max(0, valid.findIndex((c) => c.city === chosen));
  const all = valid.flatMap((c) => c.tickets);
  const featured = valid.length > 1 ? all.find((t) => t.id === FEATURED.id) : undefined;
  // One code for every ticket: said once, above the tabs. Otherwise each ticket shows its own.
  const codes = new Set(all.map(codeOf));
  const shared = codes.size === 1 ? [...codes][0]! : null;
  // Same for the seller: named once in the line above the tabs.
  const sellers = new Set(all.map((t) => t.offer.label));
  const seller = sellers.size === 1 ? [...sellers][0]! : null;
  const onKey = (e: KeyboardEvent) => {
    const last = valid.length - 1;
    const to = { ArrowRight: selected === last ? 0 : selected + 1, ArrowLeft: selected === 0 ? last : selected - 1, Home: 0, End: last }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    setChosen(valid[to]!.city);
    tabs.current?.querySelectorAll<HTMLElement>("[role=tab]")[to]?.focus();
  };
  return (
    <section className={s.homeTickets} aria-labelledby="ingressos" data-nosnippet="">
      <h2 id="ingressos" className={s.h2}>
        Ingressos em {area}
      </h2>
      {shared && (
        <div className={s.couponBar}>
          <CopyCoupon code={shared} icon={<Icon name="ticketPercent" size={24} />} />
        </div>
      )}
      <p className={`${s.small} ${s.muted}`}>★ Links de parceiro, que ajudam a manter o Roteiro SC grátis.</p>
      {featured && (
        <div className={s.ticketFeatured}>
          <a className={s.ticketTile} href={featured.offer.url} target="_blank" rel="sponsored nofollow noopener" onClick={() => tap(featured.id, featured.offer.seller)}>
            {featured.image && <img src={featured.image} {...TICKET_IMAGE} alt="" loading="lazy" decoding="async" />}
            <span className={s.ticketTileText}>
              <span>
                <strong>
                  <span aria-hidden="true">★ </span>
                  {featured.name}
                </strong>
                <span className={`${s.small} ${s.muted}`}>{FEATURED.line}</span>
                <span className={s.srOnly}>, parceiro do Roteiro SC, abre em nova aba</span>
              </span>
              <span className={s.homeTicketGo} aria-hidden="true"><TapLabel opening={opening === featured.id}>Ver ingresso</TapLabel></span>
            </span>
          </a>
          {featured.credit && <div className={s.ticketTileCredit}>{featured.credit}</div>}
        </div>
      )}
      {featured && <p className={s.ticketBy}>Por cidade</p>}
      {valid.length > 1 && (
        <div ref={tabs} className={s.ticketTabs} role="tablist" aria-label="Ingressos por cidade" onKeyDown={onKey}>
          {valid.map((c, i) => (
            <button key={c.city} type="button" role="tab" id={`ingressos-aba-${i}`} aria-controls={`ingressos-cidade-${i}`} aria-selected={i === selected} tabIndex={i === selected ? 0 : -1} onClick={() => setChosen(c.city)}>
              {c.city}
            </button>
          ))}
        </div>
      )}
      {valid.map((c, i) => (
        <div key={c.city} id={`ingressos-cidade-${i}`} hidden={i !== selected} {...(valid.length > 1 && { role: "tabpanel", "aria-labelledby": `ingressos-aba-${i}` })}>
          <ul className={s.ticketTiles}>
            {c.tickets.map((t) => {
              const own = shared ? null : codeOf(t);
              return (
                <li key={t.id}>
                  <a className={s.ticketTile} href={t.offer.url} target="_blank" rel="sponsored nofollow noopener" onClick={() => tap(t.id, t.offer.seller)}>
                    {t.image && <img src={t.image} {...TICKET_IMAGE} alt="" loading="lazy" decoding="async" />}
                    <span className={s.ticketTileText}>
                      <span>
                        <strong>
                          <span aria-hidden="true">★ </span>
                          {t.name}
                        </strong>
                        {(!seller || own) && <span className={`${s.small} ${s.muted}`}>{[!seller && t.offer.label, own && `cupom ${own}`].filter(Boolean).join(" · ")}</span>}
                        <span className={s.srOnly}>, parceiro do Roteiro SC, abre em nova aba</span>
                      </span>
                      <span className={s.homeTicketGo} aria-hidden="true"><TapLabel opening={opening === t.id}>Ver ingresso</TapLabel></span>
                    </span>
                  </a>
                  {t.credit && <div className={s.ticketTileCredit}>{t.credit}</div>}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      <p className={s.srOnly} role="status">
        {opening && `Abrindo ${all.find((t) => t.id === opening)?.name ?? ""}`}
      </p>
      {(shared || seller) && (
        <p className={`${s.small} ${s.muted}`}>
          {seller && `Venda pela ${seller}. `}
          {shared && "O cupom já vai no link; se o desconto não aparecer, cole no carrinho."}
        </p>
      )}
    </section>
  );
}
