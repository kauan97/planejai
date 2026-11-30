import type { WikidataFacts, WikimediaImage } from "../schemas";
import { fetchJson, type Fetcher } from "./http";

export const SPARQL_URL = "https://query.wikidata.org/sparql";
export const COMMONS_API_URL = "https://commons.wikimedia.org/w/api.php";
/** Thumbnail width served to pages; full-size originals are heavy and hurt LCP. */
export const IMAGE_WIDTH = 1280;
const SPARQL_BATCH = 150;
const COMMONS_BATCH = 50;

type SparqlBinding = Record<string, { value: string } | undefined>;
export type SparqlResponse = { results: { bindings: SparqlBinding[] } };

export type CommonsResponse = {
  query?: {
    pages: {
      title: string;
      missing?: boolean;
      imageinfo?: {
        thumburl?: string;
        thumbwidth?: number;
        thumbheight?: number;
        url: string;
        width: number;
        height: number;
        descriptionurl: string;
        extmetadata?: Record<string, { value: string } | undefined>;
      }[];
    }[];
    normalized?: { from: string; to: string }[];
  };
};

export type WikidataRaw = { id: string; description: string | null; wikipediaUrl: string | null; imageFile: string | null };

export function buildSparql(ids: string[]): string {
  const values = ids.map((id) => `wd:${id}`).join(" ");
  return `SELECT ?item ?desc ?image ?article WHERE {
  VALUES ?item { ${values} }
  OPTIONAL { ?item schema:description ?desc FILTER(LANG(?desc) = "pt") }
  OPTIONAL { ?item wdt:P18 ?image }
  OPTIONAL { ?article schema:about ?item ; schema:isPartOf <https://pt.wikipedia.org/> }
}`;
}

/** One row per item; when an item has several images, the alphabetically first file wins (deterministic). */
export function parseSparql(response: SparqlResponse): Map<string, WikidataRaw> {
  const byId = new Map<string, WikidataRaw>();
  for (const row of response.results.bindings) {
    const id = row.item?.value.split("/").pop();
    if (!id) continue;
    const current = byId.get(id) ?? { id, description: null, wikipediaUrl: null, imageFile: null };
    const imageFile = row.image ? decodeURIComponent(row.image.value.split("/Special:FilePath/").pop() ?? "") : null;
    byId.set(id, {
      id,
      description: current.description ?? row.desc?.value ?? null,
      wikipediaUrl: current.wikipediaUrl ?? row.article?.value ?? null,
      imageFile:
        imageFile && (!current.imageFile || imageFile.localeCompare(current.imageFile) < 0) ? imageFile : current.imageFile,
    });
  }
  return byId;
}

export const stripHtml = (html: string) =>
  html
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Images without author or license are dropped: we only show photos we can credit. */
export function parseCommons(response: CommonsResponse): Map<string, WikimediaImage> {
  const fromNormalized = new Map((response.query?.normalized ?? []).map((n) => [n.to, n.from]));
  const images = new Map<string, WikimediaImage>();
  for (const page of response.query?.pages ?? []) {
    const info = page.imageinfo?.[0];
    if (page.missing || !info) continue;
    const meta = info.extmetadata ?? {};
    const author = cleanAuthor(stripHtml(meta.Artist?.value ?? ""));
    const license = stripHtml(meta.LicenseShortName?.value ?? "");
    if (!author || !license) continue;
    const title = fromNormalized.get(page.title) ?? page.title;
    const file = title.replace(/^File:/, "");
    images.set(file, {
      file,
      url: stripQuery(info.thumburl ?? info.url),
      width: info.thumbwidth ?? info.width,
      height: info.thumbheight ?? info.height,
      page_url: info.descriptionurl,
      author,
      license,
      license_url: meta.LicenseUrl?.value || null,
    });
  }
  return images;
}

/**
 * Commons boilerplate for files without structured authorship:
 * "No machine-readable author provided. X assumed (based on copyright claims)." → "X".
 */
export const cleanAuthor = (author: string) =>
  author
    .replace(/^No machine-readable author provided\.\s*/i, "")
    .replace(/\s+assumed \(based on copyright claims\)\.?$/i, "")
    .trim();

/** Commons appends utm_* tracking params to thumbnails; the bare URL is canonical and cache-friendly. */
export const stripQuery = (url: string) => url.split("?")[0]!;

const chunks = <T>(items: T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));

export async function fetchWikidata(
  fetcher: Fetcher,
  ids: string[],
): Promise<{ facts: Map<string, WikidataFacts>; fetchedAt: string | null }> {
  const unique = [...new Set(ids)].filter((id) => /^Q\d+$/.test(id)).sort();
  const raw = new Map<string, WikidataRaw>();
  let fetchedAt: string | null = null;

  for (const batch of chunks(unique, SPARQL_BATCH)) {
    const url = `${SPARQL_URL}?${new URLSearchParams({ query: buildSparql(batch), format: "json" })}`;
    const res = await fetchJson<SparqlResponse>(fetcher, url, { headers: { Accept: "application/sparql-results+json" } });
    fetchedAt = maxDate(fetchedAt, res.fetchedAt);
    for (const [id, item] of parseSparql(res.data)) raw.set(id, item);
  }

  const files = [...new Set([...raw.values()].flatMap((item) => (item.imageFile ? [item.imageFile] : [])))].sort();
  const images = new Map<string, WikimediaImage>();
  for (const batch of chunks(files, COMMONS_BATCH)) {
    const params = new URLSearchParams({
      action: "query",
      format: "json",
      formatversion: "2",
      prop: "imageinfo",
      iiprop: "url|size|extmetadata",
      iiurlwidth: String(IMAGE_WIDTH),
      iiextmetadatafilter: "Artist|LicenseShortName|LicenseUrl",
      titles: batch.map((file) => `File:${file}`).join("|"),
    });
    const res = await fetchJson<CommonsResponse>(fetcher, `${COMMONS_API_URL}?${params}`);
    fetchedAt = maxDate(fetchedAt, res.fetchedAt);
    for (const [file, image] of parseCommons(res.data)) images.set(file, image);
  }

  const facts = new Map<string, WikidataFacts>();
  for (const item of raw.values()) {
    facts.set(item.id, {
      id: item.id,
      description: item.description,
      wikipedia_url: item.wikipediaUrl,
      image: item.imageFile ? (images.get(item.imageFile) ?? null) : null,
    });
  }
  return { facts, fetchedAt };
}

const maxDate = (a: string | null, b: string) => (a === null || b > a ? b : a);
