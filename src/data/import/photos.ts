/**
 * Picks the best Wikimedia Commons photo for each place, instead of trusting the single Wikidata
 * image (often a grey, low-res snapshot). Candidates: the Wikidata image plus files geotagged near
 * the place. Each one gets a score (Commons quality marks, name match, resolution, landscape) and
 * the best one above a threshold wins; below it, the place shows no photo at all.
 *
 * Manual picks in `photo-overrides.json` (file name, or null to hide) always win: that is where a
 * human reviews the photos of the main places.
 */
import type { Candidate, Photo } from "../schemas";
import { fetchJson, type Fetcher } from "./http";
import { cleanAuthor, COMMONS_API_URL, IMAGE_WIDTH, stripQuery } from "./wikidata";

type ImageInfo = {
  thumburl?: string;
  thumbwidth?: number;
  thumbheight?: number;
  url: string;
  width: number;
  height: number;
  mime?: string;
  descriptionurl: string;
  extmetadata?: Record<string, { value: string } | undefined>;
};
type CommonsPage = { title: string; missing?: boolean; imageinfo?: ImageInfo[]; categories?: { title: string }[] };
type QueryResponse = { query?: { pages?: CommonsPage[]; geosearch?: { title: string }[] } };

export type PhotoFile = {
  file: string;
  url: string;
  width: number;
  height: number;
  originalWidth: number;
  originalHeight: number;
  page_url: string;
  author: string;
  license: string;
  license_url: string | null;
  description: string;
  quality: Photo["quality"];
};

/** Search radius per kind, in meters: a beach is long, a museum is a building. */
const RADIUS: Partial<Record<Candidate["kind"], number>> = { beach: 900, trail: 1500, attraction: 250 };
export const PHOTO_KINDS = Object.keys(RADIUS) as Candidate["kind"][];
export const MIN_SCORE = 40;

const QUALITY_CATEGORIES: Record<string, NonNullable<Photo["quality"]>> = {
  "Category:Featured pictures on Wikimedia Commons": "featured",
  "Category:Quality images": "quality",
  "Category:Valued images": "valued",
};
const NOT_A_PHOTO_OF_THE_PLACE = /\b(map|mapa|logo|bras[ãa]o|bandeira|flag|diagram|planta|placa|sign|selfie|panfleto|screenshot|captura|cartaz|interior de [ôo]nibus)\b/i;

const stripHtml = (html: string) =>
  html
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();

const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();
const STOP_WORDS = new Set(["praia", "trilha", "da", "do", "de", "das", "dos", "e", "a", "o", "museu", "mirante", "parque", "igreja"]);
/** Distinctive words of a place name ("Praia do Campeche" → ["campeche"]). */
export const nameTokens = (name: string) => normalize(name).split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !STOP_WORDS.has(w));

export function parsePhotoPages(response: QueryResponse): Map<string, PhotoFile> {
  const files = new Map<string, PhotoFile>();
  for (const page of response.query?.pages ?? []) {
    const info = page.imageinfo?.[0];
    if (page.missing || !info) continue;
    if (info.mime && !/^image\/(jpeg|png|webp)$/.test(info.mime)) continue;
    const meta = info.extmetadata ?? {};
    const author = cleanAuthor(stripHtml(meta.Artist?.value ?? ""));
    const license = stripHtml(meta.LicenseShortName?.value ?? "");
    if (!author || !license) continue; // we only show photos we can credit
    const categories = (page.categories ?? []).map((c) => c.title);
    const quality = (["featured", "quality", "valued"] as const).find((q) => categories.some((c) => QUALITY_CATEGORIES[c] === q)) ?? null;
    const file = page.title.replace(/^File:/, "");
    files.set(file, {
      file,
      url: stripQuery(info.thumburl ?? info.url),
      width: info.thumbwidth ?? info.width,
      height: info.thumbheight ?? info.height,
      originalWidth: info.width,
      originalHeight: info.height,
      page_url: info.descriptionurl,
      author,
      license,
      license_url: meta.LicenseUrl?.value || null,
      description: stripHtml(`${meta.ObjectName?.value ?? ""} ${meta.ImageDescription?.value ?? ""}`),
      quality,
    });
  }
  return files;
}

/** Higher is better; null = never show (not a photo of the place, too small). */
export function scorePhoto(place: Pick<Candidate, "name">, photo: PhotoFile, fromWikidata: boolean): number | null {
  const text = normalize(`${photo.file} ${photo.description}`);
  if (NOT_A_PHOTO_OF_THE_PLACE.test(text)) return null;
  if (photo.originalWidth < 1000) return null;
  const tokens = nameTokens(place.name);
  const named = tokens.length > 0 && tokens.every((t) => text.includes(t));
  // A file that is merely near the place and does not name it may show anything (a house, a car).
  if (!named && !fromWikidata && photo.quality === null) return null;
  let score = 0;
  score += photo.quality === "featured" ? 100 : photo.quality === "quality" ? 60 : photo.quality === "valued" ? 40 : 0;
  score += fromWikidata ? 25 : 0;
  score += named ? 30 : 0;
  score += photo.originalWidth >= 3000 ? 15 : photo.originalWidth >= 2000 ? 10 : photo.originalWidth < 1400 ? -15 : 0;
  const ratio = photo.originalWidth / photo.originalHeight;
  score += ratio >= 1.25 && ratio <= 2.1 ? 10 : ratio < 1 ? -15 : ratio > 2.6 ? -15 : 0;
  return score;
}

const chunks = <T>(items: T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));

export async function pickPhotos(
  fetcher: Fetcher,
  places: Candidate[],
  overrides: Record<string, string | null>,
  log: (message: string) => void = () => {},
): Promise<Record<string, Photo>> {
  const nearby = new Map<string, string[]>();
  let fetchedAt = "";
  const eligible = places.filter((p) => RADIUS[p.kind] !== undefined);
  for (const [i, place] of eligible.entries()) {
    if (i % 25 === 0) log(`  fotos perto dos lugares: ${i}/${eligible.length}`);
    const params = new URLSearchParams({
      action: "query",
      format: "json",
      formatversion: "2",
      list: "geosearch",
      gsnamespace: "6",
      gscoord: `${place.geo.lat}|${place.geo.lng}`,
      gsradius: String(RADIUS[place.kind]),
      gslimit: "40",
    });
    const res = await fetchJson<QueryResponse>(fetcher, `${COMMONS_API_URL}?${params}`);
    fetchedAt = res.fetchedAt > fetchedAt ? res.fetchedAt : fetchedAt;
    nearby.set(place.id, (res.data.query?.geosearch ?? []).map((g) => g.title.replace(/^File:/, "")));
  }

  const wanted = new Set<string>();
  for (const place of eligible) {
    for (const f of nearby.get(place.id) ?? []) wanted.add(f);
    if (place.wikidata?.image) wanted.add(place.wikidata.image.file);
    const override = overrides[place.id];
    if (override) wanted.add(override);
  }
  const files = new Map<string, PhotoFile>();
  const all = [...wanted].sort();
  for (const [i, batch] of chunks(all, 50).entries()) {
    log(`  detalhes das fotos: lote ${i + 1}/${Math.ceil(all.length / 50)}`);
    const params = new URLSearchParams({
      action: "query",
      format: "json",
      formatversion: "2",
      prop: "imageinfo|categories",
      iiprop: "url|size|mime|extmetadata",
      iiurlwidth: String(IMAGE_WIDTH),
      iiextmetadatafilter: "Artist|LicenseShortName|LicenseUrl|ObjectName|ImageDescription",
      clcategories: Object.keys(QUALITY_CATEGORIES).join("|"),
      cllimit: "max",
      titles: batch.map((file) => `File:${file}`).join("|"),
    });
    const res = await fetchJson<QueryResponse>(fetcher, `${COMMONS_API_URL}?${params}`);
    fetchedAt = res.fetchedAt > fetchedAt ? res.fetchedAt : fetchedAt;
    for (const [file, photo] of parsePhotoPages(res.data)) files.set(file, photo);
  }

  const result: Record<string, Photo> = {};
  for (const place of [...eligible].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    const toPhoto = (photo: PhotoFile, score: number, reviewed: boolean): Photo => ({
      file: photo.file,
      url: photo.url,
      width: photo.width,
      height: photo.height,
      page_url: photo.page_url,
      author: photo.author,
      license: photo.license,
      license_url: photo.license_url,
      quality: photo.quality,
      score,
      reviewed,
      sources: [{ type: "commons" as const, ref: photo.page_url, fetched_at: fetchedAt }],
    });
    if (place.id in overrides) {
      const file = overrides[place.id];
      const photo = file ? files.get(file) : undefined;
      if (photo) result[place.id] = toPhoto(photo, scorePhoto(place, photo, true) ?? 0, true);
      continue; // null override = reviewed and hidden on purpose
    }
    const candidates = [...new Set([...(place.wikidata?.image ? [place.wikidata.image.file] : []), ...(nearby.get(place.id) ?? [])])];
    let best: { photo: PhotoFile; score: number } | null = null;
    for (const file of candidates) {
      const photo = files.get(file);
      if (!photo) continue;
      const score = scorePhoto(place, photo, file === place.wikidata?.image?.file);
      if (score === null || score < MIN_SCORE) continue;
      if (!best || score > best.score || (score === best.score && photo.file < best.photo.file)) best = { photo, score };
    }
    if (best) result[place.id] = toPhoto(best.photo, best.score, false);
  }
  return result;
}
