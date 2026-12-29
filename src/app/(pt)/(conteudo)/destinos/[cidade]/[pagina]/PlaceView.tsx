import Link from "next/link";
import { InlineIcon, type IconName } from "../../../../(app)/_ui/Icon";
import { ORGANIZATION, PERSON, SITE } from "@/app/site";
import { DESTINATIONS, type DestinationId } from "@/data/destinations";
import { areaName, contentPath, guidesCiting, GUIDES_PATH, hasHub, hasPlacePage, hubPath, placePagePath } from "@/content/pages";
import { Markdown } from "@/content/markdown";
import type { PlacePage } from "@/content/schema";
import { haversineKm } from "@/prototype/cities";
import { photoOf, placeById, placePrice, regionLabelOf } from "@/prototype/engine";
import { localFactsOf } from "@/prototype/local-facts";
import { TRIP_RULES } from "@/prototype/notices";
import { absoluteUrl, photoSrc, photoSrcSet } from "@/prototype/photo-src";
import { DEFAULTS, tripQuery } from "@/prototype/query";
import { guideTicket } from "@/prototype/tickets";
import { destinationData } from "@/prototype/registry";
import { CardSlider, GuideSlider } from "../../GuideSlider";
import { GuideActions } from "../../GuideActions";
import { GuideReads } from "../../GuideReads";
import { TicketButton } from "../../TicketButton";
import s from "../../../../(app)/prototipo.module.css";

/** Kinds that get a place page and can appear in "Perto daqui". */
const SHOWN_KINDS = ["beach", "trail", "attraction"] as const;
const NEAR_KM = 3;
/** The editorial "Perto daqui" section merges into the nearby slider. */
const NEAR_TITLE = /^perto daqui/i;
const WIND: Record<string, string> = { N: "norte", NE: "nordeste", E: "leste", SE: "sudeste", S: "sul", SW: "sudoeste", W: "oeste", NW: "noroeste" };
const KIND_LABEL: Record<string, string> = { beach: "Praia", trail: "Trilha", attraction: "Atração" };
const KIND_ICON: Record<string, IconName> = { beach: "waves", trail: "mountain", attraction: "landmark" };
/**
 * The draft's typical time, said the way people say it (copywriter + travel-critic, 06/12/2026): "~45 min de
 * visita", "~1h30 de visita"; a beach of 3 to 5 hours is just "Meio dia de praia" (most beaches carry the
 * same 4 h default, so a number would only look precise).
 */
export function durationLabel(min: number, kind: string): string {
  if (kind === "beach" && min >= 180 && min <= 300) return "Meio dia de praia";
  if (min < 60) return `~${Math.round(min / 5) * 5} min de visita`;
  const half = Math.round(min / 30) * 30;
  const h = Math.floor(half / 60);
  return `~${h}h${half % 60 ? "30" : ""} de visita`;
}

/** The free fact in two words; the source stays in "Fontes" (copywriter: "(OpenStreetMap)" read as jargon). */
const freeLabel = (kind: string) => (kind === "beach" ? "Acesso livre" : "Entrada gratuita");

const longDate = (iso: string) => new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));

/**
 * A place page (design of 02/12/2026, docs/desenho-paginas-lugar.md): the copywriter's text, and what the data
 * already knows: region, photo and credit, local rules ("Bom saber"), nearby places and the guides citing it.
 * Server Component, no client JS but small islands (ticket, actions); the map is a link to OpenStreetMap (no MapLibre on an SEO page).
 */
export function PlaceView({ page }: { page: PlacePage }) {
  const destino = page.destino as DestinationId;
  const place = placeById(destino, page.id)!;
  const ticket = guideTicket(destino, place.tags);
  const data = destinationData(destino);
  const draft = data.drafts.get(page.id);
  const facts = localFactsOf(destino);
  const photo = photoOf(destino, page.id);
  const city = DESTINATIONS[destino].name;
  const region = place.region ? regionLabelOf(destino, place.region) : areaName(destino);
  const url = `${SITE.url}${placePagePath(page)}`;
  // Only the "free" fact (public beach, viewpoint, OSM fee=no): never an example range on a public page.
  const price = placePrice(place, "conforto");

  // A per-car fee of the town (Bombinhas' TPA, travel-critic 06/12/2026): the beach is free, the car is not.
  // A static page has no trip date, so the season window is said in words, while the rule is still valid.
  const carRule = TRIP_RULES.find((r) => r.needsCar && r.window && r.destinations.includes(destino) && (!r.validUntil || r.validUntil >= new Date().toISOString().slice(0, 10)));
  const carFee = carRule?.window ? `taxa por carro de ${carRule.window.from.split("-").reverse().join("/")} a ${carRule.window.to.split("-").reverse().join("/")}` : null;

  // "Bom saber": the local rules the engine applies to this place, said once in plain words.
  const notes: string[] = [];
  const access = facts.beachAccess[page.id];
  if (access) notes.push(access.note);
  if (carRule) notes.push(carRule.text.pt);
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
  const near = nearby.length > 0 ? page.secoes.find((x) => NEAR_TITLE.test(x.titulo)) : undefined;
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
      ...(photo ? { image: absoluteUrl(photoSrc(photo, 1200), SITE.url) } : {}),
      subjectOf: { "@type": "Article", headline: page.h1, mainEntityOfPage: url, ...(photo ? { image: absoluteUrl(photoSrc(photo, 1200), SITE.url) } : {}), dateModified: page.revisadoEm, author: page.revisor.nome === PERSON.name ? PERSON : { "@type": "Person", name: page.revisor.nome }, publisher: ORGANIZATION },
    },
  ];

  return (
    <article className={`${s.guideNarrow} ${s.contentPage}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <nav aria-label="Você está em" className={`${s.small} ${s.muted} ${s.crumbs}`}>
        <Link href="/">Início</Link> › <Link href={GUIDES_PATH}>Guias</Link> › {hasHub(destino) ? <Link href={hubPath(destino)}>{city}</Link> : <span>{city}</span>} ›{" "}
        <span aria-current="page" className={s.crumbCurrent}>
          {place.name}
        </span>
      </nav>
      <h1 className={s.contentH1}>{page.h1}</h1>
      {/* Facts at a glance (06/12/2026, ux-critic): only what our data knows; each icon sits next to its words. */}
      <ul className={s.placeFacts}>
        <li>
          <InlineIcon name={KIND_ICON[place.kind] ?? "mapPin"} size={16} strokeWidth={2} />
          {KIND_LABEL[place.kind] ?? "Lugar"} · {region}, {city}
        </li>
        {draft?.duration_minutes && (
          <li>
            <InlineIcon name="clock" size={16} strokeWidth={2} />
            {durationLabel(draft.duration_minutes.typical, place.kind)}
          </li>
        )}
        {price.kind === "free" && (
          <li>
            <InlineIcon name="wallet" size={16} strokeWidth={2} />
            {freeLabel(place.kind)}
            {carFee && ` · ${carFee}`}
          </li>
        )}
        <li>
          <a href={osm} target="_blank" rel="noopener noreferrer">
            <InlineIcon name="map" size={16} strokeWidth={2} />
            Ver no mapa
            <span className={s.srOnly}> (abre em nova aba)</span>
          </a>
        </li>
      </ul>
      {photo && (
        <figure className={s.photoFigure}>
          <img
            className={s.contentPhoto}
            src={photoSrc(photo, 1200)}
            srcSet={photoSrcSet(photo)}
            sizes="(min-width: 760px) 704px, calc(100vw - 32px)"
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
        {ticket && <TicketButton place={page.id} name={place.name} offer={ticket} />}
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

      {page.secoes.map((x, i) => (x === near ? null : (
        <section key={x.titulo} className={s.contentText} aria-labelledby={`secao-${i + 1}`}>
          <h2 id={`secao-${i + 1}`} className={s.contentH2}>
            {x.titulo}
          </h2>
          <Markdown md={x.md} />
        </section>
      )))}

      <p className={s.contentInvite}>
        <Link href={planner}>Montar um roteiro com {place.name}</Link>, grátis e sem cadastro: ele entra como um pedido seu, no dia que fizer mais sentido.
      </p>

      {/* Cards in a slider (06/12/2026, tech lead): the same component as the end of the guides. */}
      {/* One "Perto daqui" (tech lead, 06/12/2026: no duplicated sections): the editorial section of that name,
          when there is one, gives the slider its title and intro. */}
      <CardSlider
        id="perto"
        title={near?.titulo ?? "Perto daqui"}
        items={nearby.map(({ p, km, hasPage }) => ({
          key: p.id,
          title: p.name,
          href: hasPage ? placePagePath({ destino, id: p.id }) : undefined,
          photo: photoOf(destino, p.id),
          badge: { icon: KIND_ICON[p.kind] ?? "mapPin", label: KIND_LABEL[p.kind] ?? "Lugar" },
          meta: <span>~{km < 1 ? `${Math.max(100, Math.round((km * 1000) / 100) * 100)} m` : `${String(Math.round(km * 10) / 10).replace(".", ",")} km`} em linha reta</span>,
        }))}
      >
        {near && (
          <div className={s.sliderIntro}>
            <Markdown md={near.md} />
          </div>
        )}
      </CardSlider>

      <GuideReads path={placePagePath(page)} />
      <GuideActions path={placePagePath(page)} title={page.h1} icons={{ like: <InlineIcon name="thumbsUp" size={20} />, dislike: <InlineIcon name="thumbsDown" size={20} />, save: <InlineIcon name="bookmark" size={20} />, share: <InlineIcon name="share" size={20} />, link: <InlineIcon name="link" size={18} />, whatsapp: <InlineIcon name="message" size={18} /> }} />

      <GuideSlider as="nav" id="nos-guias" title="Nos nossos guias" pages={guides} more={hasHub(destino) ? { href: hubPath(destino), label: "Ver todos", hidden: `os guias de ${areaName(destino)}` } : undefined} />

      <p className={`${s.small} ${s.muted}`}>
        Conteúdo revisado por {page.revisor.nome === PERSON.name ? <Link href="/sobre#quem-faz">{page.revisor.nome}</Link> : page.revisor.nome}, {page.revisor.sobre}, em {longDate(page.revisadoEm)}.
      </p>
      {/* Closed by default (tech lead, 06/12/2026): the list stays in the HTML, one tap to open. */}
      <details className={`${s.details} ${s.contentSources}`}>
        <summary>
          <h2 className={s.h3} style={{ margin: 0 }}>
            Fontes <span className={s.muted}>({page.fontes.length})</span>
          </h2>
        </summary>
        <ul>
          {page.fontes.map((f) => (
            <li key={f.url}>
              <a href={f.url} target="_blank" rel="noopener" className={s.extLink}>
                {f.nome}
                <InlineIcon name="externalLink" size={13} strokeWidth={2} />
                <span className={s.srOnly}> (abre em nova aba)</span>
              </a>
              , consultado em {longDate(f.consultadoEm)}
            </li>
          ))}
        </ul>
      </details>
    </article>
  );
}
