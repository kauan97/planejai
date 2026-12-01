import Link from "next/link";
import { DEFAULT_ORIGIN_OF, localePath, type Lang } from "@/i18n/lang";
import { uiOf } from "@/i18n/server";
import type { TripParams } from "@/prototype/params";
import { DEFAULTS, tripQuery } from "@/prototype/query";
import { HeroArt } from "./HeroArt";
import { Icon, type IconName } from "./Icon";
import { TellTrip } from "./TellTrip";
import s from "../prototipo.module.css";

/**
 * Where each language's ready-made examples leave from: Brazilian cities in Portuguese, the
 * Argentine and Uruguayan ones in Spanish (the audience of /es).
 */
const ORIGINS: Record<Lang, [string, string, string]> = { pt: ["4106902", "3550308", "4314902"], es: ["ext-buenos-aires", "ext-cordoba", "ext-montevideu"] };

export function HomeScreen({ lang }: { lang: Lang }) {
  const t = uiOf(lang).home;
  const [fromFamily, fromCouple, fromWinter] = ORIGINS[lang];
  const examples: { title: string; detail: string; icon: IconName; trip: TripParams }[] = [
    {
      ...t.family,
      icon: "users",
      trip: { ...DEFAULTS, destino: "bombinhas", adultos: 2, criancas: [4], dias: 4, mes: 1, categoria: "conforto", de: fromFamily, ritmo: "relaxed", evitar: ["rough_sea"] },
    },
    {
      ...t.couple,
      icon: "sunset",
      trip: { ...DEFAULTS, dias: 3, mes: 3, categoria: "economico", de: fromCouple, conhece: "first_time", lugares: ["beach_lively", "gastronomy"], noite: "sunset_drinks" },
    },
    {
      ...t.winter,
      icon: "mountain",
      trip: { ...DEFAULTS, destino: "urubici", dias: 3, mes: 7, categoria: "conforto", de: fromWinter, lugares: ["nature"], ocasiao: "honeymoon", ritmo: "relaxed" },
    },
  ];
  const [h1, mark, h2, brand, h3] = t.headline;
  return (
    <div className={s.home}>
      <section className={s.hero}>
        <div className={`${s.stack} ${s.enter}`}>
          <span className={s.overline}>{t.overline}</span>
          <h1 className={s.display}>
            {h1}
            <span className={s.marker}>{mark}</span>
            {h2}
            <span style={{ color: "var(--brand)" }}>{brand}</span>
            {h3}
          </h1>
          <p className={s.lead}>{t.lead}</p>
          <div className={s.metaRow}>
            {t.promises.map((p) => (
              <span key={p}>
                <Icon name="check" size={16} style={{ color: "var(--brand)" }} />
                {p}
              </span>
            ))}
          </div>
          {/* "Conte sua viagem" reads Portuguese only; Spanish gets its own rules in stage E4. Until then, straight to the form. */}
          {lang === "pt" ? (
            <TellTrip nextIcon={<Icon name="chevronRight" size={18} className={s.nudge} />} micIcon={<Icon name="mic" size={20} />} />
          ) : (
            <Link href={`${localePath(lang, "/prototipo/planejar")}?${tripQuery({ ...DEFAULTS, de: DEFAULT_ORIGIN_OF[lang] })}`} className={`${s.btn} ${s.btnBlock}`} transitionTypes={["forward"]}>
              {t.start}
              <Icon name="chevronRight" size={18} className={s.nudge} />
            </Link>
          )}
        </div>
        <HeroArt lang={lang} />
      </section>

      <section className={s.stack} aria-labelledby="exemplos">
        <h2 id="exemplos" className={`${s.h2} ${s.enter}`} style={{ ["--i" as string]: 4 }}>
          {t.examples}
        </h2>
        <div className={s.exampleGrid}>
          {examples.map((e, i) => (
            <Link
              key={e.title}
              href={`${localePath(lang, "/prototipo/sugestoes")}?${tripQuery(e.trip)}`}
              className={`${s.cardLink} ${s.enter}`}
              style={{ ["--i" as string]: i + 5 }}
              transitionTypes={["forward"]}
            >
              <span className={s.tile}>
                <Icon name={e.icon} size={22} />
              </span>
              <span className={s.stackSm} style={{ gap: 2 }}>
                <strong>{e.title}</strong>
                <span className={`${s.muted} ${s.small}`}>{e.detail}</span>
              </span>
              <Icon name="chevronRight" size={18} className={s.chevron} />
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
