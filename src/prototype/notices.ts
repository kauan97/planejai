/**
 * Season and place notices (data plan, step 4, 04/12/2026): what a local would warn about before the trip,
 * each with its source and the date it was checked. Never a price or a rule without a source; what the
 * sources do not settle is said as "confira" (TPA per day or per entry, pets at Beto Carrero).
 *
 * Trip notices go to the Resumo (with the source link); place notices go on the stop itself (Stop.notes).
 * A notice stops showing after `validUntil` (trip start), so a stale price never reaches a new season:
 * re-check the source and move the date forward.
 */
import type { DestinationId } from "../data/destinations";
import { nationalHolidays } from "./dates";
import type { Lang } from "../i18n/lang";

export type Bilingual = Record<Lang, string>;
export type NoticeSource = { url: string; /** ISO date the source was read. */ checked: string; label: string; /** Our own curation (no external page): shown without a link. */ local?: true };

export type TripNoticeContext = {
  destino: string;
  /** Trip days, ISO. */
  dates: string[];
  /** Arrives by car or drives there (TPA is per vehicle). */
  hasCar: boolean;
  pet: boolean;
  /** Place ids in the itinerary. */
  placeIds: Set<string>;
};

type Window = { from: string; to: string }; // "MM-DD", may wrap the year (11-15 → 04-15)

type TripRule = {
  id: string;
  destinations: DestinationId[];
  /** Calendar window (any year) the trip has to touch. */
  window?: Window;
  /** Peak week the trip has to touch (computed per year). */
  peak?: "carnival";
  needsCar?: boolean;
  text: Bilingual;
  source: NoticeSource;
  /** ISO: not shown for trips starting after this date (the value or rule may change). */
  validUntil?: string;
};

type PlaceRule = {
  id: string;
  places: string[];
  /** Only for trips with a pet. */
  pet?: boolean;
  /** Months (1-12) when the extra sentence applies. */
  months?: number[];
  text: Bilingual;
  source: NoticeSource;
  validUntil?: string;
};

const PORTAL_TELA_TPA: NoticeSource = {
  url: "https://www.portaltela.com/brasil/2026/11/15/bombinhas-sc-comeca-a-cobrar-taxa-ambiental-de-turistas-veja-valores/",
  checked: "2026-12-04",
  label: "Portal Tela, 15/11/2026",
};
const NSC_REVEILLON_BC: NoticeSource = {
  url: "https://www.nsctotal.com.br/entretenimento/shakira-no-reveillon-de-balneario-camboriu-tem-todos-os-ingressos-open-bar-e-preco-a-partir-de-r-375",
  checked: "2026-12-04",
  label: "NSC Total",
};
const LOCAL_CURATION: NoticeSource = { url: "", checked: "2026-12-04", label: "Roteiro SC", local: true };

export const TRIP_RULES: TripRule[] = [
  {
    id: "tpa-bombinhas",
    destinations: ["bombinhas"],
    window: { from: "11-15", to: "04-15" },
    needsCar: true,
    text: {
      pt: "Taxa de Preservação Ambiental (TPA): de 15/11 a 15/04, Bombinhas cobra por veículo (R$ 40 por carro na temporada 2026/27; moradores de Bombinhas e Porto Belo são isentos). Pague antes pelo canal oficial da prefeitura e confira se vale por dia ou por entrada.",
      es: "Tasa de Preservación Ambiental (TPA): del 15/11 al 15/04, Bombinhas cobra por vehículo (R$ 40 por auto en la temporada 2026/27; los residentes de Bombinhas y Porto Belo no pagan). Pagala antes por el canal oficial de la municipalidad y confirmá si vale por día o por entrada.",
    },
    source: PORTAL_TELA_TPA,
    validUntil: "2027-04-15",
  },
  {
    id: "reveillon-bc",
    destinations: ["balneario-camboriu"],
    window: { from: "12-30", to: "01-01" },
    text: {
      pt: "Réveillon: a virada na Praia Central de Balneário Camboriú reúne multidão. Hospedagem e restaurantes esgotam cedo e o trânsito para à noite: reserve antes e chegue à praia cedo, a pé.",
      es: "Año Nuevo: la medianoche en la Praia Central de Balneário Camboriú junta una multitud. Alojamiento y restaurantes se agotan temprano y el tránsito se frena a la noche: reservá antes y llegá temprano a la playa, a pie.",
    },
    source: NSC_REVEILLON_BC,
  },
  {
    id: "reveillon-floripa",
    destinations: ["florianopolis"],
    window: { from: "12-30", to: "01-01" },
    text: {
      pt: "Réveillon: Jurerê Internacional e a Lagoa da Conceição lotam e a hospedagem perto esgota cedo. Reserve antes e evite estrada à noite na virada (SC-401 e acessos à Lagoa param).",
      es: "Año Nuevo: Jurerê Internacional y la Lagoa da Conceição se llenan y el alojamiento cercano se agota temprano. Reservá antes y evitá la ruta a la noche de la víspera (la SC-401 y los accesos a la Lagoa se frenan).",
    },
    source: LOCAL_CURATION,
  },
  {
    id: "carnaval-bc",
    destinations: ["balneario-camboriu"],
    peak: "carnival",
    text: {
      pt: "Carnaval em Balneário Camboriú: a cidade fica quase lotada. Reserve a hospedagem com antecedência e conte com trânsito na BR-101 na ida e na volta.",
      es: "Carnaval en Balneário Camboriú: la ciudad se llena. Reservá el alojamiento con anticipación y contá con tránsito en la BR-101 a la ida y a la vuelta.",
    },
    source: LOCAL_CURATION,
  },
  {
    id: "carnaval-floripa",
    destinations: ["florianopolis"],
    peak: "carnival",
    text: {
      pt: "Carnaval em Florianópolis: blocos no Centro e na Lagoa, praias cheias e trânsito pesado na SC-401. Reserve a hospedagem com antecedência.",
      es: "Carnaval en Florianópolis: comparsas en el Centro y en la Lagoa, playas llenas y tránsito pesado en la SC-401. Reservá el alojamiento con anticipación.",
    },
    source: LOCAL_CURATION,
  },
];

export const PLACE_RULES: PlaceRule[] = [
  {
    id: "beto-carrero-pet",
    places: ["beto-carrero-world"],
    pet: true,
    text: {
      pt: "Pet: em geral o parque só aceita animal pequeno em caixa de transporte ou cão-guia, e as fontes divergem. Confirme com o parque antes e combine onde o pet fica nesse dia.",
      es: "Mascota: en general el parque solo acepta animales chicos en caja de transporte o perro guía, y las fuentes no coinciden. Confirmá con el parque antes y resolvé dónde queda la mascota ese día.",
    },
    source: { url: "https://www.betocarrero.com.br/", checked: "2026-12-04", label: "Beto Carrero World" },
  },
  {
    id: "corvo-branco-road",
    places: ["serra-corvo-branco", "parque-altos-corvo-branco"],
    text: {
      pt: "Serra do Corvo Branco (SC-370): curvas fechadas, trecho de terra e obras. Confira as condições da estrada antes de subir e evite com neblina.",
      es: "Serra do Corvo Branco (SC-370): curvas cerradas, tramo de tierra y obras. Revisá el estado de la ruta antes de subir y evitala con niebla.",
    },
    source: LOCAL_CURATION,
  },
  {
    id: "corvo-branco-ice",
    places: ["serra-corvo-branco", "parque-altos-corvo-branco"],
    months: [5, 6, 7, 8, 9],
    text: {
      pt: "No frio, a pista pode ter gelo de manhã: suba depois que o sol esquentar.",
      es: "Con frío, la ruta puede tener hielo a la mañana: subí cuando el sol ya calentó.",
    },
    source: LOCAL_CURATION,
  },
  // Islands by boat (04/12/2026, travel-critic research): only facts with a source; prices are not given.
  {
    id: "ilha-do-campeche",
    places: ["ilha-do-campeche"],
    text: {
      pt: "Ilha do Campeche: cota de 800 visitantes por dia e autorização individual no site da prefeitura (ilhadocampeche.pmf.sc.gov.br). Reserve o barco antes; com mar ruim, as saídas são canceladas. Confira a taxa da temporada.",
      es: "Ilha do Campeche: cupo de 800 visitantes por día y autorización individual en el sitio de la municipalidad (ilhadocampeche.pmf.sc.gov.br). Reservá el barco antes; con mar feo se cancelan las salidas. Revisá la tasa de la temporada.",
    },
    source: { url: "https://www.nsctotal.com.br/?p=7740996", checked: "2026-12-04", label: "NSC Total (temporada 2025/26)" },
    validUntil: "2027-04-30",
  },
  {
    id: "anhatomirim",
    places: ["ilha-de-anhatomirim"],
    text: {
      pt: "Anhatomirim: o ingresso da fortaleza é vendido pela UFSC, à parte do barco (fortalezas.eventos.ufsc.br). A escuna sai de Canasvieiras em dias fixos; fora do verão, só com reserva.",
      es: "Anhatomirim: la entrada a la fortaleza la vende la UFSC, aparte del barco (fortalezas.eventos.ufsc.br). La goleta sale de Canasvieiras en días fijos; fuera del verano, solo con reserva.",
    },
    source: { url: "https://fortalezas.eventos.ufsc.br/ingressos/", checked: "2026-12-04", label: "UFSC" },
  },
  {
    id: "ilha-de-porto-belo",
    places: ["ilha-joao-da-cunha-bitencourt"],
    text: {
      pt: "Ilha de Porto Belo: só de barco, saindo do píer de Porto Belo. Confira horários e preço no píer; com mar agitado, não há saída.",
      es: "Ilha de Porto Belo: solo en barco, desde el muelle de Porto Belo. Revisá horarios y precio en el muelle; con mar movido no hay salidas.",
    },
    source: LOCAL_CURATION,
  },
];

const mmdd = (iso: string) => iso.slice(5, 10);
const inWindow = (iso: string, w: Window) => (w.from <= w.to ? mmdd(iso) >= w.from && mmdd(iso) <= w.to : mmdd(iso) >= w.from || mmdd(iso) <= w.to);

/** Carnival week as dates (Saturday to Ash Wednesday) for the years the trip touches. */
function carnivalDays(dates: string[]): Set<string> {
  const years = new Set(dates.map((d) => Number(d.slice(0, 4))));
  const out = new Set<string>();
  for (const y of years) {
    const carnival = nationalHolidays(y).filter((h) => h.name === "Carnaval").map((h) => h.date).sort();
    const monday = carnival[0];
    if (!monday) continue;
    const base = new Date(`${monday}T12:00:00Z`).getTime();
    for (let d = -2; d <= 2; d++) out.add(new Date(base + d * 86_400_000).toISOString().slice(0, 10));
  }
  return out;
}

export type TripNotice = { id: string; text: string; source: NoticeSource };

/** Trip-level notices for the Resumo, in the trip's language. */
export function tripNotices(ctx: TripNoticeContext, lang: Lang): TripNotice[] {
  const start = ctx.dates[0] ?? "";
  const carnival = TRIP_RULES.some((r) => r.peak === "carnival") ? carnivalDays(ctx.dates) : new Set<string>();
  return TRIP_RULES.filter(
    (r) =>
      (r.destinations as string[]).includes(ctx.destino) &&
      (!r.validUntil || start <= r.validUntil) &&
      (!r.needsCar || ctx.hasCar) &&
      (!r.window || ctx.dates.some((d) => inWindow(d, r.window!))) &&
      (r.peak !== "carnival" || ctx.dates.some((d) => carnival.has(d))),
  ).map((r) => ({ id: r.id, text: r.text[lang], source: r.source }));
}

/** Notes for one stop (joined in order: the road, then the winter sentence). */
export function placeNotes(placeId: string, opts: { month: number; pet: boolean; start: string }, lang: Lang): string[] {
  const rules = PLACE_RULES.filter(
    (r) => r.places.includes(placeId) && (!r.pet || opts.pet) && (!r.months || r.months.includes(opts.month)) && (!r.validUntil || opts.start <= r.validUntil),
  );
  return rules.length ? [rules.map((r) => r.text[lang]).join(" ")] : [];
}
