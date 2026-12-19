import "server-only";
/**
 * Published content pages. Static imports (not fs): pages are prerendered at build and the Worker never
 * reads the file system. content.test.ts checks every file in content/ is listed here and passes the gate.
 */
import { CityHubContent, ContentPage, PlacePage, STATE_ID } from "./schema";
// Place pages (content/lugares), one import per file: the Worker never reads the file system.
import place_balneario_camboriu__complexo_turistico_cristo_luz from "../../content/lugares/balneario-camboriu/complexo-turistico-cristo-luz.json";
import place_balneario_camboriu__parque_unipraias from "../../content/lugares/balneario-camboriu/parque-unipraias.json";
import place_balneario_camboriu__praca_do_molhe_da_barra_sul from "../../content/lugares/balneario-camboriu/praca-do-molhe-da-barra-sul.json";
import place_balneario_camboriu__praia_de_laranjeiras from "../../content/lugares/balneario-camboriu/praia-de-laranjeiras.json";
import place_balneario_camboriu__praia_de_taquarinhas from "../../content/lugares/balneario-camboriu/praia-de-taquarinhas.json";
import place_bombinhas__mirante_do_morro_do_macaco from "../../content/lugares/bombinhas/mirante-do-morro-do-macaco.json";
import place_bombinhas__praia_de_bombas from "../../content/lugares/bombinhas/praia-de-bombas.json";
import place_bombinhas__praia_retiro_dos_padres from "../../content/lugares/bombinhas/praia-retiro-dos-padres.json";
import place_florianopolis__fortaleza_de_sao_jose_da_ponta_grossa from "../../content/lugares/florianopolis/fortaleza-de-sao-jose-da-ponta-grossa.json";
import place_florianopolis__mirante_da_lagoa_da_conceicao from "../../content/lugares/florianopolis/mirante-da-lagoa-da-conceicao.json";
import place_florianopolis__ponte_hercilio_luz from "../../content/lugares/florianopolis/ponte-hercilio-luz.json";
import place_florianopolis__praia_da_joaquina from "../../content/lugares/florianopolis/praia-da-joaquina.json";
import place_florianopolis__praia_da_lagoinha_do_leste from "../../content/lugares/florianopolis/praia-da-lagoinha-do-leste.json";
import place_florianopolis__praia_do_campeche from "../../content/lugares/florianopolis/praia-do-campeche.json";
import place_florianopolis__praia_mole from "../../content/lugares/florianopolis/praia-mole.json";
import place_florianopolis__trilha_de_naufragados from "../../content/lugares/florianopolis/trilha-de-naufragados.json";
import place_urubici__cascata_do_avencal from "../../content/lugares/urubici/cascata-do-avencal.json";
import place_urubici__morro_da_igreja from "../../content/lugares/urubici/morro-da-igreja.json";
import hubFloripa from "../../content/hubs/florianopolis.json";
import hubUrubici from "../../content/hubs/urubici.json";
import hubBombinhas from "../../content/hubs/bombinhas.json";
import hubBc from "../../content/hubs/balneario-camboriu.json";
import { DESTINATIONS } from "@/data/destinations";
import floripaOQueFazer from "../../content/florianopolis/o-que-fazer.json";
import floripaDicas from "../../content/florianopolis/dicas.json";
import floripaOndeFicar from "../../content/florianopolis/onde-ficar.json";
import floripaComCriancas from "../../content/florianopolis/com-criancas.json";
import floripaTrilhas from "../../content/florianopolis/trilhas.json";
import floripaLadoVento from "../../content/florianopolis/lado-da-ilha-vento.json";
import floripaSemCarro from "../../content/florianopolis/sem-carro.json";
import floripaChuva from "../../content/florianopolis/chuva.json";
import floripaQuandoIr from "../../content/florianopolis/quando-ir.json";
import floripa3Dias from "../../content/florianopolis/3-dias.json";
import floripa5Dias from "../../content/florianopolis/5-dias.json";
import scFeriados2027 from "../../content/santa-catarina/feriados-2027.json";
import urubiciInverno from "../../content/urubici/inverno.json";
import bombinhasPraias from "../../content/bombinhas/praias.json";
import bombinhasOQueFazer from "../../content/bombinhas/o-que-fazer.json";
import bombinhasOndeFicar from "../../content/bombinhas/onde-ficar.json";
import bombinhasComCriancas from "../../content/bombinhas/com-criancas.json";
import bombinhasTrilhas from "../../content/bombinhas/trilhas.json";
import urubiciOQueFazer from "../../content/urubici/o-que-fazer.json";
import urubiciCachoeiras from "../../content/urubici/cachoeiras.json";
import urubiciOndeFicar from "../../content/urubici/onde-ficar.json";
import urubiciComCriancas from "../../content/urubici/com-criancas.json";
import bcOQueFazer from "../../content/balneario-camboriu/o-que-fazer.json";
import bcPraias from "../../content/balneario-camboriu/praias.json";
import bcOndeFicar from "../../content/balneario-camboriu/onde-ficar.json";
import bcComCriancas from "../../content/balneario-camboriu/com-criancas.json";
import bcBetoCarrero from "../../content/balneario-camboriu/beto-carrero.json";
import bc3Dias from "../../content/balneario-camboriu/3-dias.json";
import floripaJaneiro from "../../content/florianopolis/janeiro.json";
import floripaCarnaval from "../../content/florianopolis/carnaval.json";
import floripaDeCuritiba from "../../content/florianopolis/saindo-de-curitiba.json";
import floripaDePortoAlegre from "../../content/florianopolis/saindo-de-porto-alegre.json";
import floripaDeSaoPaulo from "../../content/florianopolis/saindo-de-sao-paulo.json";
import bombinhas3Dias from "../../content/bombinhas/3-dias.json";
import urubiciFimDeSemana from "../../content/urubici/fim-de-semana.json";
import bcVeraoComCriancas from "../../content/balneario-camboriu/verao-com-criancas.json";
// Garopaba: launch batch (seo-critic, 09/12/2026: up to 5 for a city with no guide), hub on the 5th.
import garopabaPraias from "../../content/garopaba/praias.json";
import garopabaOndeFicar from "../../content/garopaba/onde-ficar.json";
import garopaba3Dias from "../../content/garopaba/3-dias.json";
import garopabaComCriancas from "../../content/garopaba/com-criancas.json";
import garopabaTrilhas from "../../content/garopaba/trilhas.json";
import hubGaropaba from "../../content/hubs/garopaba.json";
// Blumenau: launch batch (seo-critic, 09/12/2026: up to 5 for a city with no guide), one a day 21–25/12, hub on the 5th.
import blumenauOQueFazer from "../../content/blumenau/o-que-fazer.json";
import blumenauOndeFicar from "../../content/blumenau/onde-ficar.json";
import blumenauPomerode from "../../content/blumenau/pomerode.json";
import blumenauCervejarias from "../../content/blumenau/cervejarias.json";
import blumenauComCriancas from "../../content/blumenau/com-criancas.json";
import hubBlumenau from "../../content/hubs/blumenau.json";
// Carnaval 2027 outside Floripa (pauta in docs/marketing/pauta-guias-jan-fev-2027.md, 15/12/2026): one per ISO week (same topic never shares a week): Bombinhas 31/12, BC 05/01, Garopaba 11/01.
import bombinhasCarnaval from "../../content/bombinhas/carnaval.json";
import bcCarnaval from "../../content/balneario-camboriu/carnaval.json";
import garopabaCarnaval from "../../content/garopaba/carnaval.json";
// Jan 2027 pauta: Curitiba road trips, one per week: BC 04/01, Bombinhas 12/01.
import bcDeCuritiba from "../../content/balneario-camboriu/saindo-de-curitiba.json";
import bombinhasDeCuritiba from "../../content/bombinhas/saindo-de-curitiba.json";
// Jan–Feb 2027 pauta, guides 6–9 (moved up on 18/12/2026 with the 5-a-week cadence): 06, 07 and 08/01, then 23/02.
import floripaFevereiro from "../../content/florianopolis/fevereiro.json";
import urubiciDeFloripa from "../../content/urubici/saindo-de-florianopolis.json";
import garopabaOQueFazer from "../../content/garopaba/o-que-fazer.json";
import floripaMarco from "../../content/florianopolis/marco.json";

/**
 * Every guide in content/, published or queued. The quality gate (content.test.ts) runs on all of them.
 * A guide goes live on its `publicadoEm` date, at the first deploy on or after it: a new domain should get
 * 2–3 guides a week, never a batch (seo-critic, 03/12/2026; guarded in seo.test.ts).
 */
export const ALL_CONTENT_PAGES: ContentPage[] = [floripaOQueFazer, floripaOndeFicar, floripaComCriancas, floripaTrilhas, floripaLadoVento, floripaSemCarro, floripaChuva, floripaQuandoIr, floripa3Dias, floripa5Dias, floripaDicas, urubiciOQueFazer, urubiciCachoeiras, urubiciOndeFicar, urubiciComCriancas, urubiciInverno, bombinhasPraias, bombinhasOQueFazer, bombinhasOndeFicar, bombinhasComCriancas, bombinhasTrilhas, bcOQueFazer, bcPraias, bcOndeFicar, bcComCriancas, bcBetoCarrero, bc3Dias, scFeriados2027, floripaJaneiro, floripaCarnaval, floripaDeCuritiba, floripaDePortoAlegre, floripaDeSaoPaulo, bombinhas3Dias, urubiciFimDeSemana, bcVeraoComCriancas, garopabaPraias, garopabaOndeFicar, garopaba3Dias, garopabaComCriancas, garopabaTrilhas, blumenauOQueFazer, blumenauOndeFicar, blumenauPomerode, blumenauCervejarias, blumenauComCriancas, bombinhasCarnaval, bcCarnaval, garopabaCarnaval, bcDeCuritiba, bombinhasDeCuritiba, floripaFevereiro, urubiciDeFloripa, garopabaOQueFazer, floripaMarco].map((p) => ContentPage.parse(p));

/** Build date (UTC, YYYY-MM-DD): the static build decides which queued guides are live. */
const BUILD_DAY = new Date().toISOString().slice(0, 10);

/** Published guides: the ones whose `publicadoEm` has come. Everything public (routes, sitemap, links) uses these. */
export const CONTENT_PAGES: ContentPage[] = ALL_CONTENT_PAGES.filter((p) => p.publicadoEm <= BUILD_DAY);

/** Name of a page's area: a destination, or the whole state for state-wide pages. */
export const areaName = (destino: ContentPage["destino"], short = false) => (destino === STATE_ID ? (short ? "SC" : "Santa Catarina") : short ? DESTINATIONS[destino].shortName : DESTINATIONS[destino].name);
export const isStatePage = (p: Pick<ContentPage, "destino">) => p.destino === STATE_ID;

export const contentPath = (p: Pick<ContentPage, "destino" | "pagina">) => `/destinos/${p.destino}/${p.pagina}`;

export const findContent = (destino: string, pagina: string) => CONTENT_PAGES.find((p) => p.destino === destino && p.pagina === pagina);

/** A city hub (/destinos/<cidade>) is published only with at least this many guides (no thin hub). */
export const HUB_MIN_PAGES = 5;

/** Cities with a published hub, and the guides of each. */
export function hubCities(): { destino: ContentPage["destino"]; pages: ContentPage[] }[] {
  const byCity = new Map<ContentPage["destino"], ContentPage[]>();
  for (const p of CONTENT_PAGES) if (!isStatePage(p)) byCity.set(p.destino, [...(byCity.get(p.destino) ?? []), p]);
  return [...byCity.entries()].filter(([, pages]) => pages.length >= HUB_MIN_PAGES).map(([destino, pages]) => ({ destino, pages }));
}

export const hubPath = (destino: string) => `/destinos/${destino}`;
export const hasHub = (destino: string) => hubCities().some((h) => h.destino === destino);

/** Every city with at least one guide (the /destinos index lists them all; a hub needs HUB_MIN_PAGES). */
export function guideCities(): { destino: ContentPage["destino"]; pages: ContentPage[]; hub: boolean }[] {
  const byCity = new Map<ContentPage["destino"], ContentPage[]>();
  for (const p of CONTENT_PAGES) byCity.set(p.destino, [...(byCity.get(p.destino) ?? []), p]);
  return [...byCity.entries()]
    .map(([destino, pages]) => ({ destino, pages, hub: destino !== STATE_ID && pages.length >= HUB_MIN_PAGES }))
    .sort((a, b) => Number(b.destino === STATE_ID) - Number(a.destino === STATE_ID));
}

export const GUIDES_PATH = "/destinos";

/**
 * Guide links the itinerary shows, per destination (built on the server, passed as props: the client never
 * bundles the guides' text). `city`: the hub, or the only guide of a city without one. `byKind`: the guide
 * about one kind of place, linked from that place's "⋯" menu.
 */
/** Guides that answer a trait of the trip (06/12/2026): picked by rule in the itinerary summary (tripGuides). */
export const TRIP_TOPICS = { kids: "com-criancas", rain: "chuva", january: "janeiro", carnival: "carnaval", winter: "inverno" } as const;
export type TripTopic = keyof typeof TRIP_TOPICS;
export type GuideLinks = Record<
  string,
  { city: { href: string; label: string }; byKind: Partial<Record<string, { href: string; label: string }>>; byTopic: Partial<Record<TripTopic, { href: string; label: string }>> }
>;

const KIND_GUIDES: Record<string, { pagina: string; label: (city: string) => string }> = { trail: { pagina: "trilhas", label: (city) => `Guia de trilhas de ${city}` } };

export function guideLinks(): GuideLinks {
  const out: GuideLinks = {};
  for (const c of guideCities()) {
    if (c.destino === STATE_ID) continue; // the itinerary links its own city's guides
    const first = c.pages[0]!;
    const city = c.hub ? { href: hubPath(c.destino), label: `Guia de ${areaName(c.destino, true)}` } : { href: contentPath(first), label: first.h1 };
    const byKind: GuideLinks[string]["byKind"] = {};
    for (const [kind, g] of Object.entries(KIND_GUIDES)) {
      const p = c.pages.find((x) => x.pagina === g.pagina);
      if (p) byKind[kind] = { href: contentPath(p), label: g.label(areaName(c.destino, true)) };
    }
    const byTopic: GuideLinks[string]["byTopic"] = {};
    for (const [topic, pagina] of Object.entries(TRIP_TOPICS) as [TripTopic, string][]) {
      const p = c.pages.find((x) => x.pagina === pagina);
      if (p) byTopic[topic] = { href: contentPath(p), label: p.h1 };
    }
    out[c.destino] = { city, byKind, byTopic };
  }
  return out;
}

/**
 * Footer line of every page (pt): one link per area, to its hub, or to its section of /destinos when it
 * has none. Hubs only, never single guides: few sitewide links, so each keeps its weight (SEO, 02/12/2026).
 */
export function footerAreas(short = true): { href: string; label: string }[] {
  return guideCities()
    .filter((c) => c.destino !== STATE_ID)
    .map((c) => ({ href: c.hub ? hubPath(c.destino) : `${GUIDES_PATH}#guias-${c.destino}`, label: areaName(c.destino, short) }));
}

/** "4-dias" → 4; any other slug → null. */
const daysOf = (pagina: string) => (/^(\d+)-dias$/.exec(pagina) ? Number(pagina.split("-")[0]) : null);

/**
 * "Mais guias" at the end of a guide (a card slider since 06/12/2026, seo-critic: 6 + 2): up to 6 guides of
 * the same area (a "N dias" page lists the other durations first), then up to 2 on the same topic in other
 * cities (e.g. Bombinhas → Urubici "com crianças"). Never the whole catalog: a long list dilutes each link.
 */
export const RELATED_SAME = 6;
export function relatedPages(page: ContentPage): { same: ContentPage[]; other: ContentPage[] } {
  const isDays = daysOf(page.pagina) !== null;
  const same = CONTENT_PAGES.filter((p) => p !== page && p.destino === page.destino)
    .map((p, i) => ({ p, rank: (isDays && daysOf(p.pagina) !== null ? 0 : 1) * 100 + i }))
    .sort((a, b) => a.rank - b.rank)
    .slice(0, RELATED_SAME)
    .map((x) => x.p);
  const other = CONTENT_PAGES.filter((p) => p.destino !== page.destino && !isStatePage(p) && (p.pagina === page.pagina || (isDays && daysOf(p.pagina) !== null))).slice(0, 2);
  return { same, other };
}

/** Own text of each city hub (content/hubs/<cidade>.json): title, description, intro and where to start. */
/** Every hub text, written ahead of time; a city's hub only goes live with its HUB_MIN_PAGES-th guide. */
export const ALL_CITY_HUBS: CityHubContent[] = [hubFloripa, hubUrubici, hubBombinhas, hubBc, hubGaropaba, hubBlumenau].map((h) => CityHubContent.parse(h));
/** Hub texts of the cities whose hub is live (the queue decides, like the guides). */
export const CITY_HUBS: CityHubContent[] = ALL_CITY_HUBS.filter((h) => hubCities().some((c) => c.destino === h.destino));
export const hubContentOf = (destino: string) => CITY_HUBS.find((h) => h.destino === destino) ?? null;

/**
 * Place pages (/destinos/<cidade>/<id>), design approved on 02/12/2026: text in content/lugares/<cidade>/<id>.json.
 * Same URL space as the guides: content.test.ts bars a place id equal to a guide slug of its city.
 */
export const PLACE_PAGES: PlacePage[] = [place_balneario_camboriu__complexo_turistico_cristo_luz, place_balneario_camboriu__parque_unipraias, place_balneario_camboriu__praca_do_molhe_da_barra_sul, place_balneario_camboriu__praia_de_laranjeiras, place_balneario_camboriu__praia_de_taquarinhas, place_bombinhas__mirante_do_morro_do_macaco, place_bombinhas__praia_de_bombas, place_bombinhas__praia_retiro_dos_padres, place_florianopolis__fortaleza_de_sao_jose_da_ponta_grossa, place_florianopolis__mirante_da_lagoa_da_conceicao, place_florianopolis__ponte_hercilio_luz, place_florianopolis__praia_da_joaquina, place_florianopolis__praia_da_lagoinha_do_leste, place_florianopolis__praia_do_campeche, place_florianopolis__praia_mole, place_florianopolis__trilha_de_naufragados, place_urubici__cascata_do_avencal, place_urubici__morro_da_igreja].map((p) => PlacePage.parse(p));
export const findPlacePage = (destino: string, id: string) => PLACE_PAGES.find((p) => p.destino === destino && p.id === id);
export const placePagePath = (p: Pick<PlacePage, "destino" | "id">) => `/destinos/${p.destino}/${p.id}`;
export const hasPlacePage = (destino: string, id: string) => Boolean(findPlacePage(destino, id));
/** Guides that show this place in a "lugares" block (the place page links back to them). */
export const guidesCiting = (destino: string, id: string) =>
  CONTENT_PAGES.filter((p) => p.blocos.some((b) => b.tipo === "lugares" && (b.destino ?? p.destino) === destino && b.ids.includes(id)));

/**
 * /destinos showcase (06/12/2026, ux-critic + seo-critic, approved by the tech lead): what kind of guide a
 * page is (a badge with words people search, never a code), and the order of a city's guides by intent.
 */
export type GuideKindIcon = "compass" | "calendar" | "house" | "users" | "waves" | "mountain" | "ticket" | "cloudRain" | "bus" | "wind" | "sun" | "thermometer" | "route" | "lightbulb" | "bookOpen" | "wine" | "landmark";
export type GuideKind = { label: string; icon: GuideKindIcon; order: number };

const FROM_CITY: Record<string, string> = { curitiba: "Curitiba", "porto-alegre": "Porto Alegre", "sao-paulo": "São Paulo", florianopolis: "Florianópolis", "balneario-camboriu": "Balneário Camboriú" };
const SEASONS: Record<string, string> = { janeiro: "Janeiro", fevereiro: "Fevereiro", marco: "Março", carnaval: "Carnaval", inverno: "Inverno", "quando-ir": "Quando ir", "verao-com-criancas": "Verão com crianças" };

export function guideKind(p: Pick<ContentPage, "pagina">): GuideKind {
  const s = p.pagina;
  const days = /^(\d+)-dias$/.exec(s);
  if (s === "o-que-fazer") return { label: "O que fazer", icon: "compass", order: 0 };
  if (days) return { label: `Roteiro de ${days[1]} dias`, icon: "calendar", order: 1 };
  if (s === "fim-de-semana") return { label: "Fim de semana", icon: "calendar", order: 1 };
  if (s === "onde-ficar") return { label: "Onde ficar", icon: "house", order: 2 };
  if (s === "com-criancas") return { label: "Com crianças", icon: "users", order: 3 };
  if (s === "praias") return { label: "Praias", icon: "waves", order: 4 };
  if (s === "trilhas" || s === "cachoeiras") return { label: s === "trilhas" ? "Trilhas" : "Cachoeiras", icon: "mountain", order: 4 };
  if (s === "beto-carrero") return { label: "Parque temático", icon: "ticket", order: 4 };
  if (s === "cervejarias") return { label: "Cervejarias e cafés", icon: "wine", order: 4 };
  if (s === "pomerode") return { label: "Cidade vizinha", icon: "landmark", order: 4 };
  if (s in SEASONS) return { label: SEASONS[s]!, icon: s === "inverno" ? "thermometer" : s === "quando-ir" || s === "carnaval" ? "calendar" : "sun", order: 5 };
  if (s.startsWith("feriados")) return { label: "Feriados", icon: "calendar", order: 5 };
  if (s === "chuva") return { label: "Dia de chuva", icon: "cloudRain", order: 6 };
  if (s === "sem-carro") return { label: "Sem carro", icon: "bus", order: 6 };
  if (s === "lado-da-ilha-vento") return { label: "Vento e praia", icon: "wind", order: 6 };
  if (s.startsWith("saindo-de-")) return { label: `Saindo de ${FROM_CITY[s.slice(10)] ?? s.slice(10)}`, icon: "route", order: 7 };
  if (s === "dicas") return { label: "Dicas", icon: "lightbulb", order: 8 };
  return { label: "Guia", icon: "bookOpen", order: 9 };
}

/** A city's guides in the order people look for them (what to do, N days, where to stay, kids, then the rest). */
export const byIntent = (pages: ContentPage[]) => [...pages].sort((a, b) => guideKind(a).order - guideKind(b).order || a.h1.localeCompare(b.h1, "pt"));

/**
 * The city's photo on /destinos (a low band over the city's guides): an iconic place with a reviewed photo,
 * never reused as a guide's `capa` in the same city (content.test.ts).
 */
export const CITY_COVERS: Partial<Record<ContentPage["destino"], string>> = {
  florianopolis: "ponte-hercilio-luz",
  "balneario-camboriu": "praia-central-centro",
  bombinhas: "mirante-do-morro-do-macaco",
  urubici: "morro-da-igreja",
};

/**
 * Guides on the home (06/12/2026, ux-critic + seo-critic, list approved by the tech lead): fixed by search
 * intent (never "newest", which would change the home's links by itself), one or more per city. Revisit
 * with the Search Console impressions per guide.
 */
export const HOME_GUIDES: [ContentPage["destino"], string][] = [
  ["florianopolis", "3-dias"],
  ["florianopolis", "onde-ficar"],
  ["florianopolis", "com-criancas"],
  ["balneario-camboriu", "beto-carrero"],
  ["bombinhas", "praias"],
  ["urubici", "cachoeiras"],
  ["florianopolis", "trilhas"],
  ["santa-catarina", "feriados-2027"],
];
export const homeGuides = () => HOME_GUIDES.map(([d, p]) => findContent(d, p)).filter((p): p is ContentPage => Boolean(p));

/** Order of the cities on /destinos: the most searched first, the state-wide guides last. */
export const SHOWCASE_ORDER: ContentPage["destino"][] = ["florianopolis", "balneario-camboriu", "bombinhas", "urubici"];
