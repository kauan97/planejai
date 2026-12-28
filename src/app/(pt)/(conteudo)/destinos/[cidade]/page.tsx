import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { publicRobots, SITE, OG_IMAGE } from "@/app/site";
import { DESTINATIONS, type DestinationId } from "@/data/destinations";
import { byIntent, CITY_COVERS, contentPath, GUIDES_PATH, hubCities, hubContentOf, hubPath, PLACE_PAGES, placePagePath } from "@/content/pages";
import { photoOf, placeById } from "@/prototype/engine";
import { absoluteUrl, photoSrc, photoSrcSet } from "@/prototype/photo-src";
import { Markdown } from "@/content/markdown";
import { regionLabelOf } from "@/prototype/engine";
import { loadDestination } from "@/prototype/data";
import { DEFAULTS, tripQuery } from "@/prototype/query";
import { GuideCards } from "../GuideCards";
import { GuideReads } from "../GuideReads";
import { ALL_GUIDES_ID, GuideSlider } from "../GuideSlider";
import { PhotoCredit } from "../PhotoCredit";
import s from "../../../(app)/prototipo.module.css";

/** City hub: only for cities with HUB_MIN_PAGES guides; any other city is a 404. */
export const dynamicParams = false;
export const generateStaticParams = () => hubCities().map((h) => ({ cidade: h.destino }));

type Params = Promise<{ cidade: string }>;

const hubOf = async (params: Params) => {
  const { cidade } = await params;
  return hubCities().find((h) => h.destino === cidade) ?? null;
};

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const hub = await hubOf(params);
  if (!hub) return {};
  const city = DESTINATIONS[hub.destino as DestinationId].name;
  const text = hubContentOf(hub.destino);
  const title = text?.title ?? `Guia de ${city}: o que fazer, onde ficar e dicas`;
  const description = text?.description ?? `Guias de ${city} por quem conhece: o que fazer por região, onde ficar, trilhas, viagem com crianças e dicas práticas, com fontes.`;
  return { title: { absolute: title }, description, alternates: { canonical: hubPath(hub.destino) }, robots: publicRobots, openGraph: { title, description, url: hubPath(hub.destino), siteName: "Roteiro SC", locale: "pt_BR", images: OG_IMAGE } };
}

export default async function CityHub({ params }: { params: Params }) {
  const hub = await hubOf(params);
  if (!hub) notFound();
  const destino = hub.destino as DestinationId;
  await loadDestination(destino);
  const cityCoverId = CITY_COVERS[destino];
  const cityCover = cityCoverId ? photoOf(destino, cityCoverId) : null;
  const cityCoverPlace = cityCoverId ? placeById(destino, cityCoverId) : null;
  const d = DESTINATIONS[destino];
  const url = `${SITE.url}${hubPath(destino)}`;
  const text = hubContentOf(destino);
  const start = (text?.comecar ?? []).flatMap((slug) => hub.pages.filter((p) => p.pagina === slug));
  // Place pages of this city: a photo tile each (every place page has a reviewed photo).
  const places = PLACE_PAGES.filter((p) => p.destino === destino).map((page) => ({ page, name: placeById(destino, page.id)?.name ?? page.h1, photo: photoOf(destino, page.id) }));
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Roteiro SC", item: `${SITE.url}/` },
        { "@type": "ListItem", position: 2, name: "Guias", item: `${SITE.url}${GUIDES_PATH}` },
        { "@type": "ListItem", position: 3, name: d.name, item: url },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "TouristDestination",
      name: d.name,
      url,
      ...(text?.description ? { description: text.description } : {}),
      ...(cityCover ? { image: absoluteUrl(photoSrc(cityCover, 1200), SITE.url) } : {}),
      containedInPlace: { "@type": "State", name: "Santa Catarina" },
      touristType: ["famílias", "casais", "amigos"],
    },
  ];
  return (
    <article className={`${s.guideNarrow} ${s.contentPage}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <nav aria-label="Você está em" className={`${s.small} ${s.muted} ${s.crumbs}`}>
        <Link href="/">Início</Link> › <Link href={GUIDES_PATH}>Guias</Link> › <span aria-current="page" className={s.crumbCurrent}>{d.name}</span>
      </nav>
      <h1 className={s.contentH1}>Guia de {d.name}</h1>
      {cityCover && cityCoverPlace && (
        // The city's photo opens its hub (06/12/2026: it left /destinos, where it read as a photo gallery).
        <figure className={`${s.photoFigure} ${s.guideCover}`}>
          <img
            className={s.contentPhoto}
            src={photoSrc(cityCover, 1200)}
            srcSet={photoSrcSet(cityCover)}
            sizes="(min-width: 760px) 704px, calc(100vw - 32px)"
            width={cityCover.width}
            height={cityCover.height}
            alt={`${cityCoverPlace.name}, ${d.name}`}
            fetchPriority="high"
            decoding="async"
          />
          <PhotoCredit photo={cityCover} name={cityCoverPlace.name} thumb={false} />
        </figure>
      )}
      {text ? (
        <div className={s.contentText}>
          <Markdown md={text.intro} />
        </div>
      ) : (
        <p>Os guias abaixo usam as mesmas regras locais que o planejador usa para montar roteiros: o vento, o trânsito, a temporada e quem vai na viagem.</p>
      )}
      {/* Right after the introduction (26/12/2026): only 1 in 7 went from the hub to the tool, with the button at the end. */}
      <Link className={`${s.btn} ${s.hubStart}`} href={`/planejar?${tripQuery({ ...DEFAULTS, destino })}`}>
        Montar roteiro em {d.name}
      </Link>
      <GuideReads path={hubPath(destino)} hub />
      <GuideSlider as="nav" id="para-comecar" title="Para começar" pages={start} />
      <section id={ALL_GUIDES_ID} className={`${s.contentText} ${s.anchorTarget}`} aria-labelledby={`${ALL_GUIDES_ID}-titulo`}>
        <h2 id={`${ALL_GUIDES_ID}-titulo`} className={s.contentH2}>
          Todos os guias de {d.name}
        </h2>
        {/* Same cards as /destinos (06/12/2026), in the order people look for them. */}
        <GuideCards pages={byIntent(hub.pages)} />
      </section>
      {places.length > 0 && (
        <section className={s.contentText} aria-labelledby="lugares">
          <h2 id="lugares" className={s.contentH2}>
            Lugares de {d.name}
          </h2>
          <ul className={s.hubPlaces}>
            {places.map(({ page, name, photo }) => (
              <li key={page.id}>
                <Link href={placePagePath(page)} className={s.hubPlace}>
                  {photo && <img src={photoSrc(photo, 500)} width={photo.width} height={photo.height} alt="" loading="lazy" decoding="async" />}
                  <span>{name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className={s.contentText}>
        <h2 className={s.contentH2}>Regiões de {d.shortName}</h2>
        <ul className={s.contentToc}>
          {Object.keys(d.regions).map((r) => (
            <li key={r}>
              <span className={s.chip}>{regionLabelOf(destino, r)}</span>
            </li>
          ))}
        </ul>
      </section>
      <aside className={s.contentCta}>
        <h2 className={s.contentH2}>Seu roteiro de {d.shortName}</h2>
        <p>Diga quem vai, quantos dias e quanto quer gastar. A gente monta a viagem inteira saindo da sua cidade.</p>
        <Link className={s.btn} href={`/planejar?${tripQuery({ ...DEFAULTS, destino })}`}>
          Montar meu roteiro
        </Link>
      </aside>
    </article>
  );
}
