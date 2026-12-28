/**
 * Trip parameters as they live in the URL. The whole journey is stateless: the URL is the state,
 * the share link and (later) the itinerary cache key. Shared by server pages and client components,
 * so it must not import any data file.
 */
import { z } from "zod";
import { DESTINATION_IDS, type DestinationId } from "../data/destinations";
import { normalizeOriginId } from "./origins";
import { LANGS } from "../i18n/lang";

const csv = <T extends z.ZodTypeAny>(item: T, max = 20) =>
  z.preprocess((value) => (typeof value === "string" && value ? value.split(",").filter(Boolean) : []), z.array(item).max(max));

const int = (min: number, max: number, fallback: number) =>
  z.coerce.number().int().min(min).max(max).catch(fallback);

const ANY = "any";
const UNKNOWN = "unknown";
const withChoice = <T extends readonly [string, ...string[]]>(values: T) =>
  z.enum([...values, ANY, UNKNOWN] as [string, ...string[]]).catch(ANY) as unknown as z.ZodType<T[number] | typeof ANY | typeof UNKNOWN>;

import { ARRIVAL, CATEGORIES, CHRONOTYPES, CROWD, CUISINES, DEALBREAKERS, DIETARY, FOOD_STYLES, FREE_FIRST, INTERESTS, KNOWS, LOCAL_TRANSPORT, NIGHT_DRIVE, NIGHTS, OCCASIONS, PACES, INCLUDES, TRAIL_LEVELS, YES, LIGHT_DAY, OUTBOUND_TIMES, RETURN_TIMES } from "./trip";

// Constants and helpers live in trip.ts (no zod, safe for the browser); re-exported for server code.
export * from "./trip";

export const TripParams = z.object({
  /** Destination id (see src/data/destinations.ts), or "auto" = "Me recomende" (recommend.ts). */
  destino: z.enum(["auto", ...DESTINATION_IDS] as [DestinationId | "auto", ...(DestinationId | "auto")[]]).catch("florianopolis"),
  /**
   * "Me recomende" already answered (13/12/2026, choose-destination.ts): `destino` is the city we picked, once, at
   * "Montando". It only says who chose it, so edits in the itinerary never change the city.
   */
  rec: z.enum(["1", "0"]).catch("0").transform((v) => v === "1"),
  /**
   * Restaurants drawn among almost equal ones (13/12/2026). Set at "Montando" for new trips; links and saved trips
   * without it, and the guides, keep the itinerary they always had.
   */
  /** Combined trip (stage A, 05/12/2026): the second city; the engine decides the order and the nights (combo.ts). */
  com: z.enum(DESTINATION_IDS as unknown as [DestinationId, ...DestinationId[]]).optional().catch(undefined),
  /** Origin city id (see cities.ts); geolocation picks the nearest one. */
  /** IBGE code or ext-<slug>; old slugs map to codes (links already shared). Existence is checked by the engine. */
  de: z.string().optional().catch(undefined).transform(normalizeOriginId),
  /** 0 only when a senior travels (27/12/2026): "casal de idosos" is 2 seniors, not 2 adults plus 2 seniors. See parseTrip. */
  adultos: int(0, 12, 2),
  /** Children ages, e.g. "6,9". */
  criancas: csv(z.coerce.number().int().min(0).max(17), 10).catch([]),
  idosos: int(0, 12, 0),
  pet: z.enum(["1", "0"]).catch("0").transform((v) => v === "1"),
  mobilidade: z.enum(["1", "0"]).catch("0").transform((v) => v === "1"),
  dias: int(1, 15, 4),
  /** Travel month (1-12). Fixed dates set it too. */
  mes: int(1, 12, 1),
  /**
   * When the traveler can go (07/12/2026): a window of months ("1º semestre" = 1..6). Empty = only `mes`. Without
   * `inicio`, the engine picks the period inside the window (dates.ts candidatePeriods) and `mes` follows it.
   */
  meses: csv(z.coerce.number().int().min(1).max(12), 12).catch([]),
  /** Only on a long weekend ("feriado prolongado"). */
  feriado: z.enum(["1", "0"]).catch("0").transform((v) => v === "1"),
  /** "De preferência dias ensolarados": the historical rain weighs more when picking the dates (never a promise). */
  sol: z.enum(["1", "0"]).catch("0").transform((v) => v === "1"),
  /**
   * Pregnant traveler (07/12/2026, tech lead): a calmer trip, no long trail, boat, dirt road or automatic tasting.
   * Sensitive data (LGPD): it lives only in the URL and the device, never in /api/evento, the D1 or short links.
   */
  gest: z.enum(["1", "0"]).catch("0").transform((v) => v === "1"),
  /** Optional fixed start date (YYYY-MM-DD). */
  inicio: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().catch(undefined),
  /** "Já tenho reserva": the traveler's own lodging (an OSM lodging id of the destination). It becomes the base. */
  hosp: z.string().regex(/^[a-z0-9-]+$/).optional().catch(undefined),
  /** Arrival time on day 1 and departure time on the last day ("14:30"), from the traveler's tickets. */
  chega: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional().catch(undefined),
  parte: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional().catch(undefined),
  /** Total budget in BRL; absent = "não sei". */
  orcamento: z.coerce.number().int().min(100).max(1_000_000).optional().catch(undefined),
  categoria: withChoice(CATEGORIES),
  chegada: withChoice(ARRIVAL),
  /** "Ida e volta" (08/12/2026): leave home / leave the destination by period; `chega`/`parte` win over them. */
  ida: withChoice(OUTBOUND_TIMES),
  volta: withChoice(RETURN_TIMES),
  // Quiz
  lugares: csv(z.enum(INTERESTS), 3).catch([]),
  ritmo: withChoice(PACES),
  horario: withChoice(CHRONOTYPES),
  comida: csv(z.enum(FOOD_STYLES), 4).catch([]),
  restricoes: csv(z.enum(DIETARY), 4).catch([]),
  /** "Personalizar → O que vocês gostam de comer" (09/12/2026): kinds of food to favor at dinner, and to skip. */
  cozinha: csv(z.enum(CUISINES), 3).catch([]),
  semcozinha: csv(z.enum(CUISINES), 2).catch([]),
  noite: csv(z.enum(NIGHTS), 3).catch([]),
  locomocao: withChoice(LOCAL_TRANSPORT),
  badalado: withChoice(CROWD),
  conhece: withChoice(KNOWS),
  ocasiao: withChoice(OCCASIONS),
  evitar: csv(z.enum(DEALBREAKERS), 7).catch([]),
  /** "Personalizar" (04/12/2026), each shown only when it applies: free places first, trail level, no driving after dark, nap window for small kids, one lighter day. */
  gratis: withChoice(FREE_FIRST),
  trilha: withChoice(TRAIL_LEVELS),
  dirigir: withChoice(NIGHT_DRIVE),
  soneca: withChoice(YES),
  folga: withChoice(LIGHT_DAY),
  /** "Personalizar → Incluir" (07/12/2026): experiences to fit in (brewery, colonial café, winery), when the city has them. */
  inclui: csv(z.enum(INCLUDES), 3).catch([]),
  /** "Não quero perder": places (or `bairro-<id>` strolls) the itinerary is built around. */
  quero: csv(z.string().regex(/^[a-z0-9-]+$/), 8).catch([]),
  /** Towns of the destination named in "Conte a viagem" ("Blumenau e Pomerode", "Penha"): each gets a day (`townId`). */
  cidades: csv(z.string().regex(/^[a-z0-9-]+$/), 3).catch([]),
  /**
   * Language of the texts the engine writes (reasons, tips, labels). The route decides it (/es/...):
   * screens set it after decoding, and tripQuery never writes it to the URL.
   */
  lang: z.enum(LANGS).catch("pt"),
});
export type TripParams = z.infer<typeof TripParams>;

export type RawSearchParams = Record<string, string | string[] | undefined>;

export function parseTrip(search: RawSearchParams | URLSearchParams): TripParams {
  const flat: Record<string, string> = {};
  const entries = search instanceof URLSearchParams ? search.entries() : Object.entries(search);
  for (const [key, value] of entries) {
    const v = Array.isArray(value) ? value[0] : value;
    if (v !== undefined) flat[key] = v;
  }
  const trip = TripParams.parse(flat);
  return trip.adultos === 0 && trip.idosos === 0 ? { ...trip, adultos: 2 } : trip;
}

