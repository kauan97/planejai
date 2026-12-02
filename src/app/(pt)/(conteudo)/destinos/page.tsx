import type { Metadata } from "next";
import Link from "next/link";
import { OG_IMAGE, publicRobots, SITE } from "@/app/site";
import { areaName, contentPath, guideCities, GUIDES_PATH, hubPath } from "@/content/pages";
import s from "../../(app)/prototipo.module.css";

/**
 * Index of every guide, grouped by city. It is the "Guias" link of the app bar and of the footer, and it
 * grows with the cities without a menu. A city with fewer than HUB_MIN_PAGES guides has no hub, so its
 * guides are linked straight from here.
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

export default function GuidesIndex() {
  const cities = guideCities();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Roteiro SC", item: `${SITE.url}/` },
      { "@type": "ListItem", position: 2, name: "Guias", item: `${SITE.url}${GUIDES_PATH}` },
    ],
  };
  return (
    <article className={`${s.guideNarrow} ${s.contentPage}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <nav aria-label="Você está em" className={`${s.small} ${s.muted} ${s.crumbs}`}>
        <Link href="/">Início</Link> › <span>Guias</span>
      </nav>
      <h1 className={s.contentH1}>Guias de viagem de Santa Catarina</h1>
      <p>Guias escritos por quem conhece a cidade, com as mesmas regras locais que o planejador usa para montar roteiros: o vento, o trânsito, a temporada e quem vai na viagem.</p>
      <nav aria-label="Cidades" className={s.contentToc}>
        {cities.map((c) => (
          <a key={c.destino} href={`#guias-${c.destino}`}>
            {areaName(c.destino)} <span className={s.muted}>({c.pages.length})</span>
          </a>
        ))}
      </nav>
      {cities.map((c) => {
        const d = { name: areaName(c.destino) };
        return (
          <section key={c.destino} className={s.contentText} aria-labelledby={`guias-${c.destino}`}>
            <h2 id={`guias-${c.destino}`} className={s.contentH2}>
              {c.hub ? <Link href={hubPath(c.destino)}>{d.name}</Link> : d.name}
            </h2>
            <ul className={s.contentPlaces}>
              {c.pages.map((p) => (
                <li key={p.pagina} className={s.contentPlaceBody}>
                  <h3 className={s.contentH3}>
                    <Link href={contentPath(p)}>{p.h1}</Link>
                  </h3>
                  <p className={s.muted}>{p.description}</p>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      <aside className={s.contentCta}>
        <h2 className={s.contentH2}>Seu roteiro pronto</h2>
        <p>Diga quem vai, quantos dias e quanto quer gastar. A gente monta a viagem inteira saindo da sua cidade.</p>
        <Link className={s.btn} href="/planejar">
          Montar minha viagem
        </Link>
      </aside>
    </article>
  );
}
