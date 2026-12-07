"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { listTrips } from "@/prototype/saved-trips";
import { listSavedGuides } from "@/prototype/saved-guides";
import { useI18n } from "@/i18n/context";
import { localePath, stripLocale } from "@/i18n/lang";
import { useEffect, useState, type ReactNode } from "react";
import s from "../prototipo.module.css";

/** History back keeps the URL state (quiz answers, swaps). Without history, goes to the prototype home. */
export function BackButton({ icon }: { icon: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { t, path } = useI18n();
  if (stripLocale(pathname) === "/") return null;
  return (
    <button
      type="button"
      className={s.iconBtn}
      aria-label={t.chrome.back}
      onClick={() => (window.history.length > 1 ? router.back() : router.push(path("/"), { transitionTypes: ["back"] }))}
    >
      {icon}
    </button>
  );
}

type Theme = "light" | "dark";
const KEY = "planejai-theme";
const THEME_COLOR: Record<Theme, string> = { light: "#f4f7f9", dark: "#0b1419" };

/** Light is the default; dark is an explicit choice, remembered on this device. */
export function ThemeToggle({ sun, moon }: { sun: ReactNode; moon: ReactNode }) {
  const { t } = useI18n();
  return <ThemeButton sun={sun} moon={moon} labels={{ toLight: t.chrome.themeLight, toDark: t.chrome.themeDark, lightTitle: t.chrome.themeLightTitle, darkTitle: t.chrome.themeDarkTitle }} />;
}

/**
 * The toggle itself, with its words as props: the content pages (guides, /destinos) use it without the
 * i18n provider, so they do not ship the app's dictionary (06/12/2026: theme on every page).
 */
export function ThemeButton({ sun, moon, labels }: { sun: ReactNode; moon: ReactNode; labels: { toLight: string; toDark: string; lightTitle: string; darkTitle: string } }) {
  const [theme, setTheme] = useState<Theme | null>(null);

  useEffect(() => {
    setTheme(document.documentElement.dataset.theme === "dark" ? "dark" : "light");
  }, []);

  const toggle = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // Private mode: the choice lasts for this page only.
    }
    if (next === "dark") document.documentElement.dataset.theme = "dark";
    else delete document.documentElement.dataset.theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLOR[next]);
    setTheme(next);
  };

  const dark = theme === "dark";
  return (
    <button
      type="button"
      className={s.iconBtn}
      onClick={toggle}
      aria-label={dark ? labels.toLight : labels.toDark}
      title={dark ? labels.lightTitle : labels.darkTitle}
      // The saved theme is only known after hydration; avoid showing the wrong icon first.
      style={{ visibility: theme ? "visible" : "hidden" }}
    >
      {dark ? sun : moon}
    </button>
  );
}

/** "Minhas viagens" in the header, only once something is saved on this device. */
export function TripsLink({ icon }: { icon: ReactNode }) {
  const { t, path } = useI18n();
  return <SavedLink icon={icon} href={path("/viagens")} title={t.chrome.tripsTitle} label={t.chrome.trips(0).replace("0", "{n}")} />;
}

/**
 * "Minhas viagens" in the header: saved trips and saved guides on this device (06/12/2026, tech lead: also on
 * the home and the guides, and a saved guide counts). Hidden while nothing is saved and on /viagens itself.
 * No i18n provider needed (the content pages have none): the labels come as props; `label` has "{n}" for the count
 * (a string, so a server layout can pass it).
 */
export function SavedLink({ icon, href, title, label }: { icon: ReactNode; href: string; title: string; label: string }) {
  const [count, setCount] = useState(0);
  const pathname = usePathname();
  useEffect(() => {
    const read = () => setCount(listTrips().length + listSavedGuides().length);
    read();
    window.addEventListener("storage", read);
    window.addEventListener("planejai:viagens", read);
    return () => {
      window.removeEventListener("storage", read);
      window.removeEventListener("planejai:viagens", read);
    };
  }, []);
  if (!count || stripLocale(pathname) === "/viagens") return null;
  return (
    <Link href={href} className={s.iconBtn} aria-label={label.replace("{n}", String(count))} title={title}>
      {icon}
    </Link>
  );
}

/**
 * PT ⇄ ES: the same screen and the same trip (the query string is the state) in the other language.
 * A plain link: the two languages have their own root layout, so this is a full page load anyway.
 */
export function LanguageLink({ icon }: { icon: ReactNode }) {
  const pathname = usePathname();
  const { lang, t } = useI18n();
  const other = lang === "pt" ? "es" : "pt";
  const base = localePath(other, stripLocale(pathname));
  // The trip lives in the query string: carry it over. Set after mount (no Suspense needed) and kept in
  // the href itself, so "open in new tab" and middle click also keep the trip.
  const [search, setSearch] = useState("");
  useEffect(() => {
    const sync = () => setSearch(window.location.search);
    sync();
    // Trocar/Ajustar rewrite the URL with replaceState, which fires no event: refresh on hover and focus too.
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, [pathname]);
  return (
    <a
      href={`${base}${search}`}
      className={s.langLink}
      lang={other === "es" ? "es" : "pt-BR"}
      hrefLang={other === "es" ? "es" : "pt-BR"}
      aria-label={t.chrome.otherLanguage}
      title={t.chrome.otherLanguage}
      onPointerEnter={() => setSearch(window.location.search)}
      onFocus={() => setSearch(window.location.search)}
      onClick={(e) => {
        e.currentTarget.href = `${base}${window.location.search}`;
      }}
    >
      {icon}
      {t.chrome.otherLanguageShort}
    </a>
  );
}

const HINT_KEY = "planejai:lang-hint";
/** Written in Spanish on purpose: it is shown on the Portuguese site to a browser set to Spanish. */
const HINT_ES = { text: "¿Preferís verlo en español?", go: "Ver en español", close: "Cerrar aviso" };

/**
 * On the Portuguese site, a browser whose first language is Spanish gets a one-line offer of the
 * Spanish version (same screen, same trip). Never redirects; once closed or used, it does not come back.
 */
export function LanguageHint() {
  const pathname = usePathname();
  const { lang } = useI18n();
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (lang !== "pt") return;
    let dismissed = false;
    try {
      dismissed = localStorage.getItem(HINT_KEY) === "1";
    } catch {
      // Storage blocked: still offer it, it only costs one line.
    }
    const first = (navigator.languages?.[0] ?? navigator.language ?? "").toLowerCase();
    setShow(!dismissed && first.startsWith("es"));
  }, [lang]);
  if (!show) return null;
  const dismiss = () => {
    setShow(false);
    try {
      localStorage.setItem(HINT_KEY, "1");
    } catch {
      // Nothing to keep: it shows again next visit.
    }
  };
  const base = localePath("es", stripLocale(pathname));
  return (
    <div className={s.langHint} lang="es" role="region" aria-label={HINT_ES.text}>
      <span>{HINT_ES.text}</span>
      <a
        href={base}
        className={s.langHintGo}
        hrefLang="es"
        onClick={(e) => {
          dismiss();
          e.currentTarget.href = `${base}${window.location.search}`;
        }}
      >
        {HINT_ES.go}
      </a>
      <button type="button" className={s.langHintClose} aria-label={HINT_ES.close} onClick={dismiss}>
        ×
      </button>
    </div>
  );
}
