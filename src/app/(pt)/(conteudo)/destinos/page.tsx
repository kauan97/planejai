import type { Metadata } from "next";
import Link from "next/link";
import { OG_IMAGE, publicRobots, SITE } from "@/app/site";
import { areaName, byIntent, contentPath, guideCities, GUIDES_PATH, hubPath, SHOWCASE_ORDER } from "@/content/pages";
import { STATE_ID } from "@/content/schema";
import type { DestinationId } from "@/data/destinations";
import { loadDestination } from "@/prototype/data";
import { ALL_GUIDES_ID, GuideSlider } from "./GuideSlider";
import s from "../../(app)/prototipo.module.css";

/**
 * Index of every guide, grouped by city: the "Guias" link of the app bar and of the footer. Since 06/12/2026
 * (tech lead): one section per city (H2 with the hub link, the count) and the guides as rows with a small
 * thumbnail of their cover, two columns on the desktop. No city photos here: they read as a photo gallery,
 * not a guide; the city photo opens the hub, and each cover opens its guide.
 * Title, H1, URL and the #guias-<cidade> anchors are unchanged (SEO guardrail).
 */
const TITLE = "Guias de viagem de Santa Catarina: Florianópolis, Urubici e mais";
const DESCRIPTION = "Guias de viagem por cidade de Santa Catarina: o que fazer, onde ficar, trilhas, viagem com crianças e dicas, com fontes e revisão local.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: GUIDES_PATH },
  robots: publicRobots,
  openGraph: { title: TITLE, description: DESCRIPTION, url: GUIDES_PATH, siteName: "Roteiro SC", locale: "pt_BR", images: OG_IMAGE },
};

/** "A, B e C". */
const listOf = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} e ${names[names.length - 1]}`);

const rank = (d: string) => {
  const i = SHOWCASE_ORDER.indexOf(d as DestinationId);
  return d === STATE_ID ? 99 : i === -1 ? 50 : i;
};

export default async function GuidesIndex() {
  const cities = guideCities()
    .sort((a, b) => rank(a.destino) - rank(b.destino))
    .map((c) => ({ ...c, pages: byIntent(c.pages) }));
  for (const c of cities) if (c.destino !== STATE_ID) await loadDestination(c.destino as DestinationId);

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Roteiro SC", item: `${SITE.url}/` },
        { "@type": "ListItem", position: 2, name: "Guias", item: `${SITE.url}${GUIDES_PATH}` },
      ],
    },
    // Exactly the cards on the page, in their order (seo-critic: no list item that is not visible).
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: "Guias de viagem de Santa Catarina",
      url: `${SITE.url}${GUIDES_PATH}`,
      mainEntity: {
        "@type": "ItemList",
        itemListElement: cities.flatMap((c) => c.pages).map((p, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE.url}${contentPath(p)}`, name: p.h1 })),
      },
    },
  ];
  return (
    <article className={`${s.contentPage} ${s.showcase}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <div className={s.showcaseIntro}>
        <nav aria-label="Você está em" className={`${s.small} ${s.muted} ${s.crumbs}`}>
          <Link href="/">Início</Link> › <span aria-current="page" className={s.crumbCurrent}>Guias</span>
        </nav>
        <h1 className={s.contentH1}>Guias de viagem de Santa Catarina</h1>
        {/* The words people search, and the cities by name (copywriter, 06/12/2026). */}
        <p>
          O que fazer, onde ficar, praias, trilhas e roteiros prontos em {listOf(cities.filter((c) => c.destino !== STATE_ID).map((c) => areaName(c.destino)))}. Escritos por quem conhece cada cidade, levando em conta o vento, o trânsito e a temporada.
        </p>
      </div>
      <nav aria-label="Cidades" className={s.showcaseChips}>
        <ul className={s.contentToc}>
          {cities.map((c) => (
            <li key={c.destino}>
              <a href={`#guias-${c.destino}`}>
                {areaName(c.destino)} <span className={s.muted}>({c.pages.length})</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>
      {cities.map((c, ci) => {
        const name = areaName(c.destino);
        const count = `${c.pages.length} ${c.pages.length === 1 ? "guia" : "guias"}`;
        return (
          // A slider per city (06/12/2026, tech lead): every guide stays in the HTML; "Ver todos" opens the hub
          // at its full list. The #guias-<cidade> anchors of the chips are unchanged.
          <GuideSlider
            key={c.destino}
            anchor={`guias-${c.destino}`}
            id={`guias-${c.destino}-titulo`}
            title={name}
            pages={c.pages}
            eager={ci === 0 ? 3 : 0}
            more={c.hub ? { href: `${hubPath(c.destino)}#${ALL_GUIDES_ID}`, label: `Ver todos os ${count} de ${name}` } : undefined}
          />
        );
      })}
      <aside className={`${s.contentCta} ${s.showcaseCta}`}>
        <div>
          <h2 className={s.contentH2}>Seu roteiro pronto</h2>
          <p>Diga quem vai, quantos dias e quanto quer gastar. A gente monta a viagem inteira saindo da sua cidade.</p>
        </div>
        <Link className={s.btn} href="/planejar">
          Montar minha viagem
        </Link>
      </aside>
    </article>
  );
}
