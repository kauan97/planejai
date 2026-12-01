"use client";

import { useState, type ReactNode } from "react";
import { useI18n } from "@/i18n/context";
import s from "../prototipo.module.css";

/** The link others get: "só para ver" (ver=1), without this device's saved-trip id. */
function viewLink(): string {
  const url = new URL(window.location.href);
  url.searchParams.delete("salva");
  url.searchParams.set("ver", "1");
  return url.toString();
}

/**
 * Two actions only: "Baixar PDF" and "Compartilhar". On phones the native share sheet already has
 * WhatsApp; where there is none (most desktops), a small menu offers "Copiar link" and WhatsApp.
 */
export function Actions({ title, icons }: { title: string; icons: { download: ReactNode; share: ReactNode; check: ReactNode; whatsapp: ReactNode } }) {
  const [copied, setCopied] = useState(false);
  const [menu, setMenu] = useState(false);
  const A = useI18n().t.actions;

  const share = async () => {
    if (navigator.share) {
      await navigator.share({ title, url: viewLink() }).catch(() => {});
      return;
    }
    setMenu((open) => !open);
  };
  const copy = async () => {
    await navigator.clipboard.writeText(viewLink()).catch(() => {});
    setCopied(true);
    setTimeout(() => {
      setCopied(false);
      setMenu(false);
    }, 1500);
  };

  return (
    <div className={s.actions}>
      <button type="button" className={s.btn} onClick={() => window.print()} title={A.pdfTitle}>
        {icons.download}
        {A.pdf}
      </button>
      <div className={s.shareWrap}>
        <button type="button" className={`${s.btnSoft} ${s.fill}`} onClick={share} aria-expanded={menu} aria-haspopup="menu">
          {icons.share}
          {A.share}
        </button>
        {menu && (
          <div className={s.shareMenu} role="menu">
            <button type="button" role="menuitem" onClick={copy} aria-live="polite">
              {copied ? icons.check : icons.share}
              {copied ? A.copied : A.copy}
            </button>
            <a
              role="menuitem"
              href="https://wa.me/"
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => {
                // Built on click: the link carries the current state of the trip.
                e.currentTarget.href = `https://wa.me/?text=${encodeURIComponent(`${title}\n${viewLink()}`)}`;
                setMenu(false);
              }}
            >
              {icons.whatsapp} {A.whatsapp}
            </a>
          </div>
        )}
      </div>
      <p className={s.printHint}>{A.printHint}</p>
    </div>
  );
}
