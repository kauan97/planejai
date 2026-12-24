"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, type MouseEvent } from "react";
import s from "../prototipo.module.css";
import { track } from "./track";
import { contactMessage, contactPlace, showsFloating, whatsappLink, type ContactText } from "./whatsapp";

/** The WhatsApp glyph (Simple Icons "whatsapp", CC0), inline: no sprite on content pages. */
function Glyph({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden focusable="false">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z" />
    </svg>
  );
}

/**
 * "Fale com a gente" on WhatsApp (23/12/2026). `floating`: the round button on public pages (none on tool
 * screens, see showsFloating); `footer`: the link in the site footer, on every page; `inline`: a link inside a
 * page's text (the business form's intro). The server-rendered href
 * already works without JS; the tap only adds the guide's title to the message and counts the tap.
 */
export function WhatsAppButton({ number, text, variant }: { number: string; text: ContactText; variant: "floating" | "footer" | "inline" }) {
  const path = usePathname() ?? "/";
  const fab = useRef<HTMLAnchorElement>(null);
  // Phones: out of the way while reading down, back when scrolling up (ux-critic 23/12/2026: it sat on the text).
  useEffect(() => {
    const el = fab.current;
    if (!el) return;
    let last = window.scrollY;
    let queued = false;
    const onScroll = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        const y = window.scrollY;
        if (Math.abs(y - last) < 8) return;
        el.toggleAttribute("data-away", y > last && y > 120);
        last = y;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [path]);
  if (variant === "floating" && !showsFloating(path)) return null;

  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    e.currentTarget.href = whatsappLink(number, contactMessage(text, path, document.title));
    track("whatsapp", "-", undefined, variant === "footer" ? "rodape" : contactPlace(path));
  };
  const href = whatsappLink(number, contactMessage(text, path, null));

  if (variant === "inline")
    return (
      <a href={href} target="_blank" rel="noopener" className={s.waInline} onClick={onClick}>
        <Glyph size={18} />
        <span>{text.ask}</span>
      </a>
    );
  if (variant === "footer")
    return (
      <a href={href} target="_blank" rel="noopener" className={s.footerWhatsapp} onClick={onClick} title={text.label}>
        <Glyph size={16} />
        {text.short}
      </a>
    );
  return (
    <a href={href} target="_blank" rel="noopener" ref={fab} className={s.waFab} onClick={onClick} aria-label={text.label} title={text.label}>
      <Glyph size={26} />
      <span className={s.waFabText} aria-hidden>
        {text.short}
      </span>
    </a>
  );
}
