"use client";

import { createContext, useContext, type ReactNode } from "react";
import { textOf, type DomainText } from "@/prototype/text";
import { localePath, LOCALE, type Lang } from "./lang";
import type { UiText } from "./ui/pt";

export type I18n = {
  lang: Lang;
  /** Interface text. */
  t: UiText;
  /** Engine text (months, weekdays, slots, categories…). */
  T: DomainText;
  /** Locale for Intl. */
  locale: string;
  /** "/prototipo/roteiro" in the current language ("/es/prototipo/roteiro"). */
  path: (p: string) => string;
};

const Context = createContext<I18n | null>(null);

export function useI18n(): I18n {
  const value = useContext(Context);
  if (!value) throw new Error("useI18n fora de um I18nProvider");
  return value;
}

/**
 * Each language has its own provider file (provider-pt / provider-es) that imports only its own
 * dictionary, so a page never ships the other language's interface text.
 */
export function I18nBase({ lang, t, children }: { lang: Lang; t: UiText; children: ReactNode }) {
  return <Context value={{ lang, t, T: textOf(lang), locale: LOCALE[lang], path: (p) => localePath(lang, p) }}>{children}</Context>;
}
