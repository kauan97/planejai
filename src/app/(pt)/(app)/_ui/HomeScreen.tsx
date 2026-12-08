import Link from "next/link";
import { LinkPending } from "./LinkPending";
import { DEFAULT_ORIGIN_OF, localePath, type Lang } from "@/i18n/lang";
import { uiOf } from "@/i18n/server";
import { DEFAULTS, tripQuery } from "@/prototype/query";
import { footerAreas, GUIDES_PATH, homeGuides } from "@/content/pages";
import { GuideSlider } from "../../(conteudo)/destinos/GuideSlider";
import { ORGANIZATION, SITE } from "@/app/site";
import { HeroArt } from "./HeroArt";
import { Icon } from "./Icon";
import { TellTrip } from "./TellTrip";
import { NewTripReset } from "./NewTripReset";
import s from "../prototipo.module.css";

export function HomeScreen({ lang }: { lang: Lang }) {
  const t = uiOf(lang).home;
  const [h1, mark, h2, brand, h3] = t.headline;
  // Guides picked by search intent (pages.ts).
  const guides = lang === "pt" ? homeGuides() : [];
  // The site and its publisher (structured data only where it is real: no SearchAction, no ratings).
  const jsonLd = [
    { "@context": "https://schema.org", "@type": "WebSite", "@id": `${SITE.url}/#site`, name: "Roteiro SC", alternateName: ["roteirosc", "roteirosc.com.br"], url: `${SITE.url}/`, inLanguage: lang === "es" ? "es" : "pt-BR", publisher: { "@id": ORGANIZATION["@id"] } },
    { "@context": "https://schema.org", ...ORGANIZATION },
  ];
  return (
    <div className={s.home}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <section className={s.hero}>
        {/* No entrance animation here: the headline is the LCP, and a fade from opacity 0 delays it (Lighthouse, 02/12/2026). */}
        <div className={s.stack}>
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
          <NewTripReset />
          {lang === "pt" ? (
            <TellTrip nextIcon={<Icon name="chevronRight" size={18} className={s.nudge} />} micIcon={<Icon name="mic" size={20} />} />
          ) : (
            <Link href={`${localePath(lang, "/planejar")}?${tripQuery({ ...DEFAULTS, de: DEFAULT_ORIGIN_OF[lang] })}`} className={`${s.btn} ${s.btnBlock}`} transitionTypes={["forward"]}>
              {t.start}
              <LinkPending>
                <Icon name="chevronRight" size={18} className={s.nudge} />
              </LinkPending>
            </Link>
          )}
        </div>
        <HeroArt lang={lang} />
      </section>

      {/* Guides right after the suggested trips (06/12/2026, ux-critic + seo-critic): individual guides picked
          by search intent (HOME_GUIDES) in the same slider as the end of each guide, the cities as chips linking
          to their hubs (the hubs keep the home's links). Portuguese only for now. */}
      {lang === "pt" && guides.length > 0 && (
        <GuideSlider id="guias" title="Guias para a viagem" pages={guides} more={{ href: GUIDES_PATH, label: "Ver todos os guias" }} wide>
          <nav aria-label="Guias por cidade">
            <ul className={s.contentToc}>
              {footerAreas(false).map((a) => (
                <li key={a.href}>
                  <Link href={a.href}>{a.label}</Link>
                </li>
              ))}
            </ul>
          </nav>
        </GuideSlider>
      )}

      {/* How it works and why trust it: one band (06/12/2026, ux-critic), three short trust items. */}
      <section className={s.howBand} aria-labelledby="como-funciona">
        <h2 id="como-funciona" className={s.h2}>
          {t.how.title}
        </h2>
        <ol className={s.howSteps}>
          {t.how.steps.map((step, i) => (
            <li key={step.title}>
              <span className={s.howNumber} aria-hidden>
                {i + 1}
              </span>
              <span>
                <strong className={s.howTitle}>{step.title}</strong>
                <span className={s.muted}>{step.text}</span>
              </span>
            </li>
          ))}
        </ol>
        <h3 id="confianca">{t.trust.title}</h3>
        <ul className={s.trustList} aria-labelledby="confianca">
          {t.trust.items.map((item) => (
            <li key={item}>
              <Icon name="check" size={16} /> {item}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

