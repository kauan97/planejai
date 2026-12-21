/**
 * Anonymous funnel counter (03/12/2026): one beacon per step to /api/evento, which only adds 1 to a daily
 * count (event × destination × where the visit came from). No cookie, no id, nothing about the person.
 * Where the visit came from (`via`) is kept for the tab by the inline script in RootDocument.
 */
/**
 * "dia-leve": a trip shown with a lighter day; "ritmo-normal": the person undid it (06/12/2026, product-critic:
 * if more than 30% undo it, the lighter day starts at 5 days instead of 4).
 * "quiz" (each question shown, its number in the detail), "sugestoes" (the versions were shown) and "escolha" (one was
 * opened, its position in the detail), since 13/12/2026: where people leave between the form and the itinerary.
 */
export const EVENTS = ["inicio", "quiz", "sugestoes", "escolha", "roteiro", "pdf", "pdf-app", "compartilhar", "reserva", "dica", "dia-leve", "ritmo-normal", "guia", "salvar", "negocio"] as const;
export type TrackEvent = (typeof EVENTS)[number];

/** sessionStorage key written by VIA_SCRIPT (RootDocument) on landing. */
export const VIA_KEY = "planejai:via";

/** localStorage key set by INTERNAL_SCRIPT (RootDocument) with `?interno=1`: the tech lead's own devices. */
export const INTERNAL_KEY = "planejai:interno";

/** True on a device marked internal: nothing is counted in D1 (funnel, reports, ratings, guide votes). */
export function isInternal(): boolean {
  try {
    return typeof window !== "undefined" && localStorage.getItem(INTERNAL_KEY) === "1";
  } catch {
    return false;
  }
}

/** Steps already counted in this tab (one "roteiro" per trip, not one per swap). */
const sent = new Set<string>();

/**
 * `detail`: for "reserva", what was clicked, as "<tipo>-<programa>" (e.g. "hospedagem-booking"); for "roteiro", the
 * time bucket from the form (timeToItinerary); for "quiz", "pergunta-<n>"; for "escolha", "versao-<n>". Never about the person.
 */
export function track(event: TrackEvent, destino?: string, once?: string, detail?: string, extra?: Record<string, unknown>): void {
  if (typeof window === "undefined" || !navigator.sendBeacon || isInternal()) return;
  const key = `${event}:${once ?? Math.random()}`;
  if (sent.has(key)) return;
  sent.add(key);
  let via = "";
  try {
    via = sessionStorage.getItem(VIA_KEY) ?? "";
  } catch {}
  const body = JSON.stringify({ e: event, destino: destino ?? "", via, ...(detail ? { d: detail } : {}), ...tripFields(event), ...extra });
  try {
    navigator.sendBeacon("/api/evento", new Blob([body], { type: "text/plain" }));
  } catch {}
}

/** sessionStorage key: when the form was opened in this tab (ms), for the time to the itinerary. */
const START_KEY = "planejai:inicio-em";

/** The form was opened: start the clock once per tab. */
export function markStart(): void {
  try {
    if (!sessionStorage.getItem(START_KEY)) sessionStorage.setItem(START_KEY, String(Date.now()));
  } catch {}
}

/**
 * Time from the form to the first itinerary, as a coarse bucket ("tempo-1-2" = 1 to 2 minutes; the promise is
 * under 2 minutes). Read once: the clock stops at the first itinerary. Null for shared links (no form).
 */
export function timeToItinerary(): string | null {
  try {
    const start = Number(sessionStorage.getItem(START_KEY));
    if (!start) return null;
    sessionStorage.removeItem(START_KEY);
    const min = (Date.now() - start) / 60000;
    return min < 1 ? "tempo-0-1" : min < 2 ? "tempo-1-2" : min < 5 ? "tempo-2-5" : "tempo-5-mais";
  } catch {
    return null;
  }
}

/** "Este lugar fechou ou está errado?" (06/12/2026): one anonymous count per tap, reviewed by hand. */
export function reportPlace(destino: string, place: string, kind: "closed" | "hours" | "location" | "wrong"): void {
  if (typeof window === "undefined" || !navigator.sendBeacon || isInternal()) return;
  const key = `report:${place}:${kind}`;
  if (sent.has(key)) return;
  sent.add(key);
  try {
    navigator.sendBeacon("/api/reporte", new Blob([JSON.stringify({ destino, place, kind })], { type: "text/plain" }));
  } catch {}
}

/**
 * Per-itinerary metrics (admin panel, 18/12/2026; migrations/0009_metrics.sql `trips`). Each itinerary of this tab
 * (destination × days) gets a random id, kept in sessionStorage; the actions after it (PDF, share, save, booking
 * click) carry that id. The summary is a whitelist: never `gest`, ages, cuisine or diet (track.test.ts).
 */
const TRIPS_KEY = "planejai:roteiros";
let currentTrip: { rid: string; places: string[] } | null = null;

/** The id of the itinerary on screen, for the rating box (FeedbackBox). */
export const currentTripId = (): string | null => currentTrip?.rid ?? null;

function tripFields(event: TrackEvent): Record<string, unknown> {
  if (!currentTrip || !["pdf", "compartilhar", "salvar", "reserva"].includes(event)) return {};
  return { rid: currentTrip.rid, ...(event === "pdf" ? { p: currentTrip.places } : {}) };
}

function tripId(key: string): string {
  const fresh = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");
  try {
    const map = JSON.parse(sessionStorage.getItem(TRIPS_KEY) ?? "{}") as Record<string, string>;
    if (!map[key]) {
      map[key] = fresh();
      sessionStorage.setItem(TRIPS_KEY, JSON.stringify(map));
    }
    return map[key]!;
  } catch {
    return fresh();
  }
}

/** IBGE state code (first 2 digits of a municipality id) → state; "ext-…" origins are abroad. */
const UF: Record<string, string> = {
  "11": "ro", "12": "ac", "13": "am", "14": "rr", "15": "pa", "16": "ap", "17": "to", "21": "ma", "22": "pi", "23": "ce", "24": "rn", "25": "pb",
  "26": "pe", "27": "al", "28": "se", "29": "ba", "31": "mg", "32": "es", "33": "rj", "35": "sp", "41": "pr", "42": "sc", "43": "rs", "50": "ms",
  "51": "mt", "52": "go", "53": "df",
};

export type ItineraryFacts = {
  destino: string;
  dias: number;
  versao: number;
  mes?: number;
  adultos?: number;
  criancas?: number;
  categoria?: string;
  ocasiao?: string;
  orcamento?: number;
  origem?: string;
  places: string[];
};

/** The only fields of an itinerary that leave the browser for the admin metrics. */
export function tripSummary(f: ItineraryFacts): Record<string, unknown> {
  const band = f.orcamento === undefined ? undefined : f.orcamento <= 2000 ? "ate-2k" : f.orcamento <= 5000 ? "2-5k" : f.orcamento <= 10000 ? "5-10k" : "10k-mais";
  const uf = f.origem?.startsWith("ext-") ? "ex" : f.origem ? UF[f.origem.slice(0, 2)] : undefined;
  const out: Record<string, unknown> = { dias: f.dias, versao: f.versao, mes: f.mes, adultos: f.adultos, criancas: f.criancas, categoria: f.categoria, ocasiao: f.ocasiao, orcamento: band, uf };
  for (const k of Object.keys(out)) if (out[k] === undefined || out[k] === "any" || out[k] === "unknown") delete out[k];
  return out;
}

/** "roteiro" with the itinerary id, the summary and its places (the ranking). Once per trip and version in the tab. */
export function trackItinerary(f: ItineraryFacts, detail?: string): void {
  if (typeof window === "undefined" || isInternal()) return;
  const rid = tripId(`${f.destino}:${f.dias}`);
  currentTrip = { rid, places: f.places.slice(0, 80) };
  track("roteiro", f.destino, `${f.destino}:${f.dias}:${f.versao}`, detail, { rid, t: tripSummary(f), p: currentTrip.places });
}
