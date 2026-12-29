/**
 * Per-destination configuration. Adding a city = adding an entry here, a `neighborhood-regions.json`
 * mapping and running `npm run data:import -- --dest=<id>`.
 *
 * Everything the engine used to hard-code for Florianópolis lives here: regions and their neighbors,
 * arrival hubs, how people get around, high season and the wind rule. Coordinates come from OSM
 * (the reference is next to each one). Region splits and transport profiles are local knowledge:
 * the ones marked `review` still need a local's sign-off.
 */

export type Bounds = { minLat: number; maxLat: number; minLng: number; maxLng: number };
export type LatLng = { lat: number; lng: number };

export type RegionDef = {
  label: string;
  /** Used when a place falls outside every neighborhood polygon (rural areas): nearest center wins. */
  center: LatLng;
  neighbors: string[];
  /** Municipality, when it is not the destination's own (titles, lodging and review searches): São Joaquim in `urubici`. */
  town?: string;
};

export type Hub = {
  name: string;
  short: string;
  /** Airports only: the IATA code the curated routes point to (data/br/airport-routes.json). */
  iata?: string;
  geo: LatLng;
  osm: string;
  /**
   * Fixed hub → destination transfer when the straight line badly underestimates the road
   * (Navegantes → Bombinhas goes around via BR-101 and SC-412). Minutes in high season apart.
   */
  transfer?: { km: number; minutes: number; highSeasonMinutes: number; source: string };
};

export type TransportProfile = {
  /** "required": almost nothing is reachable without a car. */
  car: "required" | "recommended" | "optional";
  rideHailing: "good" | "weak" | "none";
  transit: "good" | "limited" | "none";
  /** Regions where the main spots are close enough to go on foot (no car needed). */
  walkableRegions: readonly string[];
};

/** Id of a town in the trip's `cidades`: "São Joaquim" → "sao-joaquim". */
export const townId = (name: string): string => name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, "-");

export type DayTrip = {
  /** Place id in this destination's data (imported through `extraOsm`). */
  place: string;
  /** Town it belongs to, for the card ("Bom Jardim da Serra"). */
  town: string;
  /** Rough drive from the base, one way, in minutes (estimate, shown as "~"). */
  driveMinutes: number;
  /** Other drive times by the region of the lodging, when the destination has bases far apart. */
  driveMinutesFrom?: Readonly<Record<string, number>>;
  minDays: number;
  /**
   * Lodging regions where the day comes in by itself (adults-only car trips with `autoMinDays`+): from São Joaquim the
   * Rio do Rastro is the sight of the trip, about 1 h away, not a detour to offer. Elsewhere it is only offered.
   */
  autoFrom?: readonly string[];
  autoMinDays?: number;
  /** Fits only with these interests chosen in the quiz (or none chosen at all). */
  interests: readonly string[];
  /** Children younger than this rule it out (long curvy drive). */
  minKidAge: number;
  /** Best time and the risks, said on the card and as the day's tip. */
  tip: { pt: string; es: string };
  source: { name: string; url: string; fetched_at: string };
};

export type Destination = {
  id: string;
  name: string;
  /**
   * Box for the Overture import [west, south, east, north]: the town plus the neighbors travelers
   * use (São José and Palhoça by the bridge; Porto Belo next to Bombinhas).
   */
  searchBox: [number, number, number, number];
  /** Towns kept from the box (by the address); places without a town in the address are kept. */
  searchTowns: string[];
  /** Words people use for the destination besides its name, lowercase without accents ("Conte sua viagem"). */
  aliases: readonly string[];
  /** Hostelworld city (id from its city page), for the "Reservar" link of budget trips. Only where looked up. */
  hostelworldCity?: { id: number; name: string };
  /** How locals and the copy call it ("Floripa"). */
  shortName: string;
  kind: "beach" | "mountain" | "countryside";
  /** Data directory, relative to the repo root. */
  dataDir: string;
  /**
   * OSM relation of the municipality (boundary=administrative), or several when the destination spans
   * towns (Balneário Camboriú + Itapema + Penha). With several, neighborhoods are fetched town by town
   * and a repeated name gets the town as qualifier ("centro", "centro-itapema").
   */
  osmRelation: number | readonly { id: number; town: string }[];
  /** admin_level of the neighborhood (bairro) boundaries inside the municipality. */
  neighborhoodAdminLevel: number;
  /** Validation box for every coordinate of this destination. */
  bounds: Bounds;
  /** Offshore point used for sea surface temperature (Open-Meteo Marine); null inland. */
  seaPoint: LatLng | null;
  timezone: string;
  /** IBGE codes of the municipalities (official weather warnings, INMET, are listed by these codes). */
  ibge: readonly string[];
  /** Air climate (NASA POWER): full years averaged. The sea uses NOAA OISST normals 1991–2020 (import/climate.ts). */
  climate: { from: string; to: string };
  regions: Record<string, RegionDef>;
  /**
   * Groups of regions close enough for an ordinary day, when the destination has bases ~1 h apart (Urubici and
   * São Joaquim). What the engine picks by itself stays in the groups of the lodging's region; only a request, a
   * pin or a day trip leaves them. Absent: every region is reachable, as in the other destinations.
   */
  zones?: readonly (readonly string[])[];
  /** Lodging regions people choose for the wineries: one tasting per free middle day (the lighter day too), not one per trip. */
  wineBases?: readonly string[];
  /** Where long-distance travelers land (airport, and the intercity bus stop or terminal). */
  hubs: { airport: Hub; bus: Hub };
  transport: TransportProfile;
  highSeason: number[];
  /** Road distance ≈ straight line × factor (curvy mountain roads are longer). */
  roadFactor: number;
  /** Island rule (spec): with southerly wind one side is sheltered, with northerly the other. */
  windSides: { southerly: string; northerly: string } | null;
  /** Extra OSM selectors for this destination (waterfalls and peaks in the mountains). Keeps other queries, and their cache, unchanged. */
  extraSelectors?: Partial<Record<"attraction" | "trail" | "beach", string[]>>;
  /**
   * Places that take a whole day (theme parks): one stop from morning to late afternoon, lunch inside,
   * no other sight that day. Local knowledge; the park's calendar and prices come from its own site.
   */
  fullDay?: readonly { place: string }[];
  /**
   * Single OSM objects outside the municipality, by kind ("node(5494608421)"): a scenic spot on the town
   * border or the place of a day trip. Imported like the rest, kept by `bounds`, placed in the nearest region.
   */
  extraOsm?: Partial<Record<"attraction" | "trail" | "beach", string[]>>;
  /**
   * Day trips to a neighboring town (decided 02/12/2026 with product, travel and UX): curated, at most one
   * offered per trip, only after the itinerary is ready, only when it fits (car, days, group, interests).
   * Accepted, it goes in "quero" and takes a whole middle day like a park (`fullDay`). `drive`: the travel
   * critic's estimate from the town center, labeled as such on screen.
   */
  dayTrips?: readonly DayTrip[];
  /**
   * Classics the engine must place itself when they fit (02/12/2026: Urubici without the Corvo Branco cut read as
   * a miss). Curated by the travel critic; placed like a request (its own day and slot) but not marked as one,
   * only in a fresh itinerary (no manual edits), and only with a car / enough days / no child under the age.
   */
  highlights?: readonly {
    place: string;
    needsCar: boolean;
    minDays: number;
    minKidAge: number;
    /** A long or rough drive: not for older travelers on a slow pace nor reduced mobility. */
    notCalm?: true;
    note?: { pt: string; es: string };
    /** From a lodging in another town (over 12 km away) it takes a day of its own: only by car and from this many days. */
    farMinDays?: number;
    /** A paid ticket: not for "programas grátis primeiro" nor a backpacker's trip. */
    paid?: true;
    /** Only in these months (season of the boat trips, 04/12/2026). */
    months?: readonly number[];
    /** Only when the traveler wants one of these ("Que tipo de lugar?"); an unanswered question counts as yes. */
    interests?: readonly ("beach_lively" | "beach_quiet" | "nature" | "culture" | "gastronomy")[];
    /** At most one highlight of a group per trip (one island by boat, not two). */
    group?: string;
  }[];
  /**
   * Places seen in one visit (28/12/2026): the falls of one trail, or stops of one park. Only one of a group is
   * suggested per trip; the others still go in when the person asks for them or pins them.
   */
  sameVisit?: readonly (readonly string[])[];
  /** Local knowledge in this entry that still needs review by someone who lives there. */
  review?: string;
  /**
   * false while the city is being curated: it works by URL (QA, tests) but is never offered — not in
   * "Conte sua viagem", the budget's "trocar de destino" or the "Me recomende" map.
   */
  listed?: boolean;
};

const FLN_AIRPORT: Hub = {
  name: "Aeroporto Internacional de Florianópolis",
  short: "aeroporto de Florianópolis (FLN)",
  iata: "FLN",
  geo: { lat: -27.669991, lng: -48.547296 },
  osm: "way/aeroporto-internacional-de-florianopolis-hercilio-luz",
};

export const DESTINATIONS = {
  florianopolis: {
    id: "florianopolis",
    name: "Florianópolis",
    shortName: "Floripa",
    aliases: ["floripa", "ilha da magia"],
    searchBox: [-48.72, -27.86, -48.35, -27.37],
    searchTowns: ["Florianópolis", "São José", "Palhoça"],
    hostelworldCity: { id: 2796, name: "Florianópolis" },
    kind: "beach",
    dataDir: "data/floripa",
    osmRelation: 296561,
    neighborhoodAdminLevel: 10,
    // Greater Florianópolis; Ilha do Arvoredo (-27.28) is deliberately outside the pilot.
    bounds: { minLat: -28.0, maxLat: -27.3, minLng: -48.8, maxLng: -48.3 },
    // Islands visited by boat (Campeche, Anhatomirim): place=islet in OSM, no selector reads them (04/12/2026).
    extraOsm: { attraction: ["relation(6455065)", "relation(7107907)"] },
    // One island by boat when it fits (04/12/2026, travel-critic research): Campeche in the summer for beach and
    // nature lovers; Anhatomirim (the fort) from October to March for history lovers. Never a baby; the boat
    // depends on the sea, said in the island's notice.
    highlights: [
      { place: "ilha-do-campeche", needsCar: false, minDays: 4, minKidAge: 4, months: [12, 1, 2, 3], interests: ["beach_quiet", "nature"], group: "island" },
      { place: "ilha-de-anhatomirim", needsCar: false, minDays: 4, minKidAge: 3, months: [10, 11, 12, 1, 2, 3], interests: ["culture"], group: "island" },
    ],
    seaPoint: { lat: -27.6, lng: -48.4 },
    timezone: "America/Sao_Paulo",
    ibge: ["4205407"],
    climate: { from: "2016-01-01", to: "2025-12-31" },
    regions: {
      norte: { label: "Norte da Ilha", center: { lat: -27.466, lng: -48.464 }, neighbors: ["leste", "centro"] },
      leste: { label: "Leste da Ilha", center: { lat: -27.548, lng: -48.429 }, neighbors: ["lagoa", "norte"] },
      lagoa: { label: "Lagoa da Conceição", center: { lat: -27.583, lng: -48.461 }, neighbors: ["leste", "centro", "sul"] },
      sul: { label: "Sul da Ilha", center: { lat: -27.728, lng: -48.534 }, neighbors: ["lagoa", "centro"] },
      centro: { label: "Centro", center: { lat: -27.582, lng: -48.516 }, neighbors: ["lagoa", "continente", "norte", "sul"] },
      continente: { label: "Continente", center: { lat: -27.601, lng: -48.59 }, neighbors: ["centro"] },
    },
    hubs: {
      airport: FLN_AIRPORT,
      bus: { name: "Terminal Rodoviário Rita Maria", short: "Rodoviária Rita Maria", geo: { lat: -27.59716, lng: -48.558024 }, osm: "terminal-rodoviario-rita-maria" },
    },
    transport: { car: "recommended", rideHailing: "good", transit: "limited", walkableRegions: [] },
    highSeason: [12, 1, 2],
    roadFactor: 1.25,
    windSides: { southerly: "norte", northerly: "sul" },
  },
  urubici: {
    id: "urubici",
    name: "Urubici",
    shortName: "Urubici",
    aliases: ["serra catarinense", "morro da igreja", "pedra furada", "cascata do avencal", "sao joaquim", "bom jardim da serra", "serra do rio do rastro"],
    searchBox: [-50.1, -28.45, -49.3, -27.85],
    searchTowns: ["Urubici", "São Joaquim", "Bom Jardim da Serra"],
    kind: "mountain",
    dataDir: "data/urubici",
    // Serra Catarinense (12/12/2026, docs/desenho-serra.md). Urubici first: its "centro" keeps the plain slug.
    osmRelation: [
      { id: 296623, town: "Urubici" },
      { id: 296551, town: "São Joaquim" },
      { id: 296777, town: "Bom Jardim da Serra" },
    ],
    neighborhoodAdminLevel: 10,
    // West to the wineries past São Joaquim (not the far farms of the Pelotas river); south to the Rio do Rastro.
    bounds: { minLat: -28.45, maxLat: -27.8, minLng: -50.1, maxLng: -49.25 },
    seaPoint: null,
    timezone: "America/Sao_Paulo",
    ibge: ["4218905", "4216503", "4202503"],
    climate: { from: "2016-01-01", to: "2025-12-31" },
    // Bairros only exist in the urban area; the rest is split around OSM hamlets (place=hamlet).
    regions: {
      centro: { label: "Centro de Urubici", center: { lat: -28.0157, lng: -49.5925 }, neighbors: ["leste", "sudoeste", "norte"] },
      leste: { label: "Serra leste (Morro da Igreja, Corvo Branco)", center: { lat: -28.04, lng: -49.461 }, neighbors: ["centro"] },
      sudoeste: { label: "Sudoeste (Vacas Gordas, Mundo Novo)", center: { lat: -28.104, lng: -49.668 }, neighbors: ["centro"] },
      norte: { label: "Norte (Águas Brancas, Rio dos Bugres)", center: { lat: -27.964, lng: -49.58 }, neighbors: ["centro"] },
      // Day trip only (Bom Jardim da Serra): no neighbor, so no ordinary day ever lands there.
      "rio-do-rastro": { label: "Serra do Rio do Rastro (Bom Jardim da Serra)", center: { lat: -28.3932, lng: -49.5488 }, neighbors: [], town: "Bom Jardim da Serra" },
      // About 1 h from Urubici (OSRM, 12/12/2026): no link to its regions, so a day never drifts across the mountains.
      "sao-joaquim": { label: "São Joaquim", center: { lat: -28.2939, lng: -49.9317 }, neighbors: [], town: "São Joaquim" },
      perico: { label: "Pericó (entre Urubici e São Joaquim)", center: { lat: -28.14, lng: -49.82 }, neighbors: [], town: "São Joaquim" },
      "bom-jardim": { label: "Bom Jardim da Serra", center: { lat: -28.337, lng: -49.625 }, neighbors: [], town: "Bom Jardim da Serra" },
    },
    // Bom Jardim, the Rio do Rastro and Pericó (54 min from both towns, OSRM) are in no group with a base: day trip or request only.
    zones: [["centro", "leste", "sudoeste", "norte"], ["sao-joaquim"], ["bom-jardim", "rio-do-rastro"]],
    wineBases: ["sao-joaquim"],
    hubs: {
      airport: FLN_AIRPORT,
      // No bus station in OSM: intercity buses stop downtown (place=town node).
      bus: { name: "Centro de Urubici", short: "centro de Urubici", geo: { lat: -28.0157, lng: -49.5925 }, osm: "place=town Urubici" },
    },
    transport: { car: "required", rideHailing: "none", transit: "none", walkableRegions: [] },
    highSeason: [6, 7, 8],
    roadFactor: 1.5,
    windSides: null,
    extraSelectors: {
      attraction: ['nwr["waterway"="waterfall"]["name"]', 'node["natural"~"^(peak|cave_entrance)$"]["name"]'],
    },
    // viagensecaminhos.com/urubici-sc/, 28/12/2026: seven falls on one trail, two groups that share the entrance.
    sameVisit: [
      ["cachoeira-do-peixinho", "cachoeira-arco-iris", "cachoeira-da-paixao", "cachoeira-pe-de-cortica", "cachoeira-surpresa", "cachoeira-da-saudade", "cachoeira-da-vitoria"],
      ["cascata-veu-de-noiva", "cachoeira-dos-namorados", "cachoeira-tres-irmas"],
      ["cascata-do-avencal", "cascata-mundo-novo"],
    ],
    // The Corvo Branco cut: morning, by car, once per trip (travel-critic, 02/12/2026).
    highlights: [
      {
        place: "serra-corvo-branco",
        needsCar: true,
        minDays: 3,
        minKidAge: 6,
        notCalm: true,
        note: {
          pt: "A SC-370 está em obras de pavimentação: confira a situação da estrada antes de ir e evite dia de neblina.",
          es: "La SC-370 está en obras de pavimentación: consultá el estado de la ruta antes de ir y evitá los días de niebla.",
        },
      },
      // Keeps a morning in São Joaquim from being empty (zones: only from a lodging there).
      { place: "mirante-das-araucarias", needsCar: true, minDays: 3, minKidAge: 0 },
    ],
    // The Corvo Branco cut (SC-370, on the town border) and the Rio do Rastro viewpoint (Bom Jardim da Serra).
    extraOsm: { attraction: ["node(5494608421)", "node(767990618)"] },
    dayTrips: [
      {
        place: "vista-da-serra-do-rio-do-rastro",
        town: "Bom Jardim da Serra",
        driveMinutes: 95,
        // 54 km / 55 min on the public OSRM (12/12/2026), plus the same margin for the slow curves.
        driveMinutesFrom: { "sao-joaquim": 65 },
        autoFrom: ["sao-joaquim"],
        autoMinDays: 4,
        minDays: 3,
        interests: ["nature"],
        minKidAge: 6,
        tip: {
          pt: "Chegue ao mirante entre 9h e 14h: a neblina do litoral costuma fechar a vista no fim da tarde, e sem vista o dia não compensa. Almoce em Bom Jardim da Serra, no caminho. No inverno, gelo e neve podem fechar a SC-390; confira a Polícia Militar Rodoviária no dia e volte com luz.",
          es: "Llegá al mirador entre las 9 y las 14: la niebla del litoral suele tapar la vista al final de la tarde, y sin vista el día no vale la pena. Almorzá en Bom Jardim da Serra, de camino. En invierno, el hielo y la nieve pueden cerrar la SC-390; consultá a la Policía Militar Rodoviária ese día y volvé con luz.",
        },
        // 83 km / 83 min on the public OSRM (travel-critic, 06/12/2026); 95 keeps the slow curves of the SC-438/SC-390.
        source: { name: "travel-critic, pesquisa de 02/12 e 06/12/2026 (NSC Total, Diário do Comércio, OSRM)", url: "https://www.nsctotal.com.br/?p=7729529", fetched_at: "2026-12-06" },
      },
    ],
    review: "Divisão em regiões, perfil de transporte (Uber inexistente) e alta temporada no inverno: a confirmar com quem mora lá.",
  },
  bombinhas: {
    id: "bombinhas",
    name: "Bombinhas",
    shortName: "Bombinhas",
    aliases: [],
    searchBox: [-48.68, -27.23, -48.46, -27.1],
    searchTowns: ["Bombinhas", "Porto Belo"],
    kind: "beach",
    dataDir: "data/bombinhas",
    osmRelation: 296743,
    neighborhoodAdminLevel: 10,
    bounds: { minLat: -27.26, maxLat: -27.08, minLng: -48.62, maxLng: -48.42 },
    // Ilha de Porto Belo (João da Cunha), by boat from the Porto Belo pier (04/12/2026).
    extraOsm: { attraction: ["relation(7798186)"] },
    highlights: [{ place: "ilha-joao-da-cunha-bitencourt", needsCar: false, minDays: 3, minKidAge: 3, months: [12, 1, 2, 3], interests: ["beach_quiet", "beach_lively", "nature"], group: "island" }],
    seaPoint: { lat: -27.15, lng: -48.44 },
    timezone: "America/Sao_Paulo",
    ibge: ["4202453"],
    climate: { from: "2016-01-01", to: "2025-12-31" },
    regions: {
      bombas: { label: "Bombas e José Amândio", center: { lat: -27.14, lng: -48.512 }, neighbors: ["centro", "zimbros"] },
      centro: { label: "Centro e Quatro Ilhas", center: { lat: -27.152, lng: -48.485 }, neighbors: ["bombas", "mariscal"] },
      mariscal: { label: "Mariscal e Canto Grande", center: { lat: -27.18, lng: -48.5 }, neighbors: ["centro", "zimbros"] },
      zimbros: { label: "Zimbros", center: { lat: -27.18, lng: -48.54 }, neighbors: ["bombas", "mariscal"] },
    },
    hubs: {
      airport: {
        name: "Aeroporto Internacional de Navegantes",
        short: "aeroporto de Navegantes (NVT)",
        iata: "NVT",
        geo: { lat: -26.87826, lng: -48.65028 },
        osm: "relation/6632617",
        transfer: { km: 62, minutes: 75, highSeasonMinutes: 105, source: "rotas de Uber e guias consultados em 09/11/2026; a confirmar" },
      },
      // No bus station in OSM inside the town: intercity buses arrive downtown.
      bus: { name: "Centro de Bombinhas", short: "centro de Bombinhas", geo: { lat: -27.15023, lng: -48.48838 }, osm: "relation/11768987" },
    },
    // Bairros are 5–10 km apart over hills, without sidewalks: on foot only around Centro/Quatro Ilhas.
    transport: { car: "recommended", rideHailing: "weak", transit: "limited", walkableRegions: ["centro"] },
    highSeason: [12, 1, 2],
    roadFactor: 1.3,
    windSides: null,
    review: "Divisão em regiões e oferta de Uber e ônibus local: a confirmar com quem mora lá.",
  },
  "balneario-camboriu": {
    id: "balneario-camboriu",
    name: "Balneário Camboriú",
    shortName: "BC",
    aliases: ["bc", "balneario", "camboriu", "beto carrero", "beto carrero world", "beto carreiro", "itapema", "penha", "unipraias", "cristo luz"],
    searchBox: [-48.72, -27.18, -48.53, -26.74],
    searchTowns: ["Balneário Camboriú", "Itapema", "Penha"],
    kind: "beach",
    dataDir: "data/balneario-camboriu",
    // Penha (Beto Carrero World) is ~35 km north, past Navegantes: a park day inside the BC trip.
    osmRelation: [
      { id: 296508, town: "Balneário Camboriú" },
      { id: 296608, town: "Itapema" },
      { id: 296549, town: "Penha" },
    ],
    neighborhoodAdminLevel: 10,
    bounds: { minLat: -27.2, maxLat: -26.72, minLng: -48.75, maxLng: -48.52 },
    seaPoint: { lat: -27.0, lng: -48.58 },
    timezone: "America/Sao_Paulo",
    ibge: ["4202008", "4208302", "4212502"],
    climate: { from: "2016-01-01", to: "2025-12-31" },
    // OSM has no Barra Sul bairro: the whole Avenida Atlântica is "Centro", so Barra Sul goes with it.
    regions: {
      centro: { label: "Centro e Barra Sul", center: { lat: -26.995, lng: -48.632 }, neighbors: ["pioneiros", "barra", "interpraias"] },
      pioneiros: { label: "Pioneiros e Praia dos Amores", center: { lat: -26.967, lng: -48.633 }, neighbors: ["centro"] },
      barra: { label: "Barra (bairro histórico)", center: { lat: -27.012, lng: -48.605 }, neighbors: ["centro", "interpraias"] },
      interpraias: { label: "Praias agrestes (Interpraias)", center: { lat: -27.03, lng: -48.587 }, neighbors: ["barra", "centro", "itapema"] },
      itapema: { label: "Centro e Canto da Praia (Itapema)", center: { lat: -27.092, lng: -48.608 }, neighbors: ["meia-praia", "interpraias"], town: "Itapema" },
      "meia-praia": { label: "Meia Praia (Itapema)", center: { lat: -27.13, lng: -48.598 }, neighbors: ["itapema"], town: "Itapema" },
      penha: { label: "Penha (Beto Carrero e Armação)", center: { lat: -26.795, lng: -48.635 }, neighbors: [], town: "Penha" },
    },
    hubs: {
      airport: {
        name: "Aeroporto Internacional de Navegantes",
        short: "aeroporto de Navegantes (NVT)",
        iata: "NVT",
        geo: { lat: -26.87826, lng: -48.65028 },
        osm: "relation/6632617",
      },
      bus: { name: "Terminal Rodoviário de Balneário Camboriú", short: "rodoviária de Balneário Camboriú", geo: { lat: -26.99448, lng: -48.64746 }, osm: "way/913059572" },
    },
    // Avenida Atlântica and the Centro are walkable; Interpraias, Itapema and Penha need a car or app ride.
    transport: { car: "recommended", rideHailing: "good", transit: "limited", walkableRegions: ["centro"] },
    highSeason: [12, 1, 2],
    roadFactor: 1.3,
    windSides: null,
    extraSelectors: {
      attraction: ['nwr["tourism"~"^(theme_park|zoo|aquarium)$"]["name"]'],
    },
    fullDay: [{ place: "beto-carrero-world" }],
    // What people come to the city to see (13/12/2026: the cable car was in 12 of 288 simulated trips, the Cristo
    // Luz in none). The quiet-beach trip keeps its beaches.
    highlights: [
      { place: "parque-unipraias", needsCar: false, minDays: 3, minKidAge: 0, paid: true, interests: ["beach_lively", "nature", "culture"] },
      { place: "complexo-turistico-cristo-luz", needsCar: false, minDays: 4, minKidAge: 0, paid: true, interests: ["beach_lively", "culture"] },
    ],
    review: "Regiões (Barra Sul junto do Centro), Uber bom e ônibus limitado, Penha como dia de parque: conferir pelo tech lead.",
  },
  // Onda 2 (05/12/2026, plano pré-aprovado pelo tech lead): Blumenau + Pomerode, no Vale Europeu. Listed since 06/12/2026 (tech lead).
  blumenau: {
    id: "blumenau",
    name: "Blumenau",
    shortName: "Blumenau",
    aliases: ["pomerode", "vale europeu", "vila germanica", "oktoberfest", "rua xv"],
    searchBox: [-49.25, -27.15, -48.99, -26.6],
    searchTowns: ["Blumenau", "Pomerode"],
    kind: "countryside",
    dataDir: "data/blumenau",
    // Pomerode (~30 km north of the Centro by SC-418) is one region, like Penha in the BC trip.
    osmRelation: [
      { id: 296522, town: "Blumenau" },
      { id: 4271672, town: "Pomerode" },
    ],
    neighborhoodAdminLevel: 10,
    bounds: { minLat: -27.15, maxLat: -26.6, minLng: -49.25, maxLng: -48.99 },
    seaPoint: null,
    timezone: "America/Sao_Paulo",
    ibge: ["4202404", "4213203"],
    climate: { from: "2016-01-01", to: "2025-12-31" },
    regions: {
      centro: { label: "Centro e Vila Germânica", center: { lat: -26.918, lng: -49.066 }, neighbors: ["garcia", "velha", "norte"] },
      garcia: { label: "Garcia (Spitzkopf e Nova Rússia)", center: { lat: -26.955, lng: -49.065 }, neighbors: ["centro"] },
      velha: { label: "Velha e Água Verde", center: { lat: -26.925, lng: -49.12 }, neighbors: ["centro"] },
      norte: { label: "Norte (Itoupavas e Vila Itoupava)", center: { lat: -26.86, lng: -49.08 }, neighbors: ["centro", "pomerode"] },
      pomerode: { label: "Pomerode", center: { lat: -26.7367, lng: -49.1682 }, neighbors: ["norte"], town: "Pomerode" },
    },
    hubs: {
      airport: {
        name: "Aeroporto Internacional de Navegantes",
        short: "aeroporto de Navegantes (NVT)",
        iata: "NVT",
        geo: { lat: -26.87826, lng: -48.65028 },
        osm: "relation/6632617",
      },
      bus: { name: "Terminal Rodoviário Prefeito Hercílio Deeke", short: "rodoviária de Blumenau", geo: { lat: -26.89524, lng: -49.07176 }, osm: "way/99012920" },
    },
    // Rua XV and the Centro on foot; Garcia, Vila Itoupava and Pomerode by car or app ride.
    transport: { car: "recommended", rideHailing: "good", transit: "limited", walkableRegions: ["centro"] },
    // Oktoberfest (October) and the Christmas season (December).
    highSeason: [10, 12],
    roadFactor: 1.35,
    windSides: null,
    extraSelectors: {
      attraction: ['nwr["waterway"="waterfall"]["name"]', 'node["natural"="peak"]["name"]'],
    },
    // Tagged in ways the selectors miss (05/12/2026): Parque Vila Germânica (landuse=recreation_ground), Bioparque
    // Zoo Pomerode (tourism=zoo), Teatro Carlos Gomes and the Catedral São Paulo Apóstolo.
    extraOsm: { attraction: ["relation(5380828)", "relation(10555261)", "way(96949322)", "way(96949320)"] },
    // The Oktoberfest park in the city, and Pomerode as a day of its own (13/12/2026): the zoo opens the day, and the
    // lunch and the colonial café stay in town.
    highlights: [
      { place: "parque-vila-germanica", needsCar: false, minDays: 3, farMinDays: 5, minKidAge: 0 },
      { place: "bioparque-zoo-pomerode", needsCar: false, minDays: 4, minKidAge: 0, paid: true },
    ],
    review: "Regiões (Pomerode como uma só), alta temporada em outubro e dezembro, Uber bom e ônibus limitado: a confirmar pelo tech lead.",
  },
  // Onda 1 (05/12/2026): Garopaba + Praia do Rosa (Imbituba). Listed since 06/12/2026 (tech lead).
  garopaba: {
    id: "garopaba",
    name: "Garopaba",
    shortName: "Garopaba",
    aliases: ["praia do rosa", "rosa", "imbituba", "ibiraquera", "ferrugem", "silveira", "garopaba e praia do rosa"],
    searchBox: [-48.78, -28.36, -48.58, -27.93],
    searchTowns: ["Garopaba", "Imbituba"],
    kind: "beach",
    dataDir: "data/garopaba",
    osmRelation: [
      { id: 296684, town: "Garopaba" },
      { id: 296691, town: "Imbituba" },
    ],
    neighborhoodAdminLevel: 10,
    bounds: { minLat: -28.36, maxLat: -27.93, minLng: -48.78, maxLng: -48.58 },
    seaPoint: { lat: -28.08, lng: -48.55 },
    timezone: "America/Sao_Paulo",
    ibge: ["4205704", "4207304"],
    climate: { from: "2016-01-01", to: "2025-12-31" },
    regions: {
      centro: { label: "Centro de Garopaba e Silveira", center: { lat: -28.025, lng: -48.615 }, neighbors: ["norte", "rosa"] },
      norte: { label: "Norte de Garopaba (Siriú e Gamboa)", center: { lat: -27.99, lng: -48.64 }, neighbors: ["centro"] },
      rosa: { label: "Ferrugem, Praia do Rosa e Ibiraquera", center: { lat: -28.12, lng: -48.65 }, neighbors: ["centro", "imbituba"] },
      imbituba: { label: "Imbituba (Centro e Praia da Vila)", center: { lat: -28.235, lng: -48.67 }, neighbors: ["rosa", "itapiruba"], town: "Imbituba" },
      itapiruba: { label: "Sul de Imbituba (Itapirubá)", center: { lat: -28.31, lng: -48.71 }, neighbors: ["imbituba"], town: "Imbituba" },
    },
    hubs: {
      airport: FLN_AIRPORT,
      // Unnamed bus station way in OSM, by the SC-434 entrance to Garopaba.
      bus: { name: "Rodoviária de Garopaba", short: "rodoviária de Garopaba", geo: { lat: -28.02738, lng: -48.62827 }, osm: "way/1362428668" },
    },
    // Beaches 5–15 km apart, little bus between them: car recommended; on foot only in the Centro of Garopaba.
    transport: { car: "recommended", rideHailing: "weak", transit: "limited", walkableRegions: ["centro"] },
    highSeason: [12, 1, 2],
    roadFactor: 1.3,
    windSides: null,
    // The beach the region is known for (13/12/2026: in 41 of 288 simulated trips).
    highlights: [{ place: "praia-do-rosa", needsCar: true, minDays: 3, minKidAge: 4 }],
    review: "Regiões (Ferrugem e Rosa juntas, Imbituba à parte), Uber fraco, rodoviária sem nome no OSM e temporada das baleias (jul–nov) fora da alta: a confirmar pelo tech lead.",
  },
} as const satisfies Record<string, Destination>;

export type DestinationId = keyof typeof DESTINATIONS;
/**
 * Configured destinations whose first import (`data:import`) hasn't finished yet: left out of the runtime,
 * the app and the tests until their data exists (used for Garopaba on 05/12/2026 while NOAA was down).
 */
export const AWAITING_IMPORT: ReadonlySet<string> = new Set<string>([]);
export const DESTINATION_IDS = (Object.keys(DESTINATIONS) as DestinationId[]).filter((id) => !AWAITING_IMPORT.has(id));
/** Destinations offered to travelers (the others are still being curated; see `listed`). */
/** Every full-day place (theme parks) of every destination: their price is "see the official site". */
/** Whole-day places (parks and day trips): never in the ordinary pools, only on their own day. */
export const FULL_DAY_IDS: ReadonlySet<string> = new Set(
  DESTINATION_IDS.flatMap((id) => [...((DESTINATIONS[id] as Destination).fullDay ?? []).map((f) => f.place), ...((DESTINATIONS[id] as Destination).dayTrips ?? []).map((d) => d.place)]),
);
/**
 * `NEXT_PUBLIC_PREVIEW_CITIES=1` (only in `.env.development.local`, which `next build` never reads) lists the
 * cities still under curation in `npm run dev`, for the tech lead to test locally.
 */
const PREVIEW_CITIES = process.env.NEXT_PUBLIC_PREVIEW_CITIES === "1" && process.env.NODE_ENV === "development";
export const LISTED_IDS = DESTINATION_IDS.filter((id) => PREVIEW_CITIES || (DESTINATIONS[id] as Destination).listed !== false);

export const isDestinationId = (value: string): value is DestinationId => value in DESTINATIONS;

/** Destination whose data lives in `dir` (the validator works by directory). */
export const destinationByDir = (dir: string): Destination | undefined =>
  Object.values(DESTINATIONS).find((d) => d.dataDir === dir.replace(/\/+$/, ""));

/** Nearest region center: fallback for places outside every neighborhood polygon. */
export function nearestRegion(destination: Destination, at: LatLng): string {
  let best = "";
  let bestKm = Infinity;
  for (const [id, region] of Object.entries(destination.regions)) {
    const dLat = region.center.lat - at.lat;
    const dLng = (region.center.lng - at.lng) * Math.cos((at.lat * Math.PI) / 180);
    const km = Math.hypot(dLat, dLng) * 111.2;
    if (km < bestKm) [best, bestKm] = [id, km];
  }
  return best;
}
