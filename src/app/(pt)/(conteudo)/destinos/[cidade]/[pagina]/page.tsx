import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ORGANIZATION, PERSON, publicRobots, SITE } from "@/app/site";
import { DESTINATIONS, type DestinationId } from "@/data/destinations";
import { CONTENT_PAGES, contentPath, findContent, hasHub, hubPath, GUIDES_PATH } from "@/content/pages";
import { Markdown, inline } from "@/content/markdown";
import type { ContentBlock } from "@/content/schema";
import { loadDestination } from "@/prototype/data";
import { destinationData } from "@/prototype/registry";
import { photoOf, placeById, regionLabelOf } from "@/prototype/engine";
import { photoSrc, photoSrcSet } from "@/prototype/photo-src";
import { localFactsOf } from "@/prototype/local-facts";
import { DEFAULTS, tripQuery } from "@/prototype/query";
import s from "../../../../(app)/prototipo.module.css";

/** Only the published pages exist: any other URL is a 404, never a thin fallback. */
export const dynamicParams = false;
export const generateStaticParams = () => CONTENT_PAGES.map((p) => ({ cidade: p.destino, pagina: p.pagina }));

type Params = Promise<{ cidade: string; pagina: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { cidade, pagina } = await params;
  const page = findContent(cidade, pagina);
  if (!page) return {};
  return {
    // Search results cut around 60 characters: the brand only goes in when it fits.
    title: { absolute: page.title.length <= 47 ? `${page.title} | Roteiro SC` : page.title },
    description: page.description,
    alternates: { canonical: contentPath(page) },
    robots: publicRobots,
    openGraph: { type: "article", title: page.title, description: page.description, url: contentPath(page), siteName: "Roteiro SC", locale: "pt_BR" },
  };
}

const longDate = (iso: string) => new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));

export default async function ContentPageView({ params }: { params: Params }) {
  const { cidade, pagina } = await params;
  const page = findContent(cidade, pagina);
  if (!page) notFound();
  const destino = page.destino as DestinationId;
  await loadDestination(destino);
  const city = DESTINATIONS[destino].name;
  const url = `${SITE.url}${contentPath(page)}`;
  const ctaBlock = page.blocos.find((b) => b.tipo === "cta");
  const cta = ctaBlock && ctaBlock.tipo === "cta" ? plannerHref(destino, ctaBlock.dias, ctaBlock.mes) : null;
  // Sections with a title: chips on the phone, the side summary on the desktop.
  const sections = page.blocos.flatMap((b, i) => (b.tipo === "lugares" || (b.tipo === "texto" && b.titulo) || b.tipo === "dicas" || b.tipo === "clima" ? [{ id: `secao-${i + 1}`, title: (b.tipo === "texto" ? b.titulo! : b.titulo).split(":")[0]! }] : []));
  const places = page.blocos.flatMap((b) => (b.tipo === "lugares" ? b.ids : [])).map((id) => placeById(destino, id)).filter((p) => p !== null && p !== undefined);

  // Structured data only where it is real: breadcrumb, the article (dated) and the list of attractions. No Offer, no price.
  const firstPhotoOf = places.map((p) => photoOf(destino, p.id)).find(Boolean) ?? null;
  const firstPhoto = firstPhotoOf ? photoSrc(firstPhotoOf, 1200) : null;
  const related = CONTENT_PAGES.filter((p) => p !== page).sort((a, b) => Number(b.destino === destino) - Number(a.destino === destino));
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        // The city hub (/destinos/<cidade>) only exists with 5 guides: without it, no middle item without a URL.
        { "@type": "ListItem", position: 1, name: "Roteiro SC", item: `${SITE.url}/` },
        { "@type": "ListItem", position: 2, name: "Guias", item: `${SITE.url}${GUIDES_PATH}` },
        ...(hasHub(destino) ? [{ "@type": "ListItem", position: 3, name: city, item: `${SITE.url}${hubPath(destino)}` }] : []),
        { "@type": "ListItem", position: hasHub(destino) ? 4 : 3, name: page.h1, item: url },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: page.h1,
      description: page.description,
      datePublished: page.publicadoEm,
      dateModified: page.revisadoEm,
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
            itemListElement: places.map((p, i) => ({
              "@type": "ListItem",
              position: i + 1,
              item: { "@type": "TouristAttraction", name: p.name, geo: { "@type": "GeoCoordinates", latitude: p.geo.lat, longitude: p.geo.lng } },
            })),
          },
        ]
      : []),
  ];

  return (
    // Desktop (≥ 1100 px): the text column stays readable (~70 characters) and a sticky side column holds the
    // summary and the planner card; below that, one column with the chips and the invite inline.
    <div className={s.guideLayout}>
    <article className={`${s.guideMain} ${s.contentPage}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <nav aria-label="Você está em" className={`${s.small} ${s.muted} ${s.crumbs}`}>
        <Link href="/">Início</Link> › <Link href={GUIDES_PATH}>Guias</Link> › {hasHub(destino) ? <Link href={hubPath(destino)}>{city}</Link> : <span>{city}</span>}
      </nav>
      <h1 className={s.contentH1}>{page.h1}</h1>
      <p className={`${s.small} ${s.muted}`}>
        Conteúdo revisado por {page.revisor.nome === PERSON.name ? <Link href="/sobre#quem-faz">{page.revisor.nome}</Link> : page.revisor.nome}, {page.revisor.sobre}, em{" "}
        {longDate(page.revisadoEm)}.
      </p>
      {sections.length >= 3 && (
        <nav aria-label="Nesta página" className={s.guideInline}>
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
          Sem tempo de ler tudo? <Link href={cta}>Monte o roteiro de {city} em 2 minutos</Link>, com essas regras aplicadas.
        </p>
      )}
      {page.blocos.map((block, i) => (
        <Block key={i} id={`secao-${i + 1}`} block={block} destino={destino} city={city} first={i === page.blocos.findIndex((b) => b.tipo === "lugares")} />
      ))}
      {related.length > 0 && (
        <nav aria-labelledby="veja-tambem" className={s.contentText}>
          <h2 id="veja-tambem" className={s.contentH2}>
            Veja também
          </h2>
          <ul className={s.contentTips}>
            {related.map((p) => (
              <li key={contentPath(p)}>
                <Link href={contentPath(p)}>{p.h1}</Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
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
          <strong>Seu roteiro de {city}</strong>
          <p>Diga quem vai, quantos dias e quanto quer gastar. A gente monta a viagem com essas regras aplicadas.</p>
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
const plannerHref = (destino: DestinationId, dias?: number, mes?: number) => `/planejar?${tripQuery({ ...DEFAULTS, destino, ...(dias ? { dias } : {}), ...(mes ? { mes } : {}) })}`;

const MONTHS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

function Block({ id, block, destino, city, first }: { id: string; block: ContentBlock; destino: DestinationId; city: string; first: boolean }) {
  if (block.tipo === "texto")
    return (
      <section className={s.contentText}>
        {block.titulo && (
          <h2 id={id} className={s.contentH2}>
            {block.titulo}
          </h2>
        )}
        <Markdown md={block.md} />
      </section>
    );
  if (block.tipo === "dicas")
    return (
      <section className={s.contentText}>
        <h2 id={id} className={s.contentH2}>
          {block.titulo}
        </h2>
        <ul className={s.contentTips}>
          {block.itens.map((item) => (
            <li key={item}>{inline(item)}</li>
          ))}
        </ul>
      </section>
    );
  if (block.tipo === "clima") {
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
        <Link className={s.btn} href={plannerHref(destino, block.dias, block.mes)}>
          Montar minha viagem para {city}
        </Link>
      </aside>
    );
  }
  // Places from our data: photo (credit one tap away), region, the reviewed reason, rain and access badges.
  const data = destinationData(destino);
  const facts = localFactsOf(destino);
  return (
    <section className={s.contentText}>
      <h2 id={id} className={s.contentH2}>
        {block.titulo}
      </h2>
      {block.intro && <Markdown md={block.intro} />}
      <ul className={s.contentPlaces}>
        {block.ids.map((id, i) => {
          const place = placeById(destino, id);
          if (!place) return null;
          const draft = data.drafts.get(id);
          const photo = photoOf(destino, id);
          const reason = draft?.description ?? draft?.why_templates[0] ?? null;
          const access = facts.beachAccess[id];
          return (
            // No good photo: the text takes the whole row (decided 01/12/2026: no photo beats a weak one, and no empty box).
            <li key={id} className={`${s.contentPlace} ${!photo ? s.contentPlaceNoPhoto : i > 0 ? s.contentPlaceThumb : ""}`}>
              {photo && (
                <figure className={s.photoFigure}>
                  <img
                    className={s.contentPhoto}
                    src={photoSrc(photo, i === 0 ? 1200 : 500)}
                    srcSet={photoSrcSet(photo)}
                    sizes={i === 0 ? "(min-width: 760px) 704px, 100vw" : "(min-width: 600px) 200px, 120px"}
                    width={photo.width}
                    height={photo.height}
                    alt={`${place.name}, ${city}`}
                    loading={first && i === 0 ? "eager" : "lazy"}
                    fetchPriority={first && i === 0 ? "high" : undefined}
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
              <div className={s.contentPlaceBody}>
                <h3 className={s.contentH3}>{place.name}</h3>
                <p className={`${s.small} ${s.muted}`}>
                  {place.region ? regionLabelOf(destino, place.region) : city}
                  {draft?.weather.rain_ok ? " · boa opção com chuva" : ""}
                  {access ? ` · ${access.note}` : ""}
                </p>
                {reason && <p>{reason}</p>}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
