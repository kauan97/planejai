/**
 * Season and place notices (data plan, step 4, 04/12/2026): what a local would warn about before the trip,
 * each with its source and the date it was checked. Never a price or a rule without a source; what the
 * sources do not settle is said as "confira" (TPA per day or per entry, pets at Beto Carrero).
 *
 * Trip notices go to the Resumo (with the source link); place notices go on the stop itself (Stop.notes).
 * A notice stops showing after `validUntil` (trip start), so a stale price never reaches a new season:
 * re-check the source and move the date forward.
 */
import { localToday } from "./today";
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
  /** Only for trips with a pet. */
  pet?: true;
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
  /** With `pet`: the source says no animals at all (not "ask first"). */
  banned?: true;
  /** Silent when one of these places is already in the trip ("want to see it too?" about a stop of the same trip). */
  unlessInTrip?: string[];
  /** Months (1-12) when the extra sentence applies. */
  months?: number[];
  /**
   * Season of a place that only runs part of the year (a summer fair), as "MM-DD" inclusive, crossing the new
   * year when `from` > `to`. Outside it the engine does not pick the place on its own and the sentence shows;
   * chosen or asked for by the person, it stays, with the sentence.
   */
  season?: { from: string; to: string };
  text: Bilingual;
  source: NoticeSource;
  validUntil?: string;
};

const BOMBINHAS_FEIRA: NoticeSource = {
  url: "https://bombinhas.sc.gov.br/uploads/sites/369/2024/10/01-ANEXO-VIII-REGULAMENTO-DA-FEIRA-CULTURAL-DE-BOMBAS.pdf",
  checked: "2026-12-06",
  label: "Regulamento da Feira Cultural de Bombas (Prefeitura de Bombinhas)",
};

const NSC_BALEIAS: NoticeSource = { url: "https://www.nsctotal.com.br/?p=7180209", checked: "2026-12-06", label: "NSC Total, quando e onde ver as baleias-francas" };
const UAI_GEADA: NoticeSource = { url: "https://www.uai.com.br/?p=129916", checked: "2026-12-06", label: "UAI, inverno na serra catarinense" };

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

const NSC_MORRO_IGREJA: NoticeSource = { url: "https://www.nsctotal.com.br/?p=6598617", checked: "2026-12-27", label: "NSC Total, visita ao Morro da Igreja com agendamento" };
const NSC_SPITZKOPF: NoticeSource = { url: "https://www.nsctotal.com.br/?p=6806198", checked: "2026-12-05", label: "NSC Total, 30/03/2023" };
const WIKI_MUSEU_AGUA: NoticeSource = { url: "https://pt.wikipedia.org/wiki/Museu_da_%C3%81gua_(Blumenau)", checked: "2026-12-09", label: "Wikipédia, Museu da Água (Blumenau)" };

export const TRIP_RULES: TripRule[] = [
  {
    // Decree 29.014 of 27/02/2026: the city closed the sand to dogs, except two stretches with fixed hours.
    id: "cachorro-na-areia",
    destinations: ["florianopolis"],
    pet: true,
    text: {
      pt: "Em Florianópolis, cachorro só pode na areia em dois trechos: 200 m no Campeche (altura da Rua Radialista Dakir Polidoro) e nos Ingleses (perto do Morro das Feiticeiras), até as 9h e depois das 17h. Nas outras praias, passeie pelo calçadão ou combine quem fica com ele.",
      es: "En Florianópolis, los perros solo pueden estar en la arena en dos tramos: 200 m en Campeche (a la altura de la Rua Radialista Dakir Polidoro) y en Ingleses (cerca del Morro das Feiticeiras), hasta las 9 y después de las 17. En las otras playas, paseá por la vereda o combinen quién se queda con él.",
    },
    source: { url: "https://www.legisweb.com.br/legislacao/?id=491558", checked: "2026-12-27", label: "Decreto municipal 29.014/2026" },
  },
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
  {
    id: "baleias-garopaba",
    destinations: ["garopaba"],
    window: { from: "07-01", to: "11-30" },
    text: {
      pt: "Temporada da baleia-franca (julho a novembro, com mais chance em agosto e setembro): a observação é da terra, nos mirantes e em praias como o Rosa. Leve binóculo. Ver baleia é uma possibilidade, não uma garantia.",
      es: "Temporada de la ballena franca (julio a noviembre, con más chances en agosto y septiembre): se observa desde la costa, en los miradores y en playas como la de Rosa. Llevá binoculares. Ver ballenas es una posibilidad, no una garantía.",
    },
    source: NSC_BALEIAS,
  },
  {
    id: "oktoberfest-blumenau",
    destinations: ["blumenau"],
    window: { from: "10-01", to: "10-31" },
    text: {
      pt: "Outubro é mês de Oktoberfest no Parque Vila Germânica: a hospedagem fica mais cara e esgota cedo, o ingresso é pago na maioria dos dias e há trânsito perto da Vila. Confira as datas da edição no site oficial antes de reservar.",
      es: "Octubre es mes de Oktoberfest en el Parque Vila Germânica: el alojamiento sube y se agota temprano, la entrada se paga casi todos los días y hay tránsito cerca de la Vila. Confirmá las fechas de la edición en el sitio oficial antes de reservar.",
    },
    source: LOCAL_CURATION,
  },
];

export const PLACE_RULES: PlaceRule[] = [
  {
    // No official pet policy published by the zoo or the museums (travel-critic, 11/12/2026): ask, never assert.
    id: "blumenau-pet-perguntar",
    places: ["bioparque-zoo-pomerode", "museu-da-cerveja", "museu-hering", "1-predio-do-museu-hering", "museu-do-automovel-pomerode", "museu-do-brinquedo-pomerode"],
    pet: true,
    text: {
      pt: "Pet: o local não publica regra para animais. Zoológicos e museus costumam não aceitar: pergunte antes e combine onde o pet fica.",
      es: "Mascota: el lugar no publica reglas para animales. Zoológicos y museos suelen no aceptarlos: preguntá antes y resolvé dónde queda la mascota.",
    },
    source: { url: "https://www.zoopomerode.com.br/", checked: "2026-12-11", label: "Bioparque Zoo Pomerode (sem política de pets publicada)" },
  },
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
    // Press sources only, no 2026 park document: always "confirm with the park".
    id: "morro-da-igreja-booking",
    places: ["morro-da-igreja", "morro-da-igreja-1010835049"],
    text: {
      pt: "A subida ao Morro da Igreja (vista da Pedra Furada) é gratuita, mas precisa de agendamento por veículo com o Parque Nacional de São Joaquim, em geral aberto cerca de uma semana antes e com vagas limitadas por dia. Confirme as regras com o parque antes de subir.",
      es: "La subida al Morro da Igreja (vista de la Pedra Furada) es gratuita, pero requiere reserva por vehículo con el Parque Nacional de São Joaquim, que en general abre cerca de una semana antes y con cupos limitados por día. Confirmá las reglas con el parque antes de subir.",
    },
    source: NSC_MORRO_IGREJA,
  },
  {
    // The same day of the "Serra leste": people expect the Morro da Igreja and must know why it is not a stop.
    id: "corvo-branco-morro-da-igreja",
    places: ["serra-corvo-branco"],
    unlessInTrip: ["morro-da-igreja", "morro-da-igreja-1010835049"],
    text: {
      pt: "Quer ver também o Morro da Igreja, com a Pedra Furada? Ele fica nesta região e precisa de agendamento por veículo com o Parque Nacional de São Joaquim: confirme com o parque uma semana antes.",
      es: "¿Querés ver también el Morro da Igreja, con la Pedra Furada? Queda en esta zona y requiere reserva por vehículo con el Parque Nacional de São Joaquim: confirmá con el parque una semana antes.",
    },
    source: NSC_MORRO_IGREJA,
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
  // Garopaba (tech lead, 05/12/2026): beach restaurants and bars that work in summer and close or cut hours outside it.
  {
    id: "bombinhas-feiras-verao",
    places: ["feira-de-verao", "feira-cultural-de-bombinhas"],
    // Regulation 2024/25: every day 19h–midnight, 15/12 to 31/03 (other years "until Easter"): confirm each season.
    season: { from: "12-15", to: "03-31" },
    text: {
      pt: "Feira de temporada (à noite, de meados de dezembro ao fim do verão): fora dessa época ela pode não estar montada. Confirme no calendário da prefeitura.",
      es: "Feria de temporada (de noche, de mediados de diciembre al fin del verano): fuera de esa época puede no estar armada. Confirmalo en el calendario de la municipalidad.",
    },
    source: BOMBINHAS_FEIRA,
    validUntil: "2027-12-15",
  },
  {
    // Whales are the reason for this viewpoint: outside the season the engine does not pick it (travel-critic, 06/12/2026).
    id: "mirante-baleias-temporada",
    places: ["mirante-das-baleias-francas"],
    season: { from: "07-01", to: "11-30" },
    text: {
      pt: "As baleias-francas aparecem de julho a novembro; fora disso, o mirante vale só pela vista.",
      es: "Las ballenas francas aparecen de julio a noviembre; fuera de esa época, el mirador vale solo por la vista.",
    },
    source: NSC_BALEIAS,
  },
  {
    // Frost on mountain dirt roads and wet trails (June to August).
    id: "urubici-geada-cachoeiras",
    places: ["cachoeira-da-neve", "cascata-mundo-novo", "cachoeira-do-xaxim"],
    months: [6, 7, 8],
    text: {
      pt: "Inverno com geada: a estrada de terra e a trilha ficam escorregadias de manhã cedo. Vá depois das 9h, com calçado firme.",
      es: "Invierno con heladas: el camino de tierra y el sendero quedan resbaladizos temprano. Andá después de las 9 h, con calzado firme.",
    },
    source: UAI_GEADA,
  },
  {
    id: "sepultura-mar-frio",
    places: ["piscina-natural-da-sepultura"],
    months: [5, 6, 7, 8, 9, 10],
    text: {
      pt: "Mar frio nesta época: vale pela caminhada curta pelas pedras (calçado que não escorregue), não pelo banho.",
      es: "Mar frío en esta época: vale por la caminata corta por las piedras (calzado que no resbale), no por el baño.",
    },
    source: LOCAL_CURATION,
  },
  {
    // A directory lists it as closed and no official 2025–26 source confirms either way (travel-critic, 09/12/2026).
    id: "museu-da-agua-confirmar",
    places: ["museu-da-agua"],
    text: {
      pt: "Não achamos confirmação recente de que o Museu da Água está aberto: confirme com o SAMAE antes de ir.",
      es: "No encontramos confirmación reciente de que el Museu da Água esté abierto: confirmá con el SAMAE antes de ir.",
    },
    source: WIKI_MUSEU_AGUA,
    validUntil: "2027-03-31",
  },
  {
    id: "spitzkopf-horario",
    places: ["spitzkopf"],
    text: {
      pt: "Dias e horários do parque mudam: em 2023 a subida ao cume era só aos sábados e domingos, de manhã (até 12h30), com ingresso e documento com foto. É trilha de montanha: confirme no site do parque antes de ir.",
      es: "Los días y horarios del parque cambian: en 2023 la subida a la cumbre era solo sábados y domingos, de mañana (hasta las 12:30), con entrada y documento con foto. Es un sendero de montaña: confirmá en el sitio del parque antes de ir.",
    },
    source: NSC_SPITZKOPF,
    // Source from 2023 with no 2026 confirmation (travel-critic, 09/12/2026): recheck sooner.
    validUntil: "2027-03-31",
  },
  {
    id: "garopaba-baixa-temporada",
    places: [
      "restaurante-do-maneca", "restaurante-gamboa-mar", "cantinho-da-dezinha", "bigodes-bar-e-restaurante",
      "restaurante-siriu-norte-bar", "bali-hai-garopaba", "beleza-pura", "mar-del-rosa",
    ],
    months: [4, 5, 6, 7, 8, 9, 10, 11],
    text: {
      pt: "Fora do verão, este lugar costuma fechar ou abrir só em alguns dias. Ligue ou veja as redes antes de ir.",
      es: "Fuera del verano, este lugar suele cerrar o abrir solo algunos días. Llamá o mirá sus redes antes de ir.",
    },
    source: LOCAL_CURATION,
  },
  {
    id: "ilha-do-campeche-pet",
    places: ["ilha-do-campeche"],
    pet: true,
    banned: true,
    text: {
      pt: "Pet: animais não podem desembarcar na ilha, só cão-guia. Combine onde o pet fica nesse dia.",
      es: "Mascota: los animales no pueden desembarcar en la isla, solo perros guía. Resolvé dónde queda la mascota ese día.",
    },
    source: { url: "https://www.nsctotal.com.br/?p=7740996", checked: "2026-12-13", label: "NSC Total (regras de visitação)" },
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
    id: "fg-big-wheel",
    places: ["fg-big-wheel"],
    text: {
      pt: "Roda-gigante: o horário muda conforme o dia e a temporada, e em algumas quartas-feiras ela fecha. Confira no site oficial (fgbigwheel.com.br) antes de ir.",
      es: "Rueda gigante: el horario cambia según el día y la temporada, y algunos miércoles cierra. Revisá el sitio oficial (fgbigwheel.com.br) antes de ir.",
    },
    source: { url: "https://www.grupodicas.com/ingresso-para-a-roda-gigante-de-balneario-camboriu", checked: "2026-12-13", label: "Grupo Dicas" },
  },
  {
    id: "parque-unipraias",
    places: ["parque-unipraias"],
    text: {
      pt: "Unipraias: os horários mudam com a temporada e os guias divergem. Confira o calendário no site oficial (unipraias.com.br) e separe a manhã: o bondinho passa pelo morro e desce em Laranjeiras.",
      es: "Unipraias: los horarios cambian con la temporada y las guías no coinciden. Revisá el calendario en el sitio oficial (unipraias.com.br) y reservá la mañana: el teleférico pasa por el morro y baja en Laranjeiras.",
    },
    source: { url: "https://www.viagensecaminhos.com/parque-unipraias-bondinhos-de-balneario-camboriu/", checked: "2026-12-13", label: "Viagens e Caminhos" },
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
/** Cities where dogs are kept off the sand by decree (rule "cachorro-na-areia"): said on each beach stop too. */
export const DOG_FREE_SAND: readonly string[] = ["florianopolis"];

export function tripNotices(ctx: TripNoticeContext, lang: Lang): TripNotice[] {
  const start = ctx.dates[0] ?? "";
  const carnival = TRIP_RULES.some((r) => r.peak === "carnival") ? carnivalDays(ctx.dates) : new Set<string>();
  return TRIP_RULES.filter(
    (r) =>
      (r.destinations as string[]).includes(ctx.destino) &&
      (!r.validUntil || start <= r.validUntil) &&
      (!r.needsCar || ctx.hasCar) &&
      (!r.pet || ctx.pet) &&
      (!r.window || ctx.dates.some((d) => inWindow(d, r.window!))) &&
      (r.peak !== "carnival" || ctx.dates.some((d) => carnival.has(d))),
  ).map((r) => ({ id: r.id, text: r.text[lang], source: r.source }));
}

/** Animals are not allowed there, with a source: never suggested to who travels with a pet, only kept when asked for. */
export const petBanned = (placeId: string): boolean => PLACE_RULES.some((r) => r.banned && r.places.includes(placeId));

/** Notes for one stop (joined in order: the road, then the winter sentence). */
export function placeNotes(placeId: string, opts: { month: number; pet: boolean; start: string; tripPlaces?: ReadonlySet<string> }, lang: Lang): string[] {
  const rules = PLACE_RULES.filter(
    (r) => r.places.includes(placeId) && (!r.pet || opts.pet) && !r.unlessInTrip?.some((id) => opts.tripPlaces?.has(id)) && (!r.months || r.months.includes(opts.month)) && (!r.season || !inSeason(r.season, opts.start)) && (!r.validUntil || opts.start <= r.validUntil),
  );
  return rules.length ? [rules.map((r) => r.text[lang]).join(" ")] : [];
}

/** Places the engine leaves out on its own on this date (outside PlaceRule.season), still valid when chosen. */
export function offSeasonIds(date: string, today = localToday()): Set<string> {
  return new Set(PLACE_RULES.filter((r) => r.season && !inSeason(r.season, date) && (!r.validUntil || r.validUntil >= today)).flatMap((r) => r.places));
}

/** "2027-01-10" inside { from: "12-15", to: "03-31" } (a window may cross the new year). */
export function inSeason(season: { from: string; to: string }, date: string): boolean {
  const md = date.slice(5, 10);
  return season.from <= season.to ? md >= season.from && md <= season.to : md >= season.from || md <= season.to;
}
