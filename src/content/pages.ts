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

/**
 * Every guide in content/, published or queued. The quality gate (content.test.ts) runs on all of them.
 * A guide goes live on its `publicadoEm` date, at the first deploy on or after it: a new domain should get
 * 2–3 guides a week, never a batch (seo-critic, 03/12/2026; guarded in seo.test.ts).
 */
export const ALL_CONTENT_PAGES: ContentPage[] = [floripaOQueFazer, floripaOndeFicar, floripaComCriancas, floripaTrilhas, floripaLadoVento, floripaSemCarro, floripaChuva, floripaQuandoIr, floripa3Dias, floripa5Dias, floripaDicas, urubiciOQueFazer, urubiciCachoeiras, urubiciOndeFicar, urubiciComCriancas, urubiciInverno, bombinhasPraias, bombinhasOQueFazer, bombinhasOndeFicar, bombinhasComCriancas, bombinhasTrilhas, bcOQueFazer, bcPraias, bcOndeFicar, bcComCriancas, bcBetoCarrero, bc3Dias, scFeriados2027, floripaJaneiro, floripaCarnaval, floripaDeCuritiba, floripaDePortoAlegre, floripaDeSaoPaulo, bombinhas3Dias, urubiciFimDeSemana, bcVeraoComCriancas].map((p) => ContentPage.parse(p));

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
export type GuideLinks = Record<string, { city: { href: string; label: string }; byKind: Partial<Record<string, { href: string; label: string }>> }>;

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
    out[c.destino] = { city, byKind };
  }
  return out;
}

/**
 * Footer line of every page (pt): one link per area, to its hub, or to its section of /destinos when it
 * has none. Hubs only, never single guides: few sitewide links, so each keeps its weight (SEO, 02/12/2026).
 */
export function footerAreas(): { href: string; label: string }[] {
  return guideCities()
    .filter((c) => c.destino !== STATE_ID)
    .map((c) => ({ href: c.hub ? hubPath(c.destino) : `${GUIDES_PATH}#guias-${c.destino}`, label: areaName(c.destino, true) }));
}

/** "4-dias" → 4; any other slug → null. */
const daysOf = (pagina: string) => (/^(\d+)-dias$/.exec(pagina) ? Number(pagina.split("-")[0]) : null);

/**
 * "Veja também" at the end of a guide: up to 5 guides of the same area (a "N dias" page lists the other
 * durations first), then up to 2 on the same topic in other cities (e.g. Bombinhas → Urubici "com
 * crianças"). Never the whole catalog: a long list dilutes each link and reads as a sitemap.
 */
export function relatedPages(page: ContentPage): { same: ContentPage[]; other: ContentPage[] } {
  const isDays = daysOf(page.pagina) !== null;
  const same = CONTENT_PAGES.filter((p) => p !== page && p.destino === page.destino)
    .map((p, i) => ({ p, rank: (isDays && daysOf(p.pagina) !== null ? 0 : 1) * 100 + i }))
    .sort((a, b) => a.rank - b.rank)
    .slice(0, 5)
    .map((x) => x.p);
  const other = CONTENT_PAGES.filter((p) => p.destino !== page.destino && !isStatePage(p) && (p.pagina === page.pagina || (isDays && daysOf(p.pagina) !== null))).slice(0, 2);
  return { same, other };
}

/** Own text of each city hub (content/hubs/<cidade>.json): title, description, intro and where to start. */
export const CITY_HUBS: CityHubContent[] = [hubFloripa, hubUrubici, hubBombinhas, hubBc].map((h) => CityHubContent.parse(h));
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
