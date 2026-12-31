"use client";

import { useEffect } from "react";
import { ERROR_TEXT } from "@/i18n/error-text";
import { HTML_LANG } from "@/i18n/lang";
import { reportScreenError } from "./_root/report-error";

/**
 * Last resort: the layout itself broke, so there is no header, stylesheet or provider here, only this file.
 * The language comes from the address, read in the browser (on the server it falls back to Portuguese).
 */
export default function GlobalError({ error }: { error: Error }) {
  const lang = typeof location !== "undefined" && /^\/es(\/|$)/.test(location.pathname) ? "es" : "pt";
  const t = ERROR_TEXT[lang];
  useEffect(() => reportScreenError(error), [error]);
  const button = { display: "inline-block", minHeight: 48, padding: "12px 20px", borderRadius: 12, font: "inherit", fontWeight: 600, cursor: "pointer", boxSizing: "border-box", textDecoration: "none" } as const;
  return (
    <html lang={HTML_LANG[lang]} suppressHydrationWarning>
      <body style={{ margin: 0, background: "#f4f7f9", color: "#12303f", fontFamily: "system-ui, sans-serif", lineHeight: 1.5 }} suppressHydrationWarning>
        <title>{t.title}</title>
        <main style={{ maxWidth: 520, margin: "0 auto", padding: "64px 20px" }}>
          <p style={{ margin: 0, fontWeight: 700, color: "#0b6fa4" }}>Roteiro SC</p>
          <div role="alert">
            <h1 style={{ fontSize: 28, lineHeight: 1.2, margin: "12px 0" }}>{t.title}</h1>
            <p>{t.body}</p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 24 }}>
            <button type="button" onClick={() => location.reload()} style={{ ...button, border: 0, background: "#0b6fa4", color: "#fff" }}>
              {t.retry}
            </button>
            {/* A plain link: the router may be what broke. */}
            <a href={lang === "es" ? "/es" : "/"} style={{ ...button, border: "1px solid #0b6fa4", background: "#fff", color: "#0b6fa4" }}>
              {t.home}
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
