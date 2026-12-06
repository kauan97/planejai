import Link from "next/link";
import { ViewTransition, type ReactNode } from "react";
import { localePath, type Lang } from "@/i18n/lang";
import { footerAreas, GUIDES_PATH } from "@/content/pages";
import { uiOf } from "@/i18n/server";
import { BackButton, LanguageHint, LanguageLink, ThemeToggle, TripsLink } from "./AppChrome";
import { Icon, IconSprite } from "./Icon";
import { LogoMark } from "./Logo";
import s from "../prototipo.module.css";
import { SocialLinks } from "./SocialLinks";

/** The app's frame in both languages: app bar, screen transitions and the credits the licenses require. */
export function PrototypeShell({ lang, children }: { lang: Lang; children: ReactNode }) {
  const t = uiOf(lang);
  return (
    <div className={s.shell}>
      <IconSprite />
      <div className={s.backdrop} aria-hidden />
      <header className={s.appBar}>
        <div className={s.appBarInner}>
          <BackButton icon={<Icon name="arrowLeft" size={20} />} />
          <Link href={localePath(lang, "/")} className={s.logo} aria-label={t.chrome.home} transitionTypes={["back"]}>
            <LogoMark className={s.logoMark} />
            <span>
              Roteiro <b>SC</b>
            </span>
          </Link>
          <span className={s.spacer} />
          {/* Guides are in Portuguese only (for now): linked from both languages, plain links for crawlers. */}
          <Link href={GUIDES_PATH} className={s.navLink} title={t.chrome.guidesTitle} aria-label={t.chrome.guidesTitle}>
            <Icon name="bookOpen" size={20} />
            <span className={s.navLinkText}>{t.chrome.guides}</span>
          </Link>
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
      {/*
        One discreet line: the OSM credit the ODbL asks for (with its link) and the page with every source
        and every photo's author and license (CC licenses accept a link to a page with the information).
      */}
      <footer className={s.footer}>
        {t.footer.data}{" "}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">
          {t.footer.osm}
        </a>{" "}
        · <Link href={localePath(lang, "/creditos")}>{t.footer.sources}</Link>
        {" "}
        · <Link href={GUIDES_PATH}>{t.footer.guides}</Link> · <Link href="/sobre">{t.footer.about}</Link> · <Link href="/privacidade">{t.footer.privacy}</Link> ·{" "}
        <Link href="/termos">{t.footer.terms}</Link>
        <SocialLinks label={t.footer.social} />
        {/* The guides are in Portuguese only. */}
        {lang === "pt" && (
          <span className={s.footerAreas}>
            Guias:{" "}
            {footerAreas().map((a, i) => (
              <span key={a.href}>
                {i > 0 && " · "}
                <Link href={a.href} prefetch={false}>
                  {a.label}
                </Link>
              </span>
            ))}
          </span>
        )}
      </footer>
    </div>
  );
}
