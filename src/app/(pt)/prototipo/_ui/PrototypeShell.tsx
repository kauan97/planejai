import Link from "next/link";
import { ViewTransition, type ReactNode } from "react";
import { localePath, type Lang } from "@/i18n/lang";
import { uiOf } from "@/i18n/server";
import { BackButton, LanguageHint, LanguageLink, ThemeToggle, TripsLink } from "./AppChrome";
import { Icon, IconSprite } from "./Icon";
import s from "../prototipo.module.css";

/** The prototype's frame in both languages: app bar, screen transitions and the credits the licenses require. */
export function PrototypeShell({ lang, children }: { lang: Lang; children: ReactNode }) {
  const t = uiOf(lang);
  return (
    <div className={s.shell}>
      <IconSprite />
      <div className={s.backdrop} aria-hidden />
      <header className={s.appBar}>
        <div className={s.appBarInner}>
          <BackButton icon={<Icon name="arrowLeft" size={20} />} />
          <Link href={localePath(lang, "/prototipo")} className={s.logo} aria-label={t.chrome.home} transitionTypes={["back"]}>
            Planeja<b>í</b>
          </Link>
          <span className={s.spacer} />
          <span className={s.pill} title={t.chrome.prototypeTitle}>
            {t.chrome.prototype}
          </span>
          <LanguageLink icon={<Icon name="globe" size={18} />} />
          <TripsLink icon={<Icon name="bookmark" size={20} />} />
          <ThemeToggle sun={<Icon name="sun" size={20} />} moon={<Icon name="moon" size={20} />} />
        </div>
      </header>
      <LanguageHint />
      {/* Screen transitions: forward slides left, back slides right, anything else cross-fades. */}
      <ViewTransition default={{ forward: "vt-forward", back: "vt-back", swap: "none", default: "vt-fade" }}>
        <main className={s.main}>{children}</main>
      </ViewTransition>
      {/* The attributions the licenses require stay visible in one line; the full text opens on tap. */}
      <footer className={s.footer}>
        <details>
          <summary>
            ©{" "}
            <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">
              {t.footer.osm}
            </a>{" "}
            · Overture Maps · Open-Meteo · Wikimedia Commons · <u>{t.footer.sources}</u>
          </summary>
          <p>
            {t.footer.places}{" "}
            <a href="https://overturemaps.org" target="_blank" rel="noopener">
              Overture Maps Foundation
            </a>{" "}
            (CDLA-Permissive-2.0) · {t.footer.climate} <a href="https://open-meteo.com/">Open-Meteo</a> (CC BY 4.0) · {t.footer.photos} · {t.footer.sunset}{" "}
            {t.footer.prices} {t.footer.reasons}
          </p>
        </details>
      </footer>
    </div>
  );
}
