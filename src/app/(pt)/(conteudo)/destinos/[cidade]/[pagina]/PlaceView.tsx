import Link from "next/link";
import { ORGANIZATION, PERSON, SITE } from "@/app/site";
import { DESTINATIONS, type DestinationId } from "@/data/destinations";
import { areaName, contentPath, guidesCiting, GUIDES_PATH, hasHub, hasPlacePage, hubPath, placePagePath } from "@/content/pages";
import { Markdown } from "@/content/markdown";
import type { PlacePage } from "@/content/schema";
import { haversineKm } from "@/prototype/cities";
import { photoOf, placeById, regionLabelOf } from "@/prototype/engine";
import { localFactsOf } from "@/prototype/local-facts";
import { photoSrc, photoSrcSet } from "@/prototype/photo-src";
import { DEFAULTS, tripQuery } from "@/prototype/query";
import { destinationData } from "@/prototype/registry";
import s from "../../../../(app)/prototipo.module.css";

/** Kinds that get a place page and can appear in "Perto daqui". */
const SHOWN_KINDS = ["beach", "trail", "attraction"] as const;
const NEAR_KM = 3;
const WIND: Record<string, string> = { N: "norte", NE: "nordeste", E: "leste", SE: "sudeste", S: "sul", SW: "sudoeste", W: "oeste", NW: "noroeste" };
const KIND_LABEL: Record<string, string> = { beach: "Praia", trail: "Trilha", attraction: "Atração" };

const longDate = (iso: string) => new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));

/**
 * A place page (design of 02/12/2026, docs/desenho-paginas-lugar.md): the copywriter's text, and what the data
 * already knows: region, photo and credit, local rules ("Bom saber"), nearby places and the guides citing it.
 * Server Component, no client JS; the map is a link to OpenStreetMap (no MapLibre on an SEO page).
 */
export function PlaceView({ page }: { page: PlacePage }) {
  const destino = page.destino as DestinationId;
  const place = placeById(destino, page.id)!;
  const data = destinationData(destino);
  const draft = data.drafts.get(page.id);
  const facts = localFactsOf(destino);
  const photo = photoOf(destino, page.id);
  const city = DESTINATIONS[destino].name;
  const region = place.region ? regionLabelOf(destino, place.region) : areaName(destino);
  const url = `${SITE.url}${placePagePath(page)}`;

  // "Bom saber": the local rules the engine applies to this place, said once in plain words.
  const notes: string[] = [];
  const access = facts.beachAccess[page.id];
  if (access) notes.push(access.note);
  if (facts.naturism.has(page.id)) notes.push("Praia de naturismo: o planejador nunca a sugere sozinho, só quando você pede.");
  if (facts.rough.has(page.id)) notes.push("Mar agitado: com criança ou quem não nada bem, fiquem na areia.");
  if (facts.crowded.has(page.id)) notes.push("Lota na alta temporada: chegue cedo.");
  if (draft?.weather.needs_calm_sea) notes.push("Melhor com mar calmo: confira a previsão de ondas antes de ir.");
  if (draft?.weather.bad_wind_from.length) notes.push(`Evite com vento ${draft.weather.bad_wind_from.map((w) => WIND[w] ?? w).join(" ou ")}.`);
  if (draft?.weather.rain_ok) notes.push("Boa opção para dia de chuva.");
  if (draft?.constraints.min_kid_age) notes.push(`Para crianças a partir de ${draft.constraints.min_kid_age} anos.`);
  if (draft?.constraints.stroller === false) notes.push("Não dá para ir de carrinho de bebê.");
  if (place.kind === "beach") notes.push("Antes de entrar no mar, confira a balneabilidade no boletim do IMA e fique perto do guarda-vidas.");

  const nearby = SHOWN_KINDS.flatMap((k) => data.places[k] ?? [])
    .filter((p) => p.id !== page.id && haversineKm(p.geo, place.geo) <= NEAR_KM)
    .map((p) => ({ p, km: haversineKm(p.geo, place.geo), hasPage: hasPlacePage(destino, p.id) }))
    .sort((a, b) => Number(b.hasPage) - Number(a.hasPage) || Number(Boolean(photoOf(destino, b.p.id))) - Number(Boolean(photoOf(destino, a.p.id))) || a.km - b.km)
    .slice(0, 5);
  const guides = guidesCiting(destino, page.id);
  // The planner with this place asked for ("Não quero perder"): it goes in the itinerary as the traveler's request.
  const planner = `/planejar?${tripQuery({ ...DEFAULTS, destino, quero: [page.id] })}`;
  const osm = `https://www.openstreetmap.org/?mlat=${place.geo.lat}&mlon=${place.geo.lng}#map=15/${place.geo.lat}/${place.geo.lng}`;

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Roteiro SC", item: `${SITE.url}/` },
        { "@type": "ListItem", position: 2, name: "Guias", item: `${SITE.url}${GUIDES_PATH}` },
        ...(hasHub(destino) ? [{ "@type": "ListItem", position: 3, name: city, item: `${SITE.url}${hubPath(destino)}` }] : []),
        { "@type": "ListItem", position: hasHub(destino) ? 4 : 3, name: place.name, item: url },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": place.kind === "beach" ? "Beach" : "TouristAttraction",
      name: place.name,
      description: page.description,
      url,
      geo: { "@type": "GeoCoordinates", latitude: place.geo.lat, longitude: place.geo.lng },
      containedInPlace: { "@type": "City", name: city, containedInPlace: { "@type": "State", name: "Santa Catarina" } },
      ...(photo ? { image: photoSrc(photo, 1200) } : {}),
      subjectOf: { "@type": "Article", headline: page.h1, dateModified: page.revisadoEm, author: page.revisor.nome === PERSON.name ? PERSON : { "@type": "Person", name: page.revisor.nome }, publisher: ORGANIZATION },
    },
  ];

  return (
    <article className={`${s.guideNarrow} ${s.contentPage}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <nav aria-label="Você está em" className={`${s.small} ${s.muted} ${s.crumbs}`}>
        <Link href="/">Início</Link> › <Link href={GUIDES_PATH}>Guias</Link> › {hasHub(destino) ? <Link href={hubPath(destino)}>{city}</Link> : <span>{city}</span>}
      </nav>
      <h1 className={s.contentH1}>{page.h1}</h1>
      <p className={`${s.small} ${s.muted}`}>
        {KIND_LABEL[place.kind] ?? "Lugar"} · {region}, {city} ·{" "}
        <a href={osm} target="_blank" rel="noopener noreferrer">
          Ver no mapa
        </a>
      </p>
      {photo && (
        <figure className={s.photoFigure}>
          <img
            className={s.contentPhoto}
            src={photoSrc(photo, 1200)}
            srcSet={photoSrcSet(photo)}
            sizes="(min-width: 760px) 704px, 100vw"
            width={photo.width}
            height={photo.height}
            alt={`${place.name}, ${city}`}
            loading="eager"
            fetchPriority="high"
            decoding="async"
          />
          <details className={s.photoInfo} name="credito-foto">
            <summary aria-label={`Crédito da foto: ${place.name}`}>i</summary>
            {photo.source === "unsplash" ? (
              <span>
                Foto de{" "}
                <a href={photo.author_url} target="_blank" rel="noopener noreferrer">
                  {photo.author}
                </a>{" "}
                no{" "}
                <a href={photo.page_url} target="_blank" rel="noopener noreferrer">
                  Unsplash
                </a>
              </span>
            ) : (
              <span>
                Foto: {photo.author} ·{" "}
                <a href={photo.page_url} target="_blank" rel="noopener noreferrer">
                  {photo.license}
                </a>
              </span>
            )}
          </details>
        </figure>
      )}
      <div className={s.contentText}>
        <Markdown md={page.intro} />
      </div>

      {notes.length > 0 && (
        <section className={s.contentText} aria-labelledby="bom-saber">
          <h2 id="bom-saber" className={s.contentH2}>
            Bom saber
          </h2>
          <ul className={s.contentTips}>
            {notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </section>
      )}

      {page.secoes.map((x, i) => (
        <section key={x.titulo} className={s.contentText} aria-labelledby={`secao-${i + 1}`}>
          <h2 id={`secao-${i + 1}`} className={s.contentH2}>
            {x.titulo}
          </h2>
          <Markdown md={x.md} />
        </section>
      ))}

      <p className={s.contentInvite}>
        <Link href={planner}>Montar um roteiro com {place.name}</Link>, grátis e sem cadastro: ele entra como um pedido seu, no dia que fizer mais sentido.
      </p>

      {nearby.length > 0 && (
        <section className={s.contentText} aria-labelledby="perto">
          <h2 id="perto" className={s.contentH2}>
            Perto daqui
          </h2>
          <ul className={s.contentTips}>
            {nearby.map(({ p, km, hasPage }) => (
              <li key={p.id}>
                {hasPage ? <Link href={placePagePath({ destino, id: p.id })}>{p.name}</Link> : p.name}{" "}
                <span className={s.muted}>
                  · {KIND_LABEL[p.kind] ?? "Lugar"}, ~{km < 1 ? `${Math.max(100, Math.round((km * 1000) / 100) * 100)} m` : `${String(Math.round(km * 10) / 10).replace(".", ",")} km`} em linha reta
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {guides.length > 0 && (
        <nav className={s.contentText} aria-labelledby="nos-guias">
          <h2 id="nos-guias" className={s.contentH2}>
            Nos nossos guias
          </h2>
          <ul className={s.contentTips}>
            {guides.map((g) => (
              <li key={contentPath(g)}>
                <Link href={contentPath(g)}>{g.h1}</Link>
              </li>
            ))}
          </ul>
        </nav>
      )}

      <p className={`${s.small} ${s.muted}`}>
        Conteúdo revisado por {page.revisor.nome === PERSON.name ? <Link href="/sobre#quem-faz">{page.revisor.nome}</Link> : page.revisor.nome}, {page.revisor.sobre}, em {longDate(page.revisadoEm)}.
      </p>
      <section className={s.contentSources}>
        <h2 className={s.h3}>Fontes</h2>
        <ul>
          {page.fontes.map((f) => (
            <li key={f.url}>
              <a href={f.url} target="_blank" rel="noopener">
                {f.nome}
              </a>
              , consultado em {longDate(f.consultadoEm)}
            </li>
          ))}
        </ul>
      </section>
    </article>
  );
}
