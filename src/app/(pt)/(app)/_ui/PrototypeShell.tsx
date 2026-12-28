import { Suspense, ViewTransition, type ReactNode } from "react";
import { localePath, type Lang } from "@/i18n/lang";
import { GUIDES_PATH } from "@/content/pages";
import { uiOf } from "@/i18n/server";
import { BackButton, LanguageHint, LanguageLink, ThemeToggle, TripsLink } from "./AppChrome";
import { Icon, IconSprite } from "./Icon";
import { IntentLink } from "./IntentLink";
import { Logo } from "./Logo";
import s from "../prototipo.module.css";
import { SiteFooter } from "./SiteFooter";
import { NavPending } from "./NavPending";
import { JourneyListener } from "./JourneyListener";

/** The app's frame in both languages: app bar, screen transitions and the credits the licenses require. */
export function PrototypeShell({ lang, children }: { lang: Lang; children: ReactNode }) {
  const t = uiOf(lang);
  return (
    <div className={s.shell}>
      <IconSprite />
      <Suspense fallback={null}>
        <JourneyListener />
      </Suspense>
      <div className={s.backdrop} aria-hidden />
      <header className={s.appBar}>
        <div className={s.appBarInner}>
          <BackButton icon={<Icon name="arrowLeft" size={20} />} />
          <IntentLink href={localePath(lang, "/")} className={s.logo} aria-label={t.chrome.home} transitionTypes={["back"]}>
            <Logo className={s.logoSvg} />
          </IntentLink>
          <span className={s.spacer} />
          {/* Guides are in Portuguese only (for now): linked from both languages, plain links for crawlers. */}
          <IntentLink href={GUIDES_PATH} className={s.navLink} title={t.chrome.guidesTitle} aria-label={t.chrome.guidesTitle}>
            <Icon name="bookOpen" size={20} />
            <span className={s.navLinkText}>{t.chrome.guides}</span>
          </IntentLink>
          <LanguageLink icon={<Icon name="globe" size={18} />} />
          <TripsLink icon={<Icon name="bookmark" size={20} />} />
          <ThemeToggle sun={<Icon name="sun" size={20} />} moon={<Icon name="moon" size={20} />} />
        </div>
      </header>
      <LanguageHint />
      {/* Screen transitions: forward slides left, back slides right, anything else cross-fades. */}
      <ViewTransition default={{ forward: "vt-forward", back: "vt-back", swap: "none", default: "vt-fade" }}>
        <main className={s.main}>
          <NavPending label={lang === "es" ? "Cargando la página" : "Carregando a página"}>{children}</NavPending>
        </main>
      </ViewTransition>
      {/* The OSM credit the ODbL asks for, the sources page and the link groups (SiteFooter). */}
      <SiteFooter lang={lang} />
    </div>
  );
}
