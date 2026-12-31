import type { Metadata } from "next";
import { InlineIcon, type IconName } from "../../../../(app)/_ui/Icon";
import { PhotoCredit } from "../../PhotoCredit";
import { readingMinutes } from "@/content/reading";
import Link from "next/link";
import { notFound } from "next/navigation";
import { INSTAGRAM, ORGANIZATION, PERSON, publicRobots, SITE, OG_IMAGE } from "@/app/site";
import { DESTINATIONS, type DestinationId } from "@/data/destinations";
import { areaName, CONTENT_PAGES, contentPath, findContent, findPlacePage, hasHub, hasPlacePage, hubPath, GUIDES_PATH, isStatePage, PLACE_PAGES, placePagePath, relatedPages, guideKind } from "@/content/pages";
import { PlaceView } from "./PlaceView";
import { GuideSlider } from "../../GuideSlider";
import { GuideActions } from "../../GuideActions";
import { GuideReads } from "../../GuideReads";
import { TicketButton, TicketList } from "../../TicketButton";
import { exampleTrip, type ExampleTrip } from "@/content/guide-minutes";
import { Markdown, inline } from "@/content/markdown";
import { guideReason } from "@/content/reason";
import type { ContentBlock } from "@/content/schema";
import { loadDestination, loadOrigins } from "@/prototype/data";
import { destinationData } from "@/prototype/registry";
import { buildItinerary, buildVersions, photoOf, placeById, regionLabelOf } from "@/prototype/engine";
import { longWeekends, nationalHolidays } from "@/prototype/dates";
import type { TripParams } from "@/prototype/params";
import { absoluteUrl, photoSrc, photoSrcSet } from "@/prototype/photo-src";
import { localFactsOf } from "@/prototype/local-facts";
import { DEFAULTS, tripQuery } from "@/prototype/query";
import { guideTicket } from "@/prototype/tickets";
import s from "../../../../(app)/prototipo.module.css";

/** Only the published pages exist: any other URL is a 404, never a thin fallback. */
export const dynamicParams = false;
export const generateStaticParams = () => [
  ...CONTENT_PAGES.map((p) => ({ cidade: p.destino, pagina: p.pagina })),
  // Place pages share the URL space: /destinos/<cidade>/<place id> (content.test.ts bars a clash with a guide).
  ...PLACE_PAGES.map((p) => ({ cidade: p.destino, pagina: p.id })),
];

type Params = Promise<{ cidade: string; pagina: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { cidade, pagina } = await params;
  const page = findContent(cidade, pagina);
  const place = page ? null : findPlacePage(cidade, pagina);
  if (place) {
    return {
      title: { absolute: place.title.length <= 47 ? `${place.title} | Roteiro SC` : place.title },
      description: place.description,
      alternates: { canonical: placePagePath(place) },
      robots: publicRobots,
      openGraph: { type: "article", title: place.title, description: place.description, url: placePagePath(place), siteName: "Roteiro SC", locale: "pt_BR", images: OG_IMAGE },
    };
  }
  if (!page) return {};
  return {
    // Search results cut around 60 characters: the brand only goes in when it fits.
    title: { absolute: page.title.length <= 47 ? `${page.title} | Roteiro SC` : page.title },
    description: page.description,
    alternates: { canonical: contentPath(page) },
    robots: publicRobots,
    openGraph: { type: "article", title: page.title, description: page.description, url: contentPath(page), siteName: "Roteiro SC", locale: "pt_BR", images: OG_IMAGE },
  };
}

/** "2 dez. 2026": the byline's short date (the full one stays in the <time> attribute). */
const metaDate = (iso: string) => new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`)).replace(/ de /g, " ");
const longDate = (iso: string) => new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));

export default async function ContentPageView({ params }: { params: Params }) {
  const { cidade, pagina } = await params;
  const page = findContent(cidade, pagina);
  if (!page) {
    const place = findPlacePage(cidade, pagina);
    if (!place) notFound();
    await loadDestination(place.destino);
    return <PlaceView page={place} />;
  }
  // A city page, or a state-wide page (destino "santa-catarina") whose places come from several cities.
  const destino: DestinationId | null = isStatePage(page) ? null : (page.destino as DestinationId);
  const needed = new Set<DestinationId>([...(destino ? [destino] : []), ...page.blocos.flatMap((b) => (b.tipo === "lugares" && b.destino ? [b.destino] : []))]);
  const related = relatedPages(page);
  for (const d of needed) await loadDestination(d);
  if (page.blocos.some((b) => b.tipo === "roteiro")) await loadOrigins();
  const city = areaName(page.destino);
  const url = `${SITE.url}${contentPath(page)}`;
  const ctaBlock = page.blocos.find((b) => b.tipo === "cta");
  const cta = ctaBlock && ctaBlock.tipo === "cta" ? plannerHref(destino ?? "auto", ctaBlock.dias, ctaBlock.mes) : null;
  // Sections with a title: chips on the phone, the side summary on the desktop.
  // A text block pointing to the city's other guides ("Outros guias de X") would repeat the "Mais guias" slider
  // below: its text becomes the slider's intro instead (tech lead, 06/12/2026: no duplicated sections).
  const intoRelated = (b: ContentBlock) => related.same.length + related.other.length > 0 && b.tipo === "texto" && Boolean(b.titulo && RELATED_TITLE.test(b.titulo));
  const relatedIntro = page.blocos.flatMap((b) => (b.tipo === "texto" && intoRelated(b) ? [b.md] : []));
  const sections = page.blocos.flatMap((b, i) => (intoRelated(b) ? [] : b.tipo === "lugares" || (b.tipo === "texto" && b.titulo) || b.tipo === "dicas" || b.tipo === "clima" || b.tipo === "roteiro" || b.tipo === "feriados" ? [{ id: `secao-${i + 1}`, title: (b.tipo === "texto" ? b.titulo! : b.titulo).split(":")[0]! }] : []));
  const placeRefs = page.blocos.flatMap((b) => (b.tipo === "lugares" ? b.ids.map((id) => ({ d: (b.destino ?? destino)!, id })) : []));
  const places = placeRefs.map((r) => ({ d: r.d, p: placeById(r.d, r.id) })).filter((x): x is { d: DestinationId; p: NonNullable<typeof x.p> } => Boolean(x.p));
  // "N dias": the example itinerary, built once here for the page and its structured data.
  const trips = destino ? page.blocos.flatMap((b) => (b.tipo === "roteiro" ? [exampleTrip(destino, b)] : [])) : [];

  // Reading time from what the page shows (reading.ts): our text plus the places and stops our data adds.
  const minutes = readingMinutes(page, { places: places.length, stops: trips.reduce((n, tr) => n + tr.itinerary.days.reduce((m, d) => m + d.stops.length, 0), 0) });

  // Structured data only where it is real: breadcrumb, the article (dated) and the list of attractions. No Offer, no price.
  const cover = page.capa && destino ? photoOf(destino, page.capa) : null;
  const coverPlace = cover && destino ? placeById(destino, page.capa!) : null;
  const firstPhotoOf = [cover,...places.map((x) => photoOf(x.d, x.p.id)), ...(destino ? trips.flatMap((t) => t.itinerary.days.flatMap((d) => d.stops.map((st) => photoOf(destino, st.place.id)))) : [])].find(Boolean) ?? null;
  const firstPhoto = firstPhotoOf ? absoluteUrl(photoSrc(firstPhotoOf, 1200), SITE.url) : null;
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        // The city hub (/destinos/<cidade>) only exists with 5 guides: without it, no middle item without a URL.
        { "@type": "ListItem", position: 1, name: "Roteiro SC", item: `${SITE.url}/` },
        { "@type": "ListItem", position: 2, name: "Guias", item: `${SITE.url}${GUIDES_PATH}` },
        ...(destino && hasHub(destino) ? [{ "@type": "ListItem", position: 3, name: city, item: `${SITE.url}${hubPath(destino)}` }] : []),
        { "@type": "ListItem", position: destino && hasHub(destino) ? 4 : 3, name: guideKind(page).label, item: url },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: page.h1,
      description: page.description,
      datePublished: page.publicadoEm,
      dateModified: page.revisadoEm,
      timeRequired: `PT${minutes}M`,
      inLanguage: "pt-BR",
      author: page.revisor.nome === PERSON.name ? PERSON : { "@type": "Person", name: page.revisor.nome, description: page.revisor.sobre },
      publisher: ORGANIZATION,
      mainEntityOfPage: url,
      ...(firstPhoto ? { image: firstPhoto } : {}),
    },
    ...(places.length
      ? [
          {
            "@context": "https://schema.org",
            "@type": "ItemList",
            itemListElement: places.map(({ p }, i) => ({
              "@type": "ListItem",
              position: i + 1,
              item: { "@type": "TouristAttraction", name: p.name, geo: { "@type": "GeoCoordinates", latitude: p.geo.lat, longitude: p.geo.lng } },
            })),
          },
        ]
      : []),
    ...trips.map((t) => ({
      "@context": "https://schema.org",
      "@type": "TouristTrip",
      name: page.h1,
      description: page.description,
      touristType: PROFILE_LABEL[t.perfil],
      itinerary: {
        "@type": "ItemList",
        itemListElement: t.itinerary.days
          .flatMap((d) => d.stops.filter((st) => st.place.kind !== "restaurant" && st.place.kind !== "bar"))
          .map((st, i) => ({ "@type": "ListItem", position: i + 1, item: { "@type": "TouristAttraction", name: st.place.name, geo: { "@type": "GeoCoordinates", latitude: st.place.geo.lat, longitude: st.place.geo.lng } } })),
      },
    })),
  ];

  return (
    // Desktop (≥ 1100 px): the text column stays readable (~70 characters) and a sticky side column holds the
    // summary and the planner card; below that, one column with the chips and the invite inline.
    <div className={s.guideLayout}>
    <article className={`${s.guideMain} ${s.contentPage}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <nav aria-label="Você está em" className={`${s.small} ${s.muted} ${s.crumbs}`}>
        <Link href="/">Início</Link> › <Link href={GUIDES_PATH}>Guias</Link> › {destino && hasHub(destino) ? <Link href={hubPath(destino)}>{city}</Link> : <span>{city}</span>} ›{" "}
        {/* The guide itself, short (seo-critic, 06/12/2026): the kind, not the H1 repeated just below; same name in the JSON-LD. */}
        <span aria-current="page" className={s.crumbCurrent}>
          {guideKind(page).label}
        </span>
      </nav>
      <h1 className={s.contentH1}>{page.h1}</h1>
      {/* Byline as three items with icons (07/12/2026, tech lead: the one paragraph read as a jumble on phones).
          Same words and date in the HTML as before: only the layout changed. */}
      <ul className={s.guideMeta}>
        <li className={s.readingTime}>
          <InlineIcon name="clock" size={15} strokeWidth={2} />
          {minutes} min de leitura
        </li>
        <li>
          <InlineIcon name="calendar" size={15} strokeWidth={2} />
          <span>
            <span className={s.srOnly}>Revisado em </span>
            <time dateTime={page.revisadoEm}>{metaDate(page.revisadoEm)}</time>
          </span>
        </li>
        <li className={s.guideMetaWho}>
          <InlineIcon name="user-check" size={15} strokeWidth={2} />
          <span>
            Conteúdo revisado por {page.revisor.nome === PERSON.name ? <Link href="/sobre#quem-faz">{page.revisor.nome}</Link> : page.revisor.nome}, {page.revisor.sobre}
          </span>
        </li>
      </ul>
      {cover && coverPlace && (
        // The guide's cover (capa, picked by hand), right under the title (06/12/2026): the page's LCP.
        <figure className={`${s.photoFigure} ${s.guideCover}`}>
          <img
            className={s.contentPhoto}
            src={photoSrc(cover, 1200)}
            srcSet={photoSrcSet(cover)}
            sizes="(min-width: 760px) 704px, calc(100vw - 32px)"
            width={cover.width}
            height={cover.height}
            alt={`${coverPlace.name}, ${city}`}
            fetchPriority="high"
            decoding="async"
          />
          <PhotoCredit photo={cover} name={coverPlace.name} thumb={false} />
        </figure>
      )}
      {page.resumo && (
        // A label, not a heading: the same H2 on every guide would be the site's only repeated one (seo-critic).
        <aside className={s.contentSummary} aria-labelledby="em-30-segundos">
          {/* "Resumo do guia" (tech lead + copywriter, 06/12/2026): a bare "Em 30 segundos" read like "the trip in 30 seconds". */}
          <p id="em-30-segundos" className={s.contentSummaryTitle}>
            <InlineIcon name="bookOpen" size={16} strokeWidth={2} />
            Resumo do guia
          </p>
          <ul>
            {page.resumo.map((line) => (
              <li key={line}>{inline(line)}</li>
            ))}
          </ul>
        </aside>
      )}
      {sections.length >= 3 && (
        <nav aria-label="Nesta página" className={`${s.guideInline} ${s.guideChips}`}>
          <ul className={s.contentToc}>
            {sections.map((x) => (
              <li key={x.id}>
                <a href={`#${x.id}`}>{x.title}</a>
              </li>
            ))}
          </ul>
        </nav>
      )}
      {cta && (
        <p className={`${s.contentInvite} ${s.guideInline}`}>
          Sem tempo de ler tudo? <Link href={cta}>Monte o roteiro de {city} em 2 minutos</Link>, grátis e sem cadastro.
        </p>
      )}
      {page.blocos.map((block, i) => intoRelated(block) ? null : (
        <Block
          key={i}
          id={`secao-${i + 1}`}
          block={block}
          destino={destino}
          city={city}
          trip={block.tipo === "roteiro" ? trips[page.blocos.slice(0, i).filter((b) => b.tipo === "roteiro").length] : undefined}
          first={!cover && i === page.blocos.findIndex((b) => b.tipo === "lugares")}
          cover={cover ? page.capa : undefined}
          // Where-to-stay pages answer about lodging: a ticket button there would only distract (seo-critic, 28/12/2026).
          tickets={page.tipo !== "onde-ficar"}
          ticketNotice={i === page.blocos.findIndex((b) => b.tipo === "lugares" && b.ids.some((x) => ticketFor(b.destino ?? destino, x)))}
        />
      ))}
      <GuideReads path={contentPath(page)} />
      <GuideActions path={contentPath(page)} title={page.h1} icons={{ like: <InlineIcon name="thumbsUp" size={20} />, dislike: <InlineIcon name="thumbsDown" size={20} />, save: <InlineIcon name="bookmark" size={20} />, share: <InlineIcon name="share" size={20} />, link: <InlineIcon name="link" size={18} />, whatsapp: <InlineIcon name="message" size={18} /> }} />
      {/* One slider: the city's guides, then the same topic elsewhere (the card says the city); the hub as the
          header link (seo-critic + ux-critic, 06/12/2026). Same links as before, all in the server HTML. */}
      <GuideSlider
        as="nav"
        id="veja-tambem"
        title={related.same.length > 0 ? `Mais guias de ${areaName(page.destino)}` : "Veja também"}
        pages={[...related.same, ...related.other]}
        more={!isStatePage(page) && hasHub(page.destino) ? { href: hubPath(page.destino), label: "Ver todos", hidden: `os guias de ${areaName(page.destino)}` } : { href: GUIDES_PATH, label: "Ver todos", hidden: "os guias" }}
      >
        {relatedIntro.length > 0 && (
          <div className={s.sliderIntro}>
            {relatedIntro.map((md) => (
              <Markdown key={md} md={md} />
            ))}
          </div>
        )}
      </GuideSlider>
      {/* Instagram (tech lead, 15/12/2026, after ux/seo/product review): one text line after the internal links,
          no embed, no promise of frequency. */}
      <p className={s.socialLine}>
        Dicas de {areaName(page.destino)} no Instagram:{" "}
        <a href={INSTAGRAM.url} target="_blank" rel="me noopener noreferrer" className={s.extLink}>
          {INSTAGRAM.handle}
          <InlineIcon name="externalLink" size={13} strokeWidth={2} />
          <span className={s.srOnly}> (Instagram do Roteiro SC, abre em nova aba)</span>
        </a>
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
    <aside className={s.guideAside} aria-label="Nesta página e planejador">
      {sections.length >= 3 && (
        <nav aria-labelledby="nesta-pagina">
          <h2 id="nesta-pagina" className={s.guideAsideTitle}>
            Nesta página
          </h2>
          <ul className={s.guideAsideToc}>
            {sections.map((x) => (
              <li key={x.id}>
                <a href={`#${x.id}`}>{x.title}</a>
              </li>
            ))}
          </ul>
        </nav>
      )}
      {cta && (
        <div className={s.guideAsideCta}>
          <strong>Seu roteiro de {city}, grátis</strong>
          <p>Diga quem vai, quantos dias e quanto quer gastar. O roteiro sai dia a dia, sem cadastro.</p>
          <Link className={s.btn} href={cta}>
            Montar meu roteiro
          </Link>
        </div>
      )}
    </aside>
    </div>
  );
}

/** The planner with the destination (and days, month) filled in. */
const plannerHref = (destino: DestinationId | "auto", dias?: number, mes?: number) => `/planejar?${tripQuery({ ...DEFAULTS, destino, ...(dias ? { dias } : {}), ...(mes ? { mes } : {}) })}`;

const MONTHS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];


const PROFILE_LABEL = { casal: "casal", familia: "família com duas crianças", amigos: "grupo de quatro amigos" } as const;
/** The part of the day at a glance (06/12/2026, ux-critic): the label stays, the icon only reinforces it. */
const SLOT_ICON: Record<string, IconName> = { morning: "sun", lunch: "utensils", afternoon: "cloudSun", sunset: "sunset", dinner: "utensils", night: "moon" };
const SLOT_LABEL: Record<string, string> = { morning: "Manhã", lunch: "Almoço", afternoon: "Tarde", sunset: "Pôr do sol", dinner: "Jantar", night: "Noite" };

/**
 * The engine's itinerary for a "N dias" page: fixed group and month, the destination itself as origin (no
 * travel legs: those depend on where each reader leaves from), first version. Deterministic for a given year.
 */
/** Titles of text blocks that only point to other guides of the city (merged into "Mais guias"). */
const RELATED_TITLE = /^outros guias de |\bnos guias de /i;

const ticketFor = (destino: DestinationId | null, id: string) => (destino ? guideTicket(destino, placeById(destino, id)?.tags ?? {}) : null);

function Block({ id, block, destino, city, first, trip, cover, tickets, ticketNotice }: { id: string; block: ContentBlock; destino: DestinationId | null; city: string; first: boolean; trip?: ExampleTrip; cover?: string; tickets: boolean; ticketNotice: boolean }) {
  if (block.tipo === "texto") {
    const offers = (tickets ? (block.ingressos ?? []) : []).flatMap((place) => {
      const offer = ticketFor(destino, place);
      return offer && destino ? [{ place, name: placeById(destino, place)!.name, offer }] : [];
    });
    return (
      <section className={s.contentText}>
        {block.titulo && (
          <h2 id={id} className={s.contentH2}>
            {block.titulo}
          </h2>
        )}
        <Markdown md={block.md} />
        {offers.length > 0 && <TicketList tickets={offers} />}
      </section>
    );
  }
  if (block.tipo === "dicas")
    return (
      <section className={s.contentText}>
        <h2 id={id} className={`${s.contentH2} ${s.contentH2Icon}`}>
          <InlineIcon name="lightbulb" size={22} strokeWidth={1.8} />
          {block.titulo}
        </h2>
        <ul className={s.contentTipCards}>
          {block.itens.map((item) => (
            <li key={item}>{inline(item)}</li>
          ))}
        </ul>
      </section>
    );
  if (block.tipo === "clima") {
    if (!destino) return null;
    const d = DESTINATIONS[destino];
    const region = block.regiao ?? ("centro" in d.regions ? "centro" : Object.keys(d.regions)[0]!);
    const rows = destinationData(destino).climate.filter((c) => c.region === region).sort((a, b) => a.month - b.month);
    if (rows.length !== 12) return null;
    const period = rows[0]!.period;
    const hasSea = rows.every((r) => typeof r.sea_temp_c === "number");
    return (
      <section className={s.contentText}>
        <h2 id={id} className={s.contentH2}>
          {block.titulo}
        </h2>
        {block.intro && <Markdown md={block.intro} />}
        <div className={s.contentTableWrap}>
          <table className={s.contentTable}>
            <caption className={`${s.small} ${s.muted}`}>
              Médias de {period.from.slice(0, 4)} a {period.to.slice(0, 4)} em {regionLabelOf(destino, region)}.
            </caption>
            <thead>
              <tr>
                <th scope="col">Mês</th>
                <th scope="col">Mín–máx</th>
                <th scope="col">Dias com chuva</th>
                {hasSea && <th scope="col">Mar</th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.month}>
                  <th scope="row">{MONTHS[r.month - 1]}</th>
                  <td>
                    {Math.round(r.temp_min_c)}–{Math.round(r.temp_max_c)} °C
                  </td>
                  <td>{Math.round(r.rainy_days)}</td>
                  {hasSea && <td>{Math.round(r.sea_temp_c!)} °C</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    );
  }
  if (block.tipo === "cta") {
    return (
      <aside className={s.contentCta}>
        <h2 className={s.contentH2}>{block.titulo}</h2>
        <p>{block.texto}</p>
        <Link className={s.btn} href={plannerHref(destino ?? "auto", block.dias, block.mes)}>
          {/* Short: the city is in the card's title, and the long label broke in two lines on the phone. */}
          Montar meu roteiro
        </Link>
      </aside>
    );
  }
  if (block.tipo === "roteiro") return trip && destino ? <ExampleItinerary id={id} block={block} destino={destino} trip={trip} /> : null;
  if (block.tipo === "feriados") return <Holidays id={id} block={block} />;
  // Places from our data: photo (credit one tap away), region, the reviewed reason, rain and access badges.
  const placesOf = block.destino ?? destino;
  if (!placesOf) return null;
  const data = destinationData(placesOf);
  const facts = localFactsOf(placesOf);
  return (
    <section className={s.contentText}>
      <h2 id={id} className={s.contentH2}>
        {block.titulo}
      </h2>
      {block.intro && <Markdown md={block.intro} />}
      {tickets && ticketNotice && (
        <p className={`${s.small} ${s.muted}`} data-nosnippet="">
          ★ Os botões de ingresso são links de parceiro, que ajudam a manter o Roteiro SC grátis. O cupom já vai no link; se o desconto não aparecer, cole no carrinho.
        </p>
      )}
      <ul className={s.contentPlaces}>
        {block.ids.map((id, i) => {
          const place = placeById(placesOf, id);
          if (!place) return null;
          const draft = data.drafts.get(id);
          // The cover is already on top of the page: its place keeps the text, not the same photo again.
          const photo = id === cover ? null : photoOf(placesOf, id);
          const reason = guideReason(draft?.description ?? draft?.why_templates[0]);
          const access = facts.beachAccess[id];
          const ticket = tickets ? ticketFor(placesOf, id) : null;
          return (
            // No good photo: the text takes the whole row (decided 01/12/2026: no photo beats a weak one, and no empty box).
            <li key={id} className={`${s.contentPlace} ${!photo ? s.contentPlaceNoPhoto : i > 0 ? s.contentPlaceThumb : ""}`}>
              {photo && (
                <figure className={s.photoFigure}>
                  <img
                    className={s.contentPhoto}
                    src={photoSrc(photo, i === 0 ? 1200 : 500)}
                    srcSet={photoSrcSet(photo)}
                    sizes={i === 0 ? "(min-width: 760px) 704px, calc(100vw - 32px)" : "(min-width: 600px) 200px, 120px"}
                    width={photo.width}
                    height={photo.height}
                    alt={`${place.name}, ${city}`}
                    loading={first && i === 0 ? "eager" : "lazy"}
                    fetchPriority={first && i === 0 ? "high" : undefined}
                    decoding="async"
                  />
                  <PhotoCredit photo={photo} name={place.name} thumb={i > 0} />
                </figure>
              )}
              <div className={s.contentPlaceBody}>
                <h3 className={s.contentH3}>{hasPlacePage(placesOf, id) ? <Link href={placePagePath({ destino: placesOf, id })}>{place.name}</Link> : place.name}</h3>
                <p className={`${s.small} ${s.muted}`}>
                  {place.region ? regionLabelOf(placesOf, place.region) : areaName(placesOf)}
                  {draft?.weather.rain_ok ? " · boa opção com chuva" : ""}
                  {access ? ` · ${access.note}` : ""}
                </p>
                {reason && <p>{reason}</p>}
                {ticket && <TicketButton place={id} name={place.name} offer={ticket} short />}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** The engine's example itinerary of a "N dias" page: day by day, a photo per day when one is good, the rain plan. */
function ExampleItinerary({ id, block, destino, trip }: { id: string; block: Extract<ContentBlock, { tipo: "roteiro" }>; destino: DestinationId; trip: ExampleTrip }) {
  const { itinerary, version } = trip;
  const planner = `/planejar?${tripQuery({ ...trip.trip, de: DEFAULTS.de })}`;
  return (
    <section className={s.contentText}>
      <h2 id={id} className={s.contentH2}>
        {block.titulo}
      </h2>
      {block.intro && <Markdown md={block.intro} />}
      <p className={`${s.small} ${s.muted}`}>
        Roteiro de exemplo {monthsLabel(itinerary.days.map((d) => d.date))}, para {PROFILE_LABEL[block.perfil]}, com base em {version.baseName}. Chegada e volta dependem de onde você sai:
        o planejador monta essa parte para você.
      </p>
      <ol className={s.exampleDays}>
        {itinerary.days.map((day) => {
          const withPhoto = day.stops.find((st) => st.place.kind !== "restaurant" && st.place.kind !== "bar" && photoOf(destino, st.place.id));
          const photo = withPhoto ? photoOf(destino, withPhoto.place.id) : null;
          return (
            <li key={day.number} className={s.exampleDay}>
              <h3 className={s.contentH3}>
                Dia {day.number} · {regionLabelOf(destino, day.region)}
              </h3>
              {photo && withPhoto && (
                <figure className={s.photoFigure}>
                  <img
                    className={s.contentPhoto}
                    src={photoSrc(photo, 800)}
                    srcSet={photoSrcSet(photo)}
                    sizes="(min-width: 760px) 704px, calc(100vw - 32px)"
                    width={photo.width}
                    height={photo.height}
                    alt={`${withPhoto.place.name}, ${DESTINATIONS[destino].name}`}
                    loading="lazy"
                    decoding="async"
                  />
                  <figcaption className={`${s.tiny} ${s.muted}`}>
                    {withPhoto.place.name} · Foto: {photo.author} ·{" "}
                    <a href={photo.page_url} target="_blank" rel="noopener noreferrer">
                      {photo.source === "unsplash" ? "Unsplash" : photo.license}
                    </a>
                  </figcaption>
                </figure>
              )}
              <ul className={s.exampleStops}>
                {day.stops.map((st) => (
                  <li key={`${st.slot}-${st.place.id}`}>
                    <span className={s.exampleSlot}>
                      {SLOT_ICON[st.slot] && <InlineIcon name={SLOT_ICON[st.slot]!} size={15} strokeWidth={2} />}
                      {SLOT_LABEL[st.slot] ?? st.slot}
                    </span>
                    <span>
                      <strong>{st.place.name}</strong>
                      {guideReason(st.why[0]) ? <span className={s.muted}> · {guideReason(st.why[0])}</span> : null}
                    </span>
                  </li>
                ))}
              </ul>
              {day.rainPlan && <p className={`${s.small} ${s.muted}`}>Se chover: {day.rainPlan.name}.</p>}
            </li>
          );
        })}
      </ol>
      <Link className={s.btnSoft} href={planner}>
        Abrir este roteiro e ajustar ao seu grupo
      </Link>
    </section>
  );
}

/** "para março", or "entre março e abril" when the engine moved the dates (it avoids Easter, Carnaval…). */
const monthsLabel = (dates: string[]) => {
  const months = [...new Set(dates.map((d) => Number(d.slice(5, 7))))].map((m) => MONTHS[m - 1]!.toLowerCase());
  return months.length === 1 ? `para ${months[0]}` : `entre ${months[0]} e ${months[months.length - 1]}`;
};

const WEEKDAY = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const weekdayOf = (iso: string) => WEEKDAY[new Date(`${iso}T12:00:00Z`).getUTCDay()]!;
const shortDate = (iso: string) => `${Number(iso.slice(8, 10))}/${iso.slice(5, 7)}`;

/** National holidays of the year and the long weekends they make (dates.ts): the text never types a date. */
function Holidays({ id, block }: { id: string; block: Extract<ContentBlock, { tipo: "feriados" }> }) {
  const holidays = nationalHolidays(block.ano);
  const weekends = longWeekends(`${block.ano - 1}-12-31`, 30).filter((w) => w.start.startsWith(String(block.ano)) || w.start.startsWith(`${block.ano - 1}-12`));
  return (
    <section className={s.contentText}>
      <h2 id={id} className={s.contentH2}>
        {block.titulo}
      </h2>
      {block.intro && <Markdown md={block.intro} />}
      <div className={s.contentTableWrap}>
        <table className={s.contentTable}>
          <caption className={`${s.small} ${s.muted}`}>Feriados nacionais de {block.ano}. Pontos facultativos marcados; feriados municipais variam por cidade.</caption>
          <thead>
            <tr>
              <th scope="col">Data</th>
              <th scope="col">Dia</th>
              <th scope="col">Feriado</th>
            </tr>
          </thead>
          <tbody>
            {holidays.map((h) => (
              <tr key={h.date + h.name}>
                <th scope="row">{shortDate(h.date)}</th>
                <td>{weekdayOf(h.date)}</td>
                <td>
                  {h.name}
                  {h.optional ? " (ponto facultativo)" : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3 className={s.contentH3}>Feriadões de {block.ano}</h3>
      <ul className={s.contentTips}>
        {weekends.map((w) => (
          <li key={w.start}>
            <strong>{w.name}</strong>: {w.days} dias a partir de {weekdayOf(w.start)}, {shortDate(w.start)}
            {w.bridge ? ", emendando 1 dia útil" : ""}
            {w.peaks.length ? ` · ${w.peaks.join(", ")}` : ""}
          </li>
        ))}
      </ul>
    </section>
  );
}

