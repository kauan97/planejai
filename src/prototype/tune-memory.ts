/**
 * What the traveler marked in "Personalizar", kept on this device for a few hours (tech lead, 29/12/2026): going back
 * to the quiz, changing one answer and reaching a new itinerary must not lose it. The panel only rewrites the
 * itinerary's own address, so the earlier screens never knew. The address still wins: only what it leaves out is filled.
 * Zod-free and browser only; nothing here goes to the server. `gest` (sensitive) and the form's own fields stay out.
 */
import { decodeTrip } from "./trip";
import { tripQuery } from "./query";
import type { RawSearchParams, TripParams } from "./params";

const KEY = "planejai:tune";
/** Counted from the last change. */
export const TUNE_MEMORY_MS = 3 * 60 * 60 * 1000;

export const TUNE_MEMORY_KEYS = [
  "horario",
  "comida",
  "cozinha",
  "semcozinha",
  "locomocao",
  "badalado",
  "conhece",
  "evitar",
  "gratis",
  "trilha",
  "dirigir",
  "soneca",
  "folga",
  "ida",
  "volta",
  "inclui",
] as const satisfies readonly (keyof TripParams)[];
type TuneKey = (typeof TUNE_MEMORY_KEYS)[number];
type Values = Partial<Record<TuneKey, string>>;

const valuesOf = (trip: TripParams): Values => {
  const query = new URLSearchParams(tripQuery(trip));
  return Object.fromEntries(TUNE_MEMORY_KEYS.flatMap((key) => (query.has(key) ? [[key, query.get(key)!]] : [])));
};

/** The panel's answers as one string: tells a change in Personalizar from a swap or a new date. */
export const tuneSignature = (trip: TripParams): string => JSON.stringify(valuesOf(trip));

/** Everything back to "tanto faz" clears it: an undo must not come back later. */
export function rememberTune(trip: TripParams, now = Date.now()): void {
  const values = valuesOf(trip);
  try {
    if (Object.keys(values).length) localStorage.setItem(KEY, JSON.stringify({ at: now, values }));
    else localStorage.removeItem(KEY);
  } catch {
    // Storage blocked: the itinerary's address still has it all.
  }
}

function stored(now: number): Values {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as { at?: unknown; values?: unknown } | null;
    if (!saved || typeof saved.at !== "number" || !saved.values || typeof saved.values !== "object") return {};
    if (now - saved.at > TUNE_MEMORY_MS || saved.at > now) {
      localStorage.removeItem(KEY);
      return {};
    }
    const values = saved.values as Record<string, unknown>;
    return Object.fromEntries(TUNE_MEMORY_KEYS.flatMap((key) => (typeof values[key] === "string" ? [[key, values[key]]] : [])));
  } catch {
    return {};
  }
}

/** The quiz asked `key` again and the answer was "tanto faz": drops only that one, so `withTuneMemory` does not bring it back. */
export function forgetTune(key: keyof TripParams, trip: TripParams, now = Date.now()): void {
  const values = stored(now);
  if (!(key in values) || key in valuesOf(trip)) return;
  delete values[key as TuneKey];
  try {
    const { at } = JSON.parse(localStorage.getItem(KEY)!) as { at: number };
    if (Object.keys(values).length) localStorage.setItem(KEY, JSON.stringify({ at, values }));
    else localStorage.removeItem(KEY);
  } catch {
    // Storage blocked: nothing was kept either.
  }
}

/** Same conditions that make Personalizar show the question (tuneQuiz): an answer it would hide must not shape the trip. */
const APPLIES: Partial<Record<TuneKey, (t: TripParams) => boolean>> = {
  gratis: (t) => t.categoria === "economico" || t.categoria === "mochileiro" || t.orcamento !== undefined,
  dirigir: (t) => t.chegada === "own_car" || t.locomocao === "rental_car" || t.locomocao === "own_car",
  soneca: (t) => t.criancas.some((age) => age <= 5),
  folga: (t) => t.dias >= 4,
  ida: (t) => t.dias >= 2,
  volta: (t) => t.dias >= 2,
};
const list = (value: unknown) => String(value ?? "").split(",").filter(Boolean);

/** The address of a trip plus what was marked in Personalizar and is missing from it. */
export function withTuneMemory(raw: RawSearchParams, now = Date.now()): RawSearchParams {
  const values = stored(now);
  const missing = TUNE_MEMORY_KEYS.filter((key) => values[key] !== undefined && !raw[key]);
  if (!missing.length) return raw;
  const merged: RawSearchParams = { ...raw };
  for (const key of missing) merged[key] = values[key];
  // Liked in the address, skipped in the memory (or the other way round): the address wins.
  for (const [key, other] of [["cozinha", "semcozinha"], ["semcozinha", "cozinha"]] as const) {
    if (!missing.includes(key) || missing.includes(other)) continue;
    merged[key] = list(merged[key]).filter((kind) => !list(raw[other]).includes(kind)).join(",");
  }
  const trip = decodeTrip(merged);
  for (const key of missing) if (APPLIES[key]?.(trip) === false) delete merged[key];
  return merged;
}
