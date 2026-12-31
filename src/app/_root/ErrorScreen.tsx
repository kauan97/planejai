"use client";

import { useEffect } from "react";
import { ERROR_TEXT } from "@/i18n/error-text";
import type { Lang } from "@/i18n/lang";
import s from "../(pt)/(app)/prototipo.module.css";
import { reportScreenError } from "./report-error";

/**
 * What the person sees when a page breaks (31/12/2026), inside the site's header and footer. "Tentar de novo" reloads
 * instead of React's reset(): the whole trip is in the address, and a reload also fetches the new files when the page
 * broke because a deploy replaced them. The way home is a plain <a> for the same reason.
 */
export function ErrorScreen({ error, lang }: { error: unknown; lang: Lang }) {
  const t = ERROR_TEXT[lang];
  useEffect(() => reportScreenError(error), [error]);
  return (
    <section className={`${s.guideNarrow} ${s.contentPage}`}>
      <div role="alert">
        <h1 className={s.contentH1}>{t.title}</h1>
        <p>{t.body}</p>
      </div>
      <div className={s.errorActions}>
        <button type="button" className={s.btn} onClick={() => location.reload()}>
          {t.retry}
        </button>
        <a className={s.btnSoft} href={lang === "es" ? "/es" : "/"}>
          {t.home}
        </a>
      </div>
    </section>
  );
}
