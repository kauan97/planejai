/**
 * Schemas de dados do Roteiro SC (antes Planejador de Viagens / Planejaí) — Fase 0 (Florianópolis).
 *
 * Fonte única da verdade: estes schemas geram os tipos TypeScript, validam os
 * JSON em `data/floripa/*.json` no CI e, na Fase 3, viram as tabelas do D1.
 */
import { z } from "zod";
import { DESTINATIONS, type Bounds } from "./destinations";

// ---------------------------------------------------------------------------
// Primitivos
// ---------------------------------------------------------------------------

/** Slug estável: usado como ID, chave entre arquivos e URL de SEO. */
export const Slug = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "slug deve ser kebab-case sem acentos");

/** Data ISO (YYYY-MM-DD). */
export const IsoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "data deve ser YYYY-MM-DD");

export const Month = z.number().int().min(1).max(12);
export const Weekday = z.enum(["mon", "tue", "wed", "thu", "fri", "sat", "sun"]);
export const HourRange = z
  .string()
  .regex(/^([01]?\d|2[0-3])-([01]?\d|2[0-4])$/, "faixa de horas no formato '7-11'");

export const Score = z.number().min(0).max(1);

/** Coordenada restrita à caixa de um destino (ver destinations.ts). */
export const geoWithin = (b: Bounds) =>
  z.object({
    lat: z.number().min(b.minLat).max(b.maxLat),
    lng: z.number().min(b.minLng).max(b.maxLng),
  });

/** Santa Catarina box. Each destination's tighter box is enforced at import and by the validator. */
export const SC_BOUNDS: Bounds = { minLat: -29.4, maxLat: -25.9, minLng: -53.9, maxLng: -48.2 };
export const Geo = geoWithin(SC_BOUNDS);

export const MoneyRange = z
  .object({
    min: z.number().nonnegative(),
    max: z.number().nonnegative(),
    currency: z.literal("BRL").default("BRL"),
  })
  .refine((r) => r.max >= r.min, "max deve ser >= min");

export const WindDirection = z.enum(["N", "NE", "E", "SE", "S", "SW", "W", "NW"]);

// ---------------------------------------------------------------------------
// Taxonomias do produto
// ---------------------------------------------------------------------------

/**
 * Region slug. Each destination declares its own regions in `src/data/destinations.ts`;
 * the validator checks that every reference exists in that destination.
 */
export const RegionId = Slug;
export type RegionId = z.infer<typeof RegionId>;

export const TripCategory = z.enum(["economico", "conforto", "luxo"]);
export type TripCategory = z.infer<typeof TripCategory>;

export const DaySlot = z.enum(["morning", "lunch", "afternoon", "sunset", "dinner", "night"]);
export type DaySlot = z.infer<typeof DaySlot>;

export const Period = z.enum(["normal", "peak_hours", "high_season"]);

/**
 * As 18 dimensões de afinidade. As mesmas chaves existem no perfil do viajante
 * (o quanto ele quer) e em cada Place (o quanto o lugar oferece).
 */
import { AFFINITY_DIMENSIONS } from "./affinity-dimensions";

export { AFFINITY_DIMENSIONS };

export const AffinityDimension = z.enum(AFFINITY_DIMENSIONS);
export type AffinityDimension = z.infer<typeof AffinityDimension>;

/** Vetor esparso: dimensão ausente = 0 no Place, neutra (0.5) no perfil. */
export const Affinity = z.partialRecord(AffinityDimension, Score);
export type Affinity = z.infer<typeof Affinity>;

// ---------------------------------------------------------------------------
// Rastreabilidade (princípio: nunca inventar dados)
// ---------------------------------------------------------------------------

export const Source = z.object({
  type: z.enum(["osm", "wikidata", "commons", "open_meteo", "nasa_power", "noaa", "srtm", "ima", "gov", "ibge", "ourairports", "overture", "foursquare", "news", "affiliate", "owner", "manual"]),
  ref: z.string().min(1), // ID externo ou URL
  fetched_at: IsoDate,
});

export const Verification = z.enum(["unverified", "ai_extracted", "reviewed", "owner_claimed", "verified"]);

// ---------------------------------------------------------------------------
// Region e Neighborhood
// ---------------------------------------------------------------------------

export const Region = z.object({
  id: RegionId,
  name: z.string().min(1),
  /**
   * Anel externo simplificado, em [lng, lat] (ordem GeoJSON). União dos bairros da região.
   * null quando a região não tem bairro no OSM (zona rural): vale o centro declarado no destino.
   */
  polygon: z.array(z.tuple([z.number(), z.number()])).min(3).nullable(),
  /** Minutos de carro até cada outra região, por período. */
  travel_minutes: z.partialRecord(RegionId, z.record(Period, z.number().int().positive())),
});
export type Region = z.infer<typeof Region>;

export const Neighborhood = z.object({
  id: Slug,
  name: z.string().min(1),
  region: RegionId,
  geo: Geo,
  affinity: Affinity,
  /** Para sugerir a base de hospedagem certa para o perfil. */
  lodging_base_score: Score,
  lodging_nightly_price: z.partialRecord(TripCategory, MoneyRange),
  sources: z.array(Source).min(1),
});
export type Neighborhood = z.infer<typeof Neighborhood>;

// ---------------------------------------------------------------------------
// Place: campos comuns + específicos por tipo (união discriminada por `kind`)
// ---------------------------------------------------------------------------

const Cost = z.discriminatedUnion("type", [
  z.object({ type: z.literal("free") }),
  z.object({ type: z.literal("per_person"), range: MoneyRange }),
  z.object({ type: z.literal("per_group"), range: MoneyRange }),
  z.object({ type: z.literal("price_level"), level: z.number().int().min(1).max(4) }),
]);

const Constraints = z.object({
  stroller: z.boolean(),
  wheelchair: z.boolean(),
  pet: z.boolean(),
  min_kid_age: z.number().int().min(0).max(17).nullable(),
  requires_daylight: z.boolean(),
  requires_car: z.boolean(),
  dirt_road: z.boolean(),
  access: z.enum(["direct", "short_walk", "trail", "boat"]),
});

const WeatherNeeds = z.object({
  rain_ok: z.boolean(),
  bad_wind_from: z.array(WindDirection),
  needs_calm_sea: z.boolean(),
});

const PlaceBase = z.object({
  id: Slug,
  name: z.string().min(1),
  region: RegionId,
  neighborhood: Slug,
  geo: Geo,
  affinity: Affinity,
  /** Categorias de viagem em que o lugar faz sentido. */
  categories: z.array(TripCategory).min(1),
  cost: Cost,
  duration_minutes: z.object({ min: z.number().int().positive(), typical: z.number().int().positive() }),
  best_slots: z.array(DaySlot).min(1),
  /** Formato opening_hours do OpenStreetMap; null = sempre aberto (praias, mirantes). */
  opening_hours: z.string().nullable(),
  seasonality: z.object({ peak_months: z.array(Month), closed_months: z.array(Month) }),
  constraints: Constraints,
  weather: WeatherNeeds,
  /** Frases-base para o "porquê" do roteiro; a IA personaliza a partir delas. */
  why_templates: z.array(z.string().min(10)).min(1),
  sources: z.array(Source).min(1),
  verification: Verification,
  updated_at: IsoDate,
});

const Beach = PlaceBase.extend({
  kind: z.literal("beach"),
  beach: z.object({
    lifeguard: z.boolean(),
    structure: z.enum(["none", "basic", "full"]),
    surf: z.boolean(),
    balneability_points: z.array(z.string()), // IDs dos pontos de coleta do IMA
  }),
});

const Trail = PlaceBase.extend({
  kind: z.literal("trail"),
  trail: z.object({
    start_neighborhood: Slug,
    difficulty: z.enum(["easy", "moderate", "hard"]),
    distance_km: z.number().positive(),
    elevation_gain_m: z.number().nonnegative(),
    loop: z.boolean(),
    ends_at: Slug.nullable(), // ex.: trilha que termina numa praia (Place)
  }),
});

const Restaurant = PlaceBase.extend({
  kind: z.literal("restaurant"),
  restaurant: z.object({
    cuisines: z.array(z.string().min(1)).min(1),
    meals: z.array(z.enum(["breakfast", "lunch", "dinner"])).min(1),
    dietary: z.array(z.enum(["vegetarian", "vegan", "gluten_free", "lactose_free"])),
    reservation: z.enum(["not_needed", "recommended", "required"]),
    ambience: z.enum(["casual", "cozy", "quiet", "lively", "upscale"]),
    business_id: Slug.nullable(),
  }),
});

const Bar = PlaceBase.extend({
  kind: z.literal("bar"),
  bar: z.object({
    live_music_days: z.array(Weekday),
    sunset_view: z.boolean(),
    ambience: z.enum(["casual", "cozy", "lively", "party", "upscale"]),
    business_id: Slug.nullable(),
  }),
});

const Attraction = PlaceBase.extend({
  kind: z.literal("attraction"),
  attraction: z.object({
    type: z.enum(["viewpoint", "historic", "museum", "fortress", "market", "park", "other"]),
  }),
});

const BoatTour = PlaceBase.extend({
  kind: z.literal("boat_tour"),
  boat_tour: z.object({
    departs_from: Slug,
    departures: z.array(z.string()), // "HH:MM", dias úteis variam via opening_hours
    cancels_on_bad_weather: z.literal(true),
    affiliate_url: z.string().url().nullable(),
  }),
});

const Lodging = PlaceBase.extend({
  kind: z.literal("lodging"),
  lodging: z.object({
    type: z.enum(["hostel", "pousada", "hotel", "resort", "apartment"]),
    breakfast_included: z.boolean(),
    kitchen: z.boolean(),
    affiliate_url: z.string().url().nullable(),
    business_id: Slug.nullable(),
  }),
});

const CarRental = PlaceBase.extend({
  kind: z.literal("car_rental"),
  car_rental: z.object({
    at_airport: z.boolean(),
    affiliate_url: z.string().url().nullable(),
  }),
});

const TransitHub = PlaceBase.extend({
  kind: z.literal("transit_hub"),
  transit_hub: z.object({
    type: z.enum(["airport", "bus_station", "bus_terminal"]),
    code: z.string().min(2), // FLN, TICEN, TILAG...
  }),
});

export const Place = z.discriminatedUnion("kind", [
  Beach,
  Trail,
  Restaurant,
  Bar,
  Attraction,
  BoatTour,
  Lodging,
  CarRental,
  TransitHub,
]);
export type Place = z.infer<typeof Place>;

// ---------------------------------------------------------------------------
// Conhecimento local, preços, eventos, balneabilidade
// ---------------------------------------------------------------------------

/** Regra extraída de fontes públicas e aplicada pelo motor como bônus/penalidade. */
export const LocalRule = z.object({
  id: Slug,
  type: z.enum(["traffic", "season", "weather", "hours", "event"]),
  scope: z.object({
    regions: z.array(RegionId).optional(),
    roads: z.array(z.string()).optional(), // "SC-401", "Ponte Pedro Ivo"
    places: z.array(Slug).optional(),
  }),
  when: z.object({
    months: z.array(Month).optional(),
    weekdays: z.array(Weekday).optional(),
    hours: z.array(HourRange).optional(),
    date_range: z.tuple([IsoDate, IsoDate]).optional(),
  }),
  /** -1 = evitar fortemente, +1 = favorecer fortemente. */
  effect: z.number().min(-1).max(1),
  explanation: z.string().min(10), // vira o "porquê" no roteiro
  sources: z.array(Source).min(1),
  valid_until: IsoDate,
  verification: Verification,
});
export type LocalRule = z.infer<typeof LocalRule>;

export const PriceReference = z.object({
  id: Slug,
  component: z.enum([
    "ride_hailing_per_km",
    "ride_hailing_per_min",
    "ride_hailing_base",
    "taxi_per_km",
    "meal",
    "lodging_night",
    "car_rental_day",
    "fuel_liter",
    "bus_fare",
    "parking_day",
  ]),
  category: TripCategory.optional(),
  neighborhood: Slug.optional(),
  season: z.enum(["low", "high"]).optional(),
  range: MoneyRange,
  sources: z.array(Source).min(1),
  measured_at: IsoDate,
});
export type PriceReference = z.infer<typeof PriceReference>;

export const Event = z.object({
  id: Slug,
  name: z.string().min(1),
  place: Slug.nullable(),
  region: RegionId,
  start: z.string().datetime({ offset: true }),
  end: z.string().datetime({ offset: true }),
  category: z.enum(["music", "party", "food", "culture", "sports", "fair", "religious", "other"]),
  affinity: Affinity,
  cost: Cost,
  sources: z.array(Source).min(1),
});
export type Event = z.infer<typeof Event>;

export const BalneabilityReport = z.object({
  point_id: z.string().min(1),
  beach: Slug,
  status: z.enum(["proper", "improper"]),
  report_date: IsoDate,
  sources: z.array(Source).min(1),
});
export type BalneabilityReport = z.infer<typeof BalneabilityReport>;

/** Médias mensais de clima por região (Open-Meteo), para roteiros e a página "clima por mês". */
export const ClimateMonth = z.object({
  region: RegionId,
  month: Month,
  temp_max_c: z.number(),
  temp_min_c: z.number(),
  /** Média do total mensal. */
  precipitation_mm: z.number().nonnegative(),
  /** Média de dias com chuva >= 1 mm no mês. */
  rainy_days: z.number().nonnegative(),
  /** Direção de onde o vento sopra (média circular das direções dominantes diárias). */
  wind_from: WindDirection,
  /** Média das rajadas máximas diárias. */
  wind_speed_max_kmh: z.number().nonnegative(),
  /**
   * Chance histórica de chuva (>= 1 mm) em cada dia do mês, de 0 a 1: fração dos anos em que choveu
   * naquele dia, suavizada em ±3 dias. Índice 0 = dia 1. Histórico, nunca previsão.
   */
  rain_chance_by_day: z.array(z.number().min(0).max(1)).min(28).max(31),
  /** null quando a fonte não tem dado do mar para o mês. */
  sea_temp_c: z.number().nullable(),
  period: z.object({ from: IsoDate, to: IsoDate }),
  sea_period: z.object({ from: IsoDate, to: IsoDate }).nullable(),
  sources: z.array(Source).min(1),
});
export type ClimateMonth = z.infer<typeof ClimateMonth>;

// ---------------------------------------------------------------------------
// Importação: candidatos (fatos com fonte) antes do preenchimento por IA
// ---------------------------------------------------------------------------

export const OsmRef = z.string().regex(/^(node|way|relation)\/\d+$/, "ref OSM no formato 'way/123'");

/** Tipos de Place que o OSM consegue fornecer. `boat_tour` vem de afiliados e cadastro manual. */
export const CandidateKind = z.enum([
  "beach",
  "trail",
  "restaurant",
  "bar",
  "attraction",
  "lodging",
  "car_rental",
  "transit_hub",
]);
export type CandidateKind = z.infer<typeof CandidateKind>;

/** Imagem do Wikimedia Commons, com crédito e dimensões fixas (evita CLS). */
export const WikimediaImage = z.object({
  file: z.string().min(1),
  url: z.string().url(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  page_url: z.string().url(),
  author: z.string().min(1),
  license: z.string().min(1),
  license_url: z.string().url().nullable(),
});
export type WikimediaImage = z.infer<typeof WikimediaImage>;

/**
 * Best Commons photo per place (`npm run data:photos`). `score` comes from quality marks, name
 * match, resolution and orientation; `reviewed` = picked or approved by a person in photo-overrides.json.
 */
export const Photo = WikimediaImage.extend({
  quality: z.enum(["featured", "quality", "valued"]).nullable(),
  score: z.number(),
  reviewed: z.boolean(),
  sources: z.array(Source).min(1),
});
export type Photo = z.infer<typeof Photo>;

/**
 * A curated stock photo of a place (data/<dir>/photos-stock.json, `npm run data:photos:stock`), chosen by
 * agents among Unsplash results; wins over the Commons photo. Hotlinked from images.unsplash.com, as the
 * Unsplash API guidelines require; `page_url` and `author_url` carry the UTM the guidelines ask for.
 */
export const StockPhoto = z.object({
  source: z.literal("unsplash"),
  photo_id: z.string().min(1),
  /** images.unsplash.com base URL (sized with &w= when rendered). */
  url: z.string().url(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  author: z.string().min(1),
  author_url: z.string().url(),
  page_url: z.string().url(),
  alt: z.string(),
  chosen_at: IsoDate,
});
export type StockPhoto = z.infer<typeof StockPhoto>;
export const StockPhotos = z.record(Slug, StockPhoto);

/** Manual photo picks: place id → Commons file name, or null to show no photo. */
export const PhotoOverrides = z.record(Slug, z.string().min(1).nullable());

export const WikidataFacts = z.object({
  id: z.string().regex(/^Q\d+$/),
  description: z.string().nullable(),
  wikipedia_url: z.string().url().nullable(),
  image: WikimediaImage.nullable(),
});
export type WikidataFacts = z.infer<typeof WikidataFacts>;

export const Candidate = z.object({
  id: Slug,
  kind: CandidateKind,
  name: z.string().min(1),
  /** Objeto OSM principal; outros objetos fundidos (ex.: trechos da mesma praia) ficam em `sources`. */
  osm: OsmRef,
  geo: Geo,
  neighborhood: Slug.nullable(),
  region: RegionId.nullable(),
  /** Tags OSM úteis para o preenchimento (lista fechada em overpass.ts). */
  tags: z.record(z.string(), z.string()),
  wikidata: WikidataFacts.nullable(),
  sources: z.array(Source).min(1),
});
export type Candidate = z.infer<typeof Candidate>;

export const NeighborhoodCandidate = z.object({
  id: Slug,
  name: z.string().min(1),
  osm: OsmRef,
  region: RegionId.nullable(),
  geo: Geo,
  area_km2: z.number().positive(),
  wikidata: WikidataFacts.nullable(),
  sources: z.array(Source).min(1),
});
export type NeighborhoodCandidate = z.infer<typeof NeighborhoodCandidate>;

/** Liga cada objeto OSM ao slug já publicado, para a URL não mudar entre importações. */
export const IdMap = z.object({
  places: z.record(OsmRef, Slug),
  neighborhoods: z.record(OsmRef, Slug),
});
export type IdMap = z.infer<typeof IdMap>;

/**
 * Place slugs renamed by hand (`npm run data:rename`), oldest first. The old slug is reserved
 * forever (never given to another place) and becomes a 301 to the new one on the public pages.
 */
export const SlugRenames = z.array(z.object({ from: Slug, to: Slug, at: IsoDate }).strict());
export type SlugRenames = z.infer<typeof SlugRenames>;

/** Tabela manual bairro → região (as regiões são uma divisão do produto, não existem no OSM). */
export const NeighborhoodRegions = z.record(Slug, RegionId);

// ---------------------------------------------------------------------------
// Pedido do usuário (formulário + quiz), com "tanto faz" e "não sei"
// ---------------------------------------------------------------------------

/** "any" = tanto faz (peso neutro); "unknown" = não sei (o sistema recomenda e explica). */
export const choice = <T extends z.ZodTypeAny>(inner: T) =>
  z.union([inner, z.literal("any"), z.literal("unknown")]);

export const TripRequest = z.object({
  origin: z.object({ label: z.string().min(1), geo: z.object({ lat: z.number(), lng: z.number() }) }),
  travelers: z.object({
    adults: z.number().int().min(1).max(20),
    children_ages: z.array(z.number().int().min(0).max(17)),
    seniors: z.number().int().min(0),
    reduced_mobility: z.boolean(),
    pet: z.boolean(),
  }),
  dates: z.union([
    z.object({ type: z.literal("fixed"), start: IsoDate, end: IsoDate }),
    z.object({ type: z.literal("flexible"), days: z.number().int().min(1).max(30), months: z.array(Month) }),
    z.literal("unknown"),
  ]),
  budget: choice(MoneyRange.or(z.number().positive())),
  category: choice(TripCategory),
  arrival_transport: choice(z.enum(["flight", "bus", "own_car"])),
  local_transport: choice(z.enum(["rental_car", "own_car", "ride_hailing", "public_transit", "walk_bike"])),
  neighborhood: choice(Slug),
  interests: z.array(z.enum(["beach_lively", "beach_quiet", "nature", "culture", "gastronomy"])).max(3),
  pace: choice(z.enum(["intense", "balanced", "relaxed"])),
  chronotype: choice(z.enum(["early", "late"])),
  food: z.object({
    style: z.array(z.enum(["raiz", "quiet", "fine_dining", "azorean"])),
    dietary: z.array(z.enum(["vegetarian", "vegan", "gluten_free", "lactose_free"])),
  }),
  night: choice(z.enum(["live_music", "party", "sunset_drinks", "early_night"])),
  crowd: choice(z.enum(["popular", "hidden", "mix"])),
  knows_floripa: z.enum(["first_time", "been_once", "knows_well"]),
  occasion: z.enum(["honeymoon", "birthday", "friends", "first_trip_with_baby", "none"]),
  /** "Nada disso, por favor": vira filtro duro. */
  dealbreakers: z.array(z.enum(["queues", "crowds", "hard_trails", "rough_sea", "dirt_roads", "early_wake_up"])),
});
export type TripRequest = z.infer<typeof TripRequest>;

// ---------------------------------------------------------------------------
// Arquivos de dados em data/floripa/
// Places ficam em data/floripa/places/<kind>.json (um arquivo por tipo).
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Preenchimento por IA (etapa D): rascunho editorial de um candidato
// ---------------------------------------------------------------------------

/**
 * What the offline AI enrichment writes for a candidate (data/<dest>/drafts/<kind>.json).
 * Only editorial judgement: affinity, fit, duration, best slots, reasons. Facts (lifeguard,
 * difficulty, distance) are null unless an OSM/Wikidata tag says so. Never prices, hours, phones,
 * addresses or availability. The engine uses every draft not skipped (decision of 09/11/2026);
 * `ai_review` records the travel-critic verdict (src/data/enrich/review.ts).
 */
const nullableBool = z.boolean().nullable();
export const PlaceDraft = z.object({
  id: Slug,
  kind: CandidateKind,
  /** Clean display name in Portuguese ("Praia do Campeche"); the OSM name stays in the candidate. */
  display_name: z.string().min(1).max(80),
  /** Not a place to recommend (private, closed for good, duplicate, not touristic): kept out with the reason. */
  skip: z.object({
    reason: z.string().min(5).max(160),
    /** A temporary closure (works, concession): on this date a test fails so someone checks if it reopened. */
    revisarEm: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  }).nullable(),
  affinity: Affinity,
  categories: z.array(TripCategory).min(1),
  duration_minutes: z.object({ min: z.number().int().min(10).max(600), typical: z.number().int().min(10).max(720) }),
  best_slots: z.array(DaySlot).min(1),
  constraints: z.object({
    stroller: nullableBool,
    wheelchair: nullableBool,
    pet: nullableBool,
    min_kid_age: z.number().int().min(0).max(17).nullable(),
    requires_daylight: nullableBool,
    requires_car: nullableBool,
    dirt_road: nullableBool,
    access: z.enum(["direct", "short_walk", "trail", "boat"]).nullable(),
  }),
  weather: z.object({ rain_ok: z.boolean(), needs_calm_sea: nullableBool, bad_wind_from: z.array(WindDirection) }),
  /** 1–3 short reasons in pt-BR, grounded in the sources (no invented facts). */
  why_templates: z.array(z.string().min(10).max(160)).min(1).max(3),
  /** One sentence in pt-BR, only from the sources (Wikidata/OSM description); null when there is none. */
  description: z.string().min(10).max(280).nullable(),
  /** Facts copied from tags, with the tag they came from ({ "lifeguard": "yes" }). */
  facts: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
  /** What the reviewer should double-check (doubts, assumptions). */
  review_notes: z.array(z.string().max(200)).max(3),
  verification: z.literal("ai_extracted"),
  sources: z.array(Source).min(1),
  updated_at: IsoDate,
  /** Second AI pass by the travel-critic agent. Not a human review: residents still sign off before launch. */
  ai_review: z
    .object({ by: z.literal("travel-critic"), verdict: z.enum(["approve", "fix", "reject"]), reason: z.string().min(5).max(240), at: IsoDate })
    .nullable()
    .optional(),
});
export type PlaceDraft = z.infer<typeof PlaceDraft>;

/** Fields the travel-critic may change in a "fix" verdict. Facts, sources and ids stay as extracted. */
export const DraftPatch = PlaceDraft.pick({
  display_name: true,
  skip: true,
  affinity: true,
  categories: true,
  duration_minutes: true,
  best_slots: true,
  constraints: true,
  weather: true,
  why_templates: true,
  description: true,
})
  .partial()
  .strict();
export type DraftPatch = z.infer<typeof DraftPatch>;

/** One travel-critic verdict (.cache/review/<dest>/<kind>.json is an array of these). */
export const DraftVerdict = z
  .object({
    id: Slug,
    verdict: z.enum(["approve", "fix", "reject"]),
    reason: z.string().min(5).max(240),
    patch: DraftPatch.optional(),
  })
  .strict()
  .refine((v) => (v.verdict === "fix") === (v.patch !== undefined && Object.keys(v.patch).length > 0), "patch é obrigatório em 'fix' e proibido nos outros");
export type DraftVerdict = z.infer<typeof DraftVerdict>;
export const DRAFTS_DIR = "drafts";

/**
 * Overture Maps Places (CDLA-Permissive-2.0, credit "© Overture Maps Foundation"): restaurants, bars and
 * lodging OSM does not have. Searchable ("＋ Adicionar", "Já tenho reserva") but never recommended by
 * the engine until enriched and reviewed. Facts only, each with the Overture release as source.
 */
export const OVERTURE_KINDS = ["restaurant", "bar", "lodging"] as const;
export const OverturePlace = z
  .object({
    id: Slug,
    overture_id: z.string().min(1),
    kind: z.enum(OVERTURE_KINDS),
    name: z.string().min(1),
    geo: Geo,
    /** Destination region by the nearest region center (neighbor towns included). */
    region: z.string().min(1),
    /** Town from the address ("Porto Belo", "São José"). */
    locality: z.string().nullable(),
    /** Overture basic_category ("casual_eatery", "private_lodging"…). */
    category: z.string().min(1),
    confidence: z.number().min(0).max(1),
    website: z.string().nullable(),
    phone: z.string().nullable(),
  })
  .strict();
export type OverturePlace = z.infer<typeof OverturePlace>;
export const OvertureFile = z.object({ release: z.string().regex(/^\d{4}-\d{2}-\d{2}\.\d+$/), sources: z.array(Source).min(1), places: z.array(OverturePlace) }).strict();
export type OvertureFile = z.infer<typeof OvertureFile>;
export const OVERTURE_FILE = "overture.json";
/** Overture id → slug, kept forever like ids.json (a URL never changes, never comes back for another place). */
export const OVERTURE_IDS_FILE = "overture-ids.json";
export const OvertureIds = z.record(z.string().regex(/^overture\/[0-9a-f-]{12}$/), Slug);

/**
 * Foursquare OS Places (Apache 2.0, © Foursquare Labs, Inc.), in its own file: a second source for Overture
 * places, closures and night clubs for curation. Never mixed into the OSM candidates (ODbL is share-alike).
 */
export const FoursquareFile = z
  .object({
    release: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    sources: z.array(Source).min(1),
    /** Overture slug → Foursquare id of its open twin (same name, within 80 m). */
    overture_confirmed: z.record(Slug, z.string().min(1)),
    /** Our places (OSM or Overture) whose only Foursquare twin is closed. */
    closed: z.array(z.object({ id: Slug, fsq_id: z.string().min(1), date_closed: z.string().min(1) }).strict()),
    nightlife: z.array(
      z.object({ fsq_id: z.string().min(1), name: z.string().min(1), geo: Geo, category: z.string().min(1), locality: z.string().nullable(), website: z.string().nullable() }).strict(),
    ),
    /**
     * Food and drink only Foursquare has (open, refreshed since 2025, no twin in OSM or Overture): search-only
     * places (05/12/2026, "Don Zarichta"), never picked by the engine on its own (one source).
     */
    search_only: z
      .array(z.object({ id: Slug, fsq_id: z.string().min(1), name: z.string().min(1), kind: z.enum(["restaurant", "bar"]), geo: Geo, category: z.string().min(1), locality: z.string().nullable() }).strict())
      .default([]),
  })
  .strict();
export type FoursquareFile = z.infer<typeof FoursquareFile>;
export const FOURSQUARE_FILE = "foursquare.json";

/**
 * Places closed for good or for works, checked by hand with a source (interview feedback, 05/12/2026: closed
 * attractions still showed up). OSM-only attractions have no Foursquare twin, so nothing else catches them.
 * `reforma` comes back on its own after `ate`. `engano` is no closed place: a duplicate, or a wrong spot on the map.
 */
export const ClosedOverridesFile = z
  .array(
    z
      .object({
        id: Slug,
        tipo: z.enum(["permanente", "reforma", "engano"]),
        motivo: z.string().min(5).max(200),
        fonte: z.object({ url: z.string().url(), label: z.string().min(2) }).strict(),
        verificadoEm: IsoDate,
        ate: IsoDate.optional(),
      })
      .strict()
      .refine((c) => c.tipo !== "reforma" || c.ate !== undefined, { message: "reforma precisa de `ate`" }),
  );
export type ClosedOverridesFile = z.infer<typeof ClosedOverridesFile>;
export const CLOSED_OVERRIDES_FILE = "closed-overrides.json";

/**
 * Places just across the destination's municipal line (16/12/2026: Praia Brava, in Itajaí, next to Praia dos Amores in
 * Balneário Camboriú). They stay in the itinerary, but without the neighborhood the nearest-center rule gave them: the
 * screen says "perto de <bairro>" instead of naming a neighborhood of another town.
 */
export const OutsideTownFile = z.array(
  z
    .object({
      id: Slug,
      municipio: z.string().min(3).max(60),
      fonte: z.object({ url: z.string().url(), label: z.string().min(2) }).strict(),
      verificadoEm: IsoDate,
    })
    .strict(),
);
export type OutsideTownFile = z.infer<typeof OutsideTownFile>;
export const OUTSIDE_TOWN_FILE = "outside-town.json";

/**
 * Beach facilities with a source (docs/desenho-praias-estrutura.md, approved 16/12/2026). First field: the CBMSC
 * lifeguard posts of one season. The data expires: the engine and the screen use it only between `desde` and `ate`
 * (the high season), and a beach left out means "we do not know", never "no lifeguard".
 */
export const BeachStructureFile = z
  .object({
    lifeguard: z
      .object({
        /** "2026/27". */
        temporada: z.string().regex(/^\d{4}\/\d{2}$/, "temporada deve ser AAAA/AA"),
        desde: IsoDate,
        ate: IsoDate,
        fonte: z.object({ url: z.string().url(), label: z.string().min(2) }).strict(),
        praias: z.array(z.object({ id: Slug, verificadoEm: IsoDate }).strict()),
      })
      .strict()
      .refine((l) => l.desde < l.ate, "desde deve vir antes de ate")
      .refine((l) => Number(l.temporada.slice(0, 4)) === Number(l.desde.slice(0, 4)) && (Number(l.temporada.slice(0, 4)) + 1) % 100 === Number(l.temporada.slice(5)), "temporada não bate com as datas"),
  })
  .strict();
export type BeachStructureFile = z.infer<typeof BeachStructureFile>;
export const BEACH_STRUCTURE_FILE = "beach-structure.json";

/**
 * Spanish of the texts we wrote in Portuguese (stage E2, 16/12/2026): the draft's first reason and description, the
 * curated cuisine reason and the paid programs' name. `of` is `ptHash` of the Portuguese it translates: when that text
 * changes, the entry is stale and the runtime leaves it out (the screen falls back to the rule reasons, already in
 * Spanish), so a translation never disagrees with its source. Written offline (`npm run data:es`), never at runtime.
 */
const EsHash = z.string().regex(/^[0-9a-f]{8}$/);
const EsText = z.string().min(3).max(400);
export const SpanishFile = z
  .object({
    drafts: z.record(Slug, z.object({ of: EsHash, why: EsText.nullable(), description: z.string().min(3).max(1200).nullable() }).strict()),
    cuisine: z.record(Slug, z.object({ of: EsHash, why: EsText }).strict()),
    names: z.record(Slug, z.object({ of: EsHash, name: z.string().min(2).max(120) }).strict()),
  })
  .strict();
export type SpanishFile = z.infer<typeof SpanishFile>;
export const SPANISH_FILE = "es.json";

/**
 * Breweries and colonial cafés worth a stop (tech lead, 06/12/2026, every city now and later): a short hand-checked
 * list per destination, each place already in our sources (OSM candidate or Overture), with a web page read
 * on a date. `visit`: the brewery has a tour or tasting (an afternoon program); otherwise it is a bar at night.
 * No item is ever invented: a city without any keeps the file with `items: []` and `none` saying why.
 * Nightclubs and wineries (tech lead, 06/12/2026): a nightclub only for travelers who asked for "Balada"; a winery
 * `visit` is a tasting or tour (an afternoon program). A nightclub only in Foursquare (the nightlife list) or a winery
 * only in its search-only list points to it by `fsq_id`. `months`: the place only works then (Jurerê clubs in summer).
 */
export const Experience = z
  .object({
    id: Slug,
    type: z.enum(["brewery", "colonial_cafe", "nightclub", "winery"]),
    name: z.string().min(2),
    visit: z.boolean().nullable(),
    fsq_id: z.string().min(10).optional(),
    months: z.array(z.number().int().min(1).max(12)).min(1).optional(),
    note: z.string().max(300).optional(),
    sources: z.array(Source).min(1),
  })
  .strict();
export type Experience = z.infer<typeof Experience>;
export const ExperiencesFile = z
  .object({ checked: IsoDate, items: z.array(Experience), none: z.string().min(10).optional() })
  .strict()
  .refine((f) => f.items.length > 0 || f.none !== undefined, { message: "sem itens: diga o motivo em `none`" });
export type ExperiencesFile = z.infer<typeof ExperiencesFile>;
export const EXPERIENCES_FILE = "experiences.json";

/**
 * Kind of food (and, when a source says something useful, the reason shown first) of restaurants no open data tags
 * (13/12/2026). Only what was read on the page in `sources`: `why` states facts, never price, hours or address.
 */
export const CuratedCuisine = z
  .object({
    id: Slug,
    cuisine: z.string().regex(/^[a-z_]+(;[a-z_]+)*$/, "valores de cuisine do OSM, separados por ;"),
    why: z.string().min(10).max(110).regex(/^[^\d$]*$/, "sem preço, horário nem número").optional(),
    sources: z.array(Source.extend({ ref: z.url() })).min(1),
  })
  .strict();
export const CuratedCuisineFile = z.array(CuratedCuisine);
export type CuratedCuisineFile = z.infer<typeof CuratedCuisineFile>;
export const CURATED_CUISINE_FILE = "cuisine-curated.json";

/**
 * Our own check of the places the engine recommends (tech lead, 13/12/2026; docs/desenho-reputacao.md): open, and well
 * received on a public page. It keeps our decision, why, the page and the date, never a third party's score (their
 * terms forbid storing it). `ok` gains points, `weak`/`none` do not, `avoid` is only there to be picked by hand.
 * Closed, duplicate or misplaced places go to closed-overrides.json.
 */
export const Reputation = z
  .object({
    id: Slug,
    status: z.enum(["ok", "weak", "avoid", "none"]),
    evidence: z.enum(["google", "rating", "guide", "press", "official", "none"]),
    reason: z.string().min(5).max(200).regex(/^[^\d$]*$/, "sem nota, preço nem número"),
    sources: z.array(Source.extend({ ref: z.url() })),
    checked_at: IsoDate,
  })
  .strict()
  .refine((r) => r.status === "none" || r.sources.length > 0, { message: "decisão sem fonte" });
export const ReputationFile = z.array(Reputation);
export type ReputationFile = z.infer<typeof ReputationFile>;
export const REPUTATION_FILE = "reputation.json";

/**
 * Places whose owner sent what we published ("Cadastre seu negócio", 21/12/2026): the seal "Informações do
 * estabelecimento" on the stop. `submission` is the id in D1 (business_submissions) and `informed_at` the date the owner
 * sent it; the facts themselves go to the usual files, with the source "informado pelo estabelecimento".
 */
export const BusinessInfo = z
  .object({
    id: Slug,
    submission: z.number().int().positive(),
    informed_at: IsoDate,
    checked_at: IsoDate,
  })
  .strict();
export const BusinessInfoFile = z.array(BusinessInfo);
export type BusinessInfoFile = z.infer<typeof BusinessInfoFile>;
export const BUSINESS_INFO_FILE = "business-info.json";

/**
 * What a meal costs at one house, per person (docs/desenho-preco-restaurantes.md, 29/12/2026), read on the house's own menu
 * or informed by its owner. From the cheapest to the dearest main dish without the 10% at each end, a dish for two halved;
 * no drinks, starters or dessert. Never from review sites, blogs or festival menus. Past MEAL_PRICE_VALID_MONTHS the
 * screens go back to our estimate by themselves.
 */
export const MEAL_PRICE_VALID_MONTHS = 12;
export const OWNER_INFORMED = "informado pelo estabelecimento";
export const MealPrice = z
  .object({
    id: Slug,
    range: MoneyRange.refine((r) => r.min > 0, "preço precisa ser maior que zero"),
    /** `fixed_price`: all you can eat, buffet or a set sequence. */
    basis: z.enum(["main_dish", "fixed_price"]),
    sources: z
      .array(
        z.union([
          Source.extend({ type: z.literal("manual"), ref: z.url() }).strict(),
          Source.extend({ type: z.literal("owner"), ref: z.literal(OWNER_INFORMED) }).strict(),
        ]),
      )
      .min(1, "preço sem fonte"),
    /** The menu's own date when it has one; otherwise the day it was read. */
    measured_at: IsoDate,
  })
  .strict();
export const MealPriceFile = z.array(MealPrice);
export type MealPriceFile = z.infer<typeof MealPriceFile>;
export const MEAL_PRICES_FILE = "meal-prices.json";

/**
 * Well received houses the engine could not reach (14/12/2026): they are in our Overture or Foursquare files, but only one
 * of them lists the house, so it was search-only. The second source is our own check: every pick needs an `ok` in
 * reputation.json. The place and its position always come from the open data (`fsq_id` = from foursquare.json's
 * search_only, where `id` is ours); `name` only cleans how it is written; `type` is the OSM value the engine reads.
 *
 * `owner` (23/12/2026, docs/desenho-cadastro-negocios.md): a house approved in "Cadastre seu negócio" that no open source
 * lists. The position is still open data: the middle of its OSM street (`street`), only when the street is short enough
 * (`street_m` ≤ OWNER_STREET_MAX_M) to stand for the number; a longer street needs the owner's pin. `sources` are the
 * house's own pages that show it exists; `capacity` (guests) comes from one of them and keeps bigger parties off it.
 */
export const OWNER_STREET_MAX_M = 300;
/** What an owner may tick in "Cadastre seu negócio" that the lodging card uses (the form's GENERAL_OFFERS). */
export const OWNER_OFFERS = ["pet", "criancas", "acessivel", "estacionamento", "cafe"] as const;
export const OwnerPick = z
  .object({
    submission: z.number().int().positive(),
    street: OsmRef,
    street_m: z.number().int().positive().max(OWNER_STREET_MAX_M, `rua de até ${OWNER_STREET_MAX_M} m; mais longa, peça o pin ao dono`),
    geo: Geo,
    capacity: z.number().int().min(1).max(40).optional(),
    sources: z.array(Source.extend({ ref: z.url() })).min(1),
    /**
     * The card in "Onde ficar" (docs/desenho-hospedagem-cadastrada.md, 24/12/2026). `kind`: an inn or hotel ("inn",
     * "hospedagem" in the form) or a house let by its owner ("rental", "temporada"). `offers`: only what the owner
     * ticked; a box left blank means "we do not know". `whatsapp` only when the owner allowed it on the screen
     * (`whatsapp_public`), never for a rental; `listing` is the Airbnb or Booking page the owner gave. `photo` is a
     * file in public/negocios/ from a photo whose rights the owner granted. `cadastur` is a seal, checked in the open
     * register of the Ministério do Turismo, never a condition to appear.
     */
    kind: z.enum(["inn", "rental"]),
    offers: z.array(z.enum(OWNER_OFFERS)).default([]),
    whatsapp: z.string().regex(/^55\d{10,11}$/, "WhatsApp com 55 e DDD, só dígitos").optional(),
    listing: z.url().optional(),
    photo: z.object({ src: z.string().regex(/^\/negocios\/[a-z0-9-]+\.(webp|jpg)$/), width: z.number().int().positive(), height: z.number().int().positive(), alt: z.string().min(5) }).strict().optional(),
    cadastur: z.object({ number: z.string().regex(/^[0-9.\/-]{6,30}$/), checked_at: IsoDate }).strict().optional(),
  })
  .strict()
  .refine((o) => o.kind === "inn" || !o.whatsapp, { message: "casa de temporada nunca mostra WhatsApp" })
  .refine((o) => o.whatsapp || o.listing, { message: "sem WhatsApp autorizado nem anúncio: o cartão não tem botão" });
export const Pick = z
  .object({
    id: Slug,
    fsq_id: z.string().min(1).optional(),
    name: z.string().min(2).optional(),
    type: z.enum(["restaurant", "cafe", "bar", "hotel", "guest_house", "hostel", "camp_site"]),
    owner: OwnerPick.optional(),
  })
  .strict()
  .refine((p) => !p.owner || (p.name && !p.fsq_id), { message: "casa do cadastro: com nome e sem fsq_id" });
export const PicksFile = z.array(Pick);
export type PicksFile = z.infer<typeof PicksFile>;
export const PICKS_FILE = "picks.json";
export const pickKind = (type: z.infer<typeof Pick>["type"]) => (type === "bar" ? "bar" : type === "restaurant" || type === "cafe" ? "restaurant" : "lodging") as "bar" | "restaurant" | "lodging";

/**
 * Paid programs (docs/desenho-passeios-pagos.md, 13/12/2026): a boat, a guided walk or an adventure is not a map point,
 * so OSM has none. `programs` become places of the app (the point is where it starts, with its own source); `links` give
 * a kind and/or a booking page to a place we already have. Never a price, a seat or a rating: the page says it.
 * Up to half a day (240 min) a program takes one slot; a longer one (14/12/2026) takes a whole middle day, like the
 * park day, and `covers` lists the places of ours it visits, so the rest of the trip does not repeat them.
 */
export const TOUR_TYPES = ["boat", "adventure", "guided_tour"] as const;
export const TourType = z.enum(TOUR_TYPES);
export type TourType = z.infer<typeof TourType>;
const TourSources = z.array(Source).min(1);
/**
 * Tickets we sell as an affiliate (docs/desenho-ingressos-afiliados.md, 28/12/2026). `sellers` in order, cheapest for the
 * traveler first. `checkedAt`: the day the price with us was compared with the official box office and was not higher;
 * null = not compared yet, and nothing shows. A coupon shows only while tested. Both expire by themselves (tickets.ts).
 */
export const Ticket = z
  .object({
    /** The sight as the traveler says it ("Roda FG"): story, coupon scene and /ig. */
    name: z.string().min(3).max(40),
    /** Other ways a script or caption names it, for the reel gate. */
    /** Its city, only when it is not the destination's own (shown on the home and /ig). */
    city: z.string().min(3).max(40).optional(),
    mentions: z.array(z.string().min(3)).default([]),
    sellers: z
      .array(
        z
          .object({
            seller: z.enum(["parksnet", "civitatis"]),
            url: z.url(),
            checkedAt: IsoDate.nullable(),
            coupon: z.object({ code: z.string().regex(/^[A-Z0-9]{3,20}$/), testedAt: IsoDate, validUntil: IsoDate.nullable() }).strict().optional(),
          })
          .strict(),
      )
      .min(1),
  })
  .strict();
export type Ticket = z.infer<typeof Ticket>;
export const TourProgram = z
  .object({
    id: Slug,
    type: TourType,
    name: z.string().min(5).max(60),
    geo: z.object({ lat: z.number(), lng: z.number() }),
    duration_minutes: z.number().int().min(30).max(720),
    /** Places of ours the program visits (a whole-day tour): kept off the other days. */
    covers: z.array(Slug).min(1).optional(),
    slots: z.array(z.enum(["morning", "afternoon"])).min(1),
    months: z.array(z.number().int().min(1).max(12)).min(1).optional(),
    min_age: z.number().int().min(0).max(17).nullable(),
    /** Minimum height the page states, in cm (shown on the card). */
    min_height_cm: z.number().int().min(80).max(180).optional(),
    /** Largest group the page takes. */
    max_group: z.number().int().min(1).max(50).optional(),
    /** First departure of the day, when two sources agree. */
    first_departure: z.string().regex(/^\d{2}:\d{2}$/).optional(),
    wheelchair: z.boolean().nullable(),
    pet: z.boolean().nullable(),
    hours: z.string().optional(),
    why: z.string().min(10).max(160).regex(/^[^\d$]*$/, "sem preço, horário nem número"),
    website: z.url().optional(),
    book: z.url().optional(),
    ticket: Ticket.optional(),
    sources: TourSources,
  })
  .strict();
export const TourLink = z
  .object({ id: Slug, type: TourType.optional(), book: z.url().optional(), ticket: Ticket.optional(), sources: TourSources })
  .strict()
  .refine((l) => l.type !== undefined || l.book !== undefined || l.ticket !== undefined, { message: "link sem tipo, página de reserva nem ingresso" });
/** A ticketed sight that is not a place of ours: only in the ticket lists (home, /ig, /i), never in the itinerary. */
export const TourListed = z.object({ id: Slug, ticket: Ticket, sources: TourSources }).strict();
export const ToursFile = z.object({ checked_at: IsoDate, programs: z.array(TourProgram), links: z.array(TourLink), listed: z.array(TourListed).min(1).optional() }).strict();
export type ToursFile = z.infer<typeof ToursFile>;
export const TOURS_FILE = "tours.json";

/** Websites whose domain no longer exists: the link leaves the screen (and the place loses the point for having one). */
export const DeadSitesFile = z.object({ checked_at: IsoDate, sites: z.array(z.object({ id: Slug, url: z.string().min(4) }).strict()) }).strict();
export type DeadSitesFile = z.infer<typeof DeadSitesFile>;
export const DEAD_SITES_FILE = "dead-sites.json";

/** Road km and free-flow minutes between the lodging bases of combined-trip cities (OSRM, offline import). */
export const ComboRoutesFile = z
  .object({
    source: Source,
    /** "<dest>:<base>|<dest>:<base>" (keys sorted) → road distance and driving time without traffic. */
    routes: z.record(z.string().regex(/^[a-z-]+:[a-z:-]+\|[a-z-]+:[a-z:-]+$/), z.object({ km: z.number().positive(), minutes: z.number().positive() }).strict()),
  })
  .strict();
export type ComboRoutesFile = z.infer<typeof ComboRoutesFile>;
export const COMBO_ROUTES_PATH = "data/br/combo-routes.json";

export const PLACES_DIR = "places";
/** Saída da importação, entrada do preenchimento por IA: candidates/<kind>.json e candidates/neighborhoods.json. */
export const CANDIDATES_DIR = "candidates";
export const NEIGHBORHOOD_CANDIDATES_FILE = "neighborhoods.json";

export const DATA_FILES = {
  "regions.json": z.array(Region),
  "neighborhoods.json": z.array(Neighborhood),
  "rules.json": z.array(LocalRule),
  "prices.json": z.array(PriceReference),
  "events.json": z.array(Event),
  "balneability.json": z.array(BalneabilityReport),
  "climate.json": z.array(ClimateMonth),
  "ids.json": IdMap,
  "neighborhood-regions.json": NeighborhoodRegions,
  "photos.json": z.record(Slug, Photo),
  "photos-stock.json": StockPhotos,
  "photo-overrides.json": PhotoOverrides,
  "slug-renames.json": SlugRenames,
  "cuisine-curated.json": CuratedCuisineFile,
} as const;

// ---------------------------------------------------------------------------
// Origens (de onde o viajante sai): municípios do IBGE e cidades do exterior
// ---------------------------------------------------------------------------

/** Brazil and the neighbours we take tourists from (Argentina, Uruguay, Paraguay, Chile). */
export const SOUTH_CONE_BOUNDS: Bounds = { minLat: -56, maxLat: 6, minLng: -76, maxLng: -28 };
export const OriginGeo = geoWithin(SOUTH_CONE_BOUNDS);
export const Iata = z.string().regex(/^[A-Z]{3}$/, "código IATA de 3 letras");

/** IBGE code (7 digits) of a Brazilian municipality, or `ext-<slug>` for a curated foreign city. Stable: used in URLs. */
export const OriginId = z.string().regex(/^(\d{7}|ext-[a-z0-9]+(?:-[a-z0-9]+)*)$/, "código IBGE de 7 dígitos ou ext-<slug>");

export const Airport = z
  .object({
    iata: Iata,
    name: z.string().min(1),
    city: z.string().min(1),
    country: z.string().regex(/^[A-Z]{2}$/),
    geo: OriginGeo,
    size: z.enum(["large", "medium", "small"]),
  })
  .strict();
export type Airport = z.infer<typeof Airport>;

export const Origin = z
  .object({
    id: OriginId,
    name: z.string().min(1),
    /** State (UF) for Brazil, country name abroad: what follows the comma in "Lages, SC". */
    region: z.string().min(2),
    country: z.string().regex(/^[A-Z]{2}$/),
    geo: OriginGeo,
    /** Only orders the search ("São José" shows the largest first). */
    population: z.number().int().nonnegative().nullable(),
    /**
     * Airports with scheduled flights in the same country within ORIGIN_AIRPORT_MAX_KM (straight line),
     * nearest first. The engine picks among them with the curated routes (airport-routes.json).
     */
    airports: z.array(z.object({ iata: Iata, km: z.number().nonnegative() }).strict()).max(4),
  })
  .strict();
export type Origin = z.infer<typeof Origin>;

/**
 * Curated air routes to the destination airports, from airline networks and airport sites, with
 * source and date. Airports without a row are not curated: the engine assumes a likely connection
 * from large ones and offers no flight from the others. Routes change: recheck periodically.
 */
export const AirportRoute = z
  .object({
    iata: Iata,
    /** Any scheduled commercial flight today. */
    service: z.boolean(),
    /** Nonstop flights to a destination airport; seasonal = summer high season only. */
    direct: z.array(z.object({ to: Iata, seasonal: z.boolean() }).strict()),
    /** Usual connection hub to reach the destination airports without a nonstop. */
    via: Iata.nullable(),
    confidence: z.enum(["high", "medium", "low"]),
    source: z.string().url(),
    checked_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    note: z.string(),
  })
  .strict()
  .refine((r) => r.service || (r.direct.length === 0 && r.via === null), { message: "sem serviço: direct vazio e via null" });
export type AirportRoute = z.infer<typeof AirportRoute>;
export const AirportRoutesFile = z.object({ routes: z.array(AirportRoute) }).strict();
export type AirportRoutesFile = z.infer<typeof AirportRoutesFile>;

/**
 * Road routes from the foreign origins to each destination (E3, 19/12/2026): km by OSRM (OpenStreetMap), the
 * border crossings on the way and an estimated wait at customs per crossing. Generated, then reviewed by hand.
 */
export const BorderRoutesFile = z
  .object({
    fonte: z.object({ url: z.string().url(), label: z.string().min(2) }).strict(),
    calculadoEm: IsoDate,
    nota: z.string().min(10),
    /** Wait per crossing, an estimate (not measured): shown as such. Summer queues come from the press (sources). */
    aduanaHoras: z
      .object({
        baixa: z.number().positive().max(3),
        alta: z.number().positive().max(10),
        mesesAlta: z.array(z.number().int().min(1).max(12)).min(1),
        fontes: z.array(z.object({ url: z.string().url(), label: z.string().min(3) }).strict()).min(1),
        nota: z.string().min(10),
      })
      .strict(),
    rotas: z.array(z.object({ origem: z.string().regex(/^ext-[a-z0-9-]+$/), destino: Slug, km: z.number().int().min(100).max(6000), passos: z.array(z.string().min(3)).min(1).max(3) }).strict()),
  })
  .strict();
export type BorderRoutesFile = z.infer<typeof BorderRoutesFile>;
export const BORDER_ROUTES_FILE = "border-routes.json";

/** "Antes de cruzar" (E3): what each country's government asks of someone driving to Brazil, one line per fact, each with its page. Spanish only. */
export const BorderNoticesFile = z.record(
  z.enum(["AR", "UY", "PY"]),
  z.array(z.object({ texto: z.string().min(10).max(220), url: z.string().url(), verificadoEm: IsoDate, /** Only for who drives (vehicle papers). */ soAuto: z.literal(true).optional(), /** Only when children travel. */ soMenores: z.literal(true).optional() }).strict()).min(1).max(5),
);
export type BorderNoticesFile = z.infer<typeof BorderNoticesFile>;
export const BORDER_NOTICES_FILE = "border-notices.json";

export const OriginsFile = z.object({ sources: z.array(Source).min(1), origins: z.array(Origin).min(1) }).strict();
export type OriginsFile = z.infer<typeof OriginsFile>;
export const AirportsFile = z.object({ sources: z.array(Source).min(1), airports: z.array(Airport).min(1) }).strict();
export type AirportsFile = z.infer<typeof AirportsFile>;
/**
 * DeÔnibus tickets (npm run data:deonibus): for each city (IBGE code) and destination, the one or two
 * route pages that exist on their site and had buses on sale when checked. No entry = no button.
 */
export const DEONIBUS_FILE = "data/br/deonibus.json";
const DeonibusSlug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*-[a-z]{2}(?:-(?:todos|(?:rodoviaria|terminal)[a-z0-9-]*))?$/);
export const DeonibusPlan = z
  .object({
    /** Neighbor city where the trip starts, when the traveler's own sells nothing. */
    start: z.string().min(2).optional(),
    legs: z.array(z.object({ from: DeonibusSlug, to: DeonibusSlug, leaves: z.string().min(2), arrives: z.string().min(2), back: z.boolean() }).strict()).min(1).max(2),
  })
  .strict();
export const DeonibusFile = z
  .object({
    sources: z.array(Source).min(1),
    plans: z.record(z.string().regex(/^\d{7}$/), z.record(z.string(), DeonibusPlan)),
  })
  .strict();
export type DeonibusFile = z.infer<typeof DeonibusFile>;
/** Manual coordinates for municipalities Wikidata lacks (IBGE code → seat). */
export const OriginOverrides = z.record(z.string().regex(/^\d{7}$/), OriginGeo);
