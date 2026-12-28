/**
 * Trip constants, helpers and the URL decoder WITHOUT zod, safe for the browser bundle (the
 * itinerary and the quiz run there). params.ts holds the Zod schema for the server; a test checks
 * that `decodeTrip` and `parseTrip` agree on every input.
 */
import { DESTINATION_IDS, type DestinationId } from "../data/destinations";
import { normalizeOriginId } from "./origins";
import { LANGS, type Lang } from "../i18n/lang";
import type { TripParams } from "./params";

export const INTERESTS = ["beach_lively", "beach_quiet", "nature", "culture", "gastronomy"] as const;
export const PACES = ["intense", "balanced", "relaxed"] as const;
export const CHRONOTYPES = ["early", "late", "depends"] as const;
export const FOOD_STYLES = ["raiz", "quiet", "fine_dining", "local"] as const;
export const DIETARY = ["vegetarian", "vegan", "gluten_free", "lactose_free"] as const;
export const NIGHTS = ["live_music", "party", "sunset_drinks", "early_night"] as const;
export const LOCAL_TRANSPORT = ["own_car", "rental_car", "ride_hailing", "public_transit", "walk_bike"] as const;
export const CROWD = ["popular", "hidden", "mix"] as const;
export const KNOWS = ["first_time", "been_once", "knows_well"] as const;
export const OCCASIONS = ["honeymoon", "proposal", "birthday", "friends", "first_trip_with_baby", "none"] as const;
export const DEALBREAKERS = ["queues", "crowds", "hard_trails", "rough_sea", "dirt_roads", "early_wake_up", "alcohol"] as const;
/** "Personalizar", 04/12/2026: options that only show when they apply (quiz.ts tuneQuiz). */
export const FREE_FIRST = ["free"] as const;
export const TRAIL_LEVELS = ["leve", "media", "pesada"] as const;
export const NIGHT_DRIVE = ["sem_noite"] as const;
export const YES = ["sim"] as const;
/** "Dia mais leve": automatic by default (any); "sim" forces it from 4 days, "nao" keeps the pace (06/12/2026). */
export const LIGHT_DAY = ["sim", "nao"] as const;
export const CATEGORIES = ["mochileiro", "economico", "conforto", "luxo"] as const;
export const ARRIVAL = ["flight", "bus", "own_car"] as const;
/**
 * "Ida e volta" in Personalizar (08/12/2026): when the traveler leaves home and leaves the destination, as a period
 * (nobody knows the hour before buying). "unknown" = "Me recomende"; a ticket time (`chega`/`parte`) always wins.
 */
export const OUTBOUND_TIMES = ["madrugada", "manha", "tarde", "noite"] as const;
export const RETURN_TIMES = ["manha", "tarde", "noite"] as const;
/** "Personalizar → Incluir" (07/12/2026): curated experiences (experiences.json) the traveler wants in the trip. */
/**
 * Kinds of food (09/12/2026, tech lead: "senti falta de informar minha preferência culinária"): what the traveler
 * likes (`cozinha`, up to 3) or would rather skip (`semcozinha`, up to 2). Read from the OSM/Overture `cuisine`
 * tag, which most restaurants lack, so it is a preference, never a promise.
 */
export const CUISINES = ["japanese", "pizza_pasta", "steak_house", "burger", "seafood"] as const;
export type Cuisine = (typeof CUISINES)[number];
export const INCLUDES = ["brewery", "colonial_cafe", "winery", "boat", "adventure", "guided_tour"] as const;
export type Include = (typeof INCLUDES)[number];

export type Category = (typeof CATEGORIES)[number];

export const travelerCount = (t: TripParams) => t.adultos + t.criancas.length + t.idosos;
export const hasSmallKids = (t: TripParams) => t.criancas.some((age) => age < 8);
export const hasKids = (t: TripParams) => t.criancas.length > 0;

type Raw = Record<string, string | string[] | undefined>;

const ANY = "any";
const UNKNOWN = "unknown";

/** z.coerce.number().int().min().max().catch(): Number("") is 0, Number(undefined) is NaN. */
const int = (value: string | undefined, min: number, max: number, fallback: number) => {
  const n = Number(value);
  return Number.isInteger(n) && n >= min && n <= max ? n : fallback;
};
const oneOf = <T extends string>(value: string | undefined, values: readonly T[], fallback: T): T => (values.includes(value as T) ? (value as T) : fallback);
const choice = <T extends string>(value: string | undefined, values: readonly T[]) => oneOf<T | typeof ANY | typeof UNKNOWN>(value, [...values, ANY, UNKNOWN], ANY);
/** csv preprocess + array().max() + catch([]): any invalid item, or too many, empties the list. */
const list = <T extends string>(value: string | undefined, values: readonly T[], max: number): T[] => {
  const items = value ? value.split(",").filter(Boolean) : [];
  return items.length <= max && items.every((i) => values.includes(i as T)) ? (items as T[]) : [];
};

/** "Não quero perder": at most this many requested places (URL `quero`). */
export const MAX_REQUESTS = 8;

/** Like `list`, for free slugs (place ids): any invalid id, or too many, empties the list. */
const slugs = (value: string | undefined, max: number): string[] => {
  const items = value ? value.split(",").filter(Boolean) : [];
  return items.length <= max && items.every((i) => /^[a-z0-9-]+$/.test(i)) ? items : [];
};

/** The trip in the screen's language: the route (/es/...) decides it, never the query string. */
export const withLang = (trip: TripParams, lang: Lang): TripParams => (trip.lang === lang ? trip : { ...trip, lang });

/** Same result as `parseTrip` (params.ts), without zod. */
export function decodeTrip(search: Raw | URLSearchParams): TripParams {
  const flat: Record<string, string> = {};
  const entries = search instanceof URLSearchParams ? search.entries() : Object.entries(search);
  for (const [key, value] of entries) {
    const v = Array.isArray(value) ? value[0] : value;
    if (v !== undefined) flat[key] = v;
  }
  const months = flat.meses ? flat.meses.split(",").filter(Boolean) : [];
  const monthList = months.map(Number);
  const kids = flat.criancas ? flat.criancas.split(",").filter(Boolean) : [];
  const kidAges = kids.map(Number);
  const budget = flat.orcamento === undefined ? undefined : Number(flat.orcamento);
  return {
    destino: oneOf(flat.destino, ["auto", ...DESTINATION_IDS] as const, "florianopolis"),
    rec: flat.rec === "1",
    com: (DESTINATION_IDS as readonly string[]).includes(flat.com ?? "") ? (flat.com as DestinationId) : undefined,
    de: normalizeOriginId(flat.de),
    adultos: int(flat.adultos, int(flat.idosos, 0, 12, 0) > 0 ? 0 : 1, 12, 2),
    criancas: kids.length <= 10 && kidAges.every((a) => Number.isInteger(a) && a >= 0 && a <= 17) ? kidAges : [],
    idosos: int(flat.idosos, 0, 12, 0),
    pet: flat.pet === "1",
    mobilidade: flat.mobilidade === "1",
    dias: int(flat.dias, 1, 15, 4),
    mes: int(flat.mes, 1, 12, 1),
    meses: months.length <= 12 && monthList.every((m) => Number.isInteger(m) && m >= 1 && m <= 12) ? monthList : [],
    feriado: flat.feriado === "1",
    sol: flat.sol === "1",
    gest: flat.gest === "1",
    inicio: flat.inicio !== undefined && /^\d{4}-\d{2}-\d{2}$/.test(flat.inicio) ? flat.inicio : undefined,
    hosp: flat.hosp !== undefined && /^[a-z0-9-]+$/.test(flat.hosp) ? flat.hosp : undefined,
    chega: flat.chega !== undefined && /^([01]\d|2[0-3]):[0-5]\d$/.test(flat.chega) ? flat.chega : undefined,
    parte: flat.parte !== undefined && /^([01]\d|2[0-3]):[0-5]\d$/.test(flat.parte) ? flat.parte : undefined,
    orcamento: budget !== undefined && Number.isInteger(budget) && budget >= 100 && budget <= 1_000_000 ? budget : undefined,
    categoria: choice(flat.categoria, CATEGORIES),
    chegada: choice(flat.chegada, ARRIVAL),
    ida: choice(flat.ida, OUTBOUND_TIMES),
    volta: choice(flat.volta, RETURN_TIMES),
    lugares: list(flat.lugares, INTERESTS, 3),
    ritmo: choice(flat.ritmo, PACES),
    horario: choice(flat.horario, CHRONOTYPES),
    comida: list(flat.comida, FOOD_STYLES, 4),
    restricoes: list(flat.restricoes, DIETARY, 4),
    cozinha: list(flat.cozinha, CUISINES, 3),
    semcozinha: list(flat.semcozinha, CUISINES, 2),
    noite: list(flat.noite, NIGHTS, 3),
    locomocao: choice(flat.locomocao, LOCAL_TRANSPORT),
    badalado: choice(flat.badalado, CROWD),
    gratis: choice(flat.gratis, FREE_FIRST),
    trilha: choice(flat.trilha, TRAIL_LEVELS),
    dirigir: choice(flat.dirigir, NIGHT_DRIVE),
    soneca: choice(flat.soneca, YES),
    folga: choice(flat.folga, LIGHT_DAY),
    conhece: choice(flat.conhece, KNOWS),
    ocasiao: choice(flat.ocasiao, OCCASIONS),
    evitar: list(flat.evitar, DEALBREAKERS, 7),
    inclui: list(flat.inclui, INCLUDES, 3),
    quero: slugs(flat.quero, MAX_REQUESTS),
    cidades: slugs(flat.cidades, 3),
    lang: oneOf(flat.lang, LANGS, "pt"),
  };
}
