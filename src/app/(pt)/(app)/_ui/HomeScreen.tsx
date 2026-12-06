import Link from "next/link";
import { DEFAULT_ORIGIN_OF, localePath, type Lang } from "@/i18n/lang";
import { uiOf } from "@/i18n/server";
import type { TripParams } from "@/prototype/params";
import { DEFAULTS, tripQuery } from "@/prototype/query";
import { areaName, contentPath, guideCities, GUIDES_PATH, hubPath } from "@/content/pages";
import { DESTINATIONS } from "@/data/destinations";
import { ORGANIZATION, SITE } from "@/app/site";
import { HeroArt } from "./HeroArt";
import { Icon, type IconName } from "./Icon";
import { TellTrip } from "./TellTrip";
import { NewTripReset } from "./NewTripReset";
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
      trip: { ...DEFAULTS, dias: 3, mes: 3, categoria: "economico", de: fromCouple, conhece: "first_time", lugares: ["beach_lively", "gastronomy"], noite: ["sunset_drinks"] },
    },
    {
      ...t.winter,
      icon: "mountain",
      trip: { ...DEFAULTS, destino: "urubici", dias: 3, mes: 7, categoria: "conforto", de: fromWinter, lugares: ["nature"], ocasiao: "honeymoon", ritmo: "relaxed" },
    },
  ];
  const [h1, mark, h2, brand, h3] = t.headline;
  // One card per city (its hub, or its only guide): the home stays short as guides and cities grow.
  const guides = guideCities().map((c) => {
    const d = { name: areaName(c.destino) };
    const n = c.pages.length;
    return c.hub || n > 1
      ? { href: c.hub ? hubPath(c.destino) : contentPath(c.pages[0]!), title: `Guia de ${d.name}`, detail: `${n} guias: ${c.pages.slice(0, 3).map((p) => GUIDE_TOPICS[p.pagina] ?? p.h1).join(", ")}…`, icon: CITY_ICONS[c.destino] ?? ("bookOpen" as IconName) }
      : { href: contentPath(c.pages[0]!), title: c.pages[0]!.h1, detail: d.name, icon: CITY_ICONS[c.destino] ?? ("bookOpen" as IconName) };
  });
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
              href={`${localePath(lang, "/planejar/sugestoes")}?${tripQuery(e.trip)}`}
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

      <section className={s.stack} aria-labelledby="como-funciona">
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
                <strong>{step.title}</strong> <span className={s.muted}>{step.text}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section className={s.stack} aria-labelledby="confianca">
        <h2 id="confianca" className={s.h2}>
          {t.trust.title}
        </h2>
        <ul className={s.trustList}>
          {t.trust.items.map((item) => (
            <li key={item}>
              <Icon name="check" size={16} /> {item}
            </li>
          ))}
        </ul>
      </section>

      {/* Guides, below the planner (never above it): inspiration for who does not know what to ask yet, and the
          home's links to the content pages (the strongest internal links of the site). Portuguese only for now. */}
      {lang === "pt" && guides.length > 0 && (
        <section className={s.stack} aria-labelledby="guias">
          <h2 id="guias" className={s.h2}>
            Guias para a viagem
          </h2>
          <div className={s.exampleGrid}>
            {guides.map((g) => (
              <Link key={g.href} href={g.href} className={s.cardLink}>
                <span className={s.tile}>
                  <Icon name={g.icon} size={22} />
                </span>
                <span className={s.stackSm} style={{ gap: 2 }}>
                  <strong>{g.title}</strong>
                  <span className={`${s.muted} ${s.small}`}>{g.detail}</span>
                </span>
                <Icon name="chevronRight" size={18} className={s.chevron} />
              </Link>
            ))}
          </div>
          <Link href={GUIDES_PATH} className={`${s.link} ${s.small}`}>
            Ver todos os guias
          </Link>
        </section>
      )}
    </div>
  );
}

const CITY_ICONS: Partial<Record<string, IconName>> = { "santa-catarina": "map", florianopolis: "waves", bombinhas: "umbrella", urubici: "mountain", "balneario-camboriu": "landmark" };
const GUIDE_TOPICS: Record<string, string> = { "o-que-fazer": "o que fazer", "onde-ficar": "onde ficar", "com-criancas": "com crianças", trilhas: "trilhas", dicas: "dicas", inverno: "inverno", cachoeiras: "cachoeiras", praias: "praias", "3-dias": "3 dias", "5-dias": "5 dias", "feriados-2027": "feriados 2027", chuva: "dias de chuva", "sem-carro": "sem carro", "quando-ir": "quando ir", "lado-da-ilha-vento": "vento e praias" };
