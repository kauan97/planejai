"use client";

import { useState, type ReactNode } from "react";
import s from "../prototipo.module.css";

/** The link others get: "só para ver" (ver=1), without this device's saved-trip id. */
function viewLink(): string {
  const url = new URL(window.location.href);
  url.searchParams.delete("salva");
  url.searchParams.set("ver", "1");
  return url.toString();
}

export function Actions({ title, icons }: { title: string; icons: { download: ReactNode; share: ReactNode; check: ReactNode; whatsapp: ReactNode } }) {
  const [copied, setCopied] = useState(false);

  const share = async () => {
    const url = viewLink();
    if (navigator.share) {
      await navigator.share({ title, url }).catch(() => {});
      return;
    }
    await navigator.clipboard.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={s.actions}>
      <button type="button" className={s.btn} onClick={() => window.print()}>
        {icons.download}
        Baixar PDF
      </button>
      <button type="button" className={s.btnSoft} onClick={share} aria-live="polite">
        {copied ? icons.check : icons.share}
        {copied ? "Link copiado" : "Compartilhar"}
      </button>
      <p className={s.shareRow}>
        <a
          className={s.link}
          href="https://wa.me/"
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => {
            // Built on click: the link carries the current state of the trip.
            e.currentTarget.href = `https://wa.me/?text=${encodeURIComponent(`${title}\n${viewLink()}`)}`;
          }}
        >
          {icons.whatsapp} Enviar no WhatsApp
        </a>
        <span className={s.printHint}>Para o PDF: em “Impressora”, escolha “Salvar como PDF”.</span>
      </p>
    </div>
  );
}
