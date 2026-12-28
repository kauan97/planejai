/**
 * Zod-free URL encoding of TripParams, safe to ship to the browser (keeps zod out of the client
 * bundle). DEFAULTS must equal `TripParams.parse({})`; a test enforces it.
 */
import type { TripParams } from "./params";

export const DEFAULTS: TripParams = {
  destino: "florianopolis",
  rec: false,
  com: undefined,
  de: "3550308",
  adultos: 2,
  criancas: [],
  idosos: 0,
  pet: false,
  mobilidade: false,
  dias: 4,
  mes: 1,
  meses: [],
  feriado: false,
  sol: false,
  gest: false,
  inicio: undefined,
  hosp: undefined,
  chega: undefined,
  parte: undefined,
  orcamento: undefined,
  categoria: "any",
  chegada: "any",
  ida: "any",
  volta: "any",
  lugares: [],
  ritmo: "any",
  horario: "any",
  comida: [],
  restricoes: [],
  cozinha: [],
  semcozinha: [],
  noite: [],
  locomocao: "any",
  badalado: "any",
  conhece: "any",
  ocasiao: "any",
  evitar: [],
  gratis: "any",
  trilha: "any",
  dirigir: "any",
  soneca: "any",
  folga: "any",
  inclui: [],
  quero: [],
  cidades: [],
  lang: "pt",
};

const encode = (value: unknown): string =>
  Array.isArray(value)
    ? [...value].map(String).sort((a, b) => a.localeCompare(b, "en", { numeric: true })).join(",") : typeof value === "boolean" ? (value ? "1" : "0") : value === undefined ? "" : String(value);

/** Canonical query string: fixed key order, sorted lists, defaults omitted. */
export function tripQuery(trip: TripParams, extra: Record<string, string | undefined> = {}): string {
  const params = new URLSearchParams();
  for (const key of Object.keys(DEFAULTS) as (keyof TripParams)[]) {
    // The language comes from the route (/es/...), so the same query works in both languages.
    if (key === "lang") continue;
    const encoded = encode(trip[key]);
    if (encoded === "" || encoded === encode(DEFAULTS[key])) continue;
    params.set(key, encoded);
  }
  for (const [key, value] of Object.entries(extra)) if (value) params.set(key, value);
  return params.toString();
}
