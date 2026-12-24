/**
 * Anonymous funnel counter (03/12/2026): one beacon per step to /api/evento, which only adds 1 to a daily
 * count (event × destination × where the visit came from). No cookie and nothing about the person; the only id that
 * outlives the tab is the 30-day visitor code (visitorId), sent with "inicio" and "roteiro" alone.
 * Where the visit came from (`via`) is kept for the tab by the inline script in RootDocument.
 */
/**
 * "dia-leve": a trip shown with a lighter day; "ritmo-normal": the person undid it (06/12/2026, product-critic:
 * if more than 30% undo it, the lighter day starts at 5 days instead of 4).
 * "quiz" (each question shown, its number in the detail), "sugestoes" (the versions were shown) and "escolha" (one was
 * opened, its position in the detail), since 13/12/2026: where people leave between the form and the itinerary.
 * "whatsapp" (23/12/2026): a tap on the contact button, where it was in the detail (CONTACT_PLACES).
 * "personalizar" (24/12/2026): Personalizar was opened on an itinerary; the first time stamps trips.personalized_at.
 * "ig" (24/12/2026): the /ig page was opened (ig/open-script.ts), with where the tab came from: stories and comments.
 */
export const EVENTS = ["inicio", "quiz", "sugestoes", "escolha", "roteiro", "pdf", "pdf-app", "compartilhar", "reserva", "dica", "dia-leve", "ritmo-normal", "guia", "salvar", "negocio", "whatsapp", "personalizar", "ig", "cadastrada"] as const;
export type TrackEvent = (typeof EVENTS)[number];

/** sessionStorage key: the last guide or place page opened in this tab (GuideReads), sent with "roteiro" (23/12/2026). */
export const GUIDE_ORIGIN_KEY = "planejai:guia-origem";

/** sessionStorage key written by VIA_SCRIPT (RootDocument) on landing. */
export const VIA_KEY = "planejai:via";

/** localStorage key set by INTERNAL_SCRIPT (RootDocument) with `?interno=1`: the tech lead's own devices. */
export const INTERNAL_KEY = "planejai:interno";
/** Visits that never count (23/12/2026): `via=negocio` is the itinerary link sent to an approved business by e-mail. */
export const UNCOUNTED_VIA = "negocio";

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
/** Listeners of every counted event (journey.ts adds the journey history without track importing it). */
export const trackHooks: ((event: TrackEvent, detail?: string) => void)[] = [];

export function track(event: TrackEvent, destino?: string, once?: string, detail?: string, extra?: Record<string, unknown>): void {
  if (typeof window === "undefined" || !navigator.sendBeacon || isInternal()) return;
  const key = `${event}:${once ?? Math.random()}`;
  if (sent.has(key)) return;
  sent.add(key);
  let via = "";
  try {
    via = sessionStorage.getItem(VIA_KEY) ?? "";
  } catch {}
  if (via === UNCOUNTED_VIA) return;
  for (const hook of trackHooks) hook(event, detail);
  // The form start carries the visitor code too (23/12/2026): reach to the itinerary per person, not per form. The steps
  // after it (quiz, suggestions, choice, PDF, share) carry it with the seconds since the form: the funnel per person.
  const step = STEP_EVENTS.has(event);
  const v = event === "inicio" || step ? visitorId() : null;
  const secs = step ? secondsSinceForm() : null;
  const body = JSON.stringify({ e: event, destino: destino ?? "", via, ...(detail ? { d: detail } : {}), ...tripFields(event), ...(v ? { v } : {}), ...(secs !== null ? { s: secs } : {}), ...extra });
  try {
    navigator.sendBeacon("/api/evento", new Blob([body], { type: "text/plain" }));
  } catch {}
}

/** sessionStorage key: when the form was opened in this tab (ms), for the time to the itinerary. */
const START_KEY = "planejai:inicio-em";

/** sessionStorage key: when the form was first opened in this tab (ms), kept for the time of every step. */
const STEPS_START_KEY = "planejai:etapas-em";

/** Events that mark a step after the form (the server's stepOf decides which quiz details count). */
const STEP_EVENTS: ReadonlySet<TrackEvent> = new Set(["quiz", "sugestoes", "escolha", "pdf", "compartilhar"]);

/** The form was opened: start the clocks once per tab. */
export function markStart(): void {
  try {
    if (!sessionStorage.getItem(START_KEY)) sessionStorage.setItem(START_KEY, String(Date.now()));
    if (!sessionStorage.getItem(STEPS_START_KEY)) sessionStorage.setItem(STEPS_START_KEY, String(Date.now()));
  } catch {}
}

/** Whole seconds since the form was opened in this tab; null without a form (a shared link) or after 6 h. */
export function secondsSinceForm(now = Date.now()): number | null {
  try {
    const start = Number(sessionStorage.getItem(STEPS_START_KEY));
    if (!start || start > now) return null;
    const secs = Math.round((now - start) / 1000);
    return secs <= 6 * 3600 ? secs : null;
  } catch {
    return null;
  }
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
  if (!currentTrip || !["pdf", "compartilhar", "salvar", "reserva", "personalizar"].includes(event)) return {};
  return { rid: currentTrip.rid, ...(event === "pdf" ? { p: currentTrip.places } : {}) };
}

/** 12 random characters [a-z0-9], the shape of a trip id and of a visitor code (TRIP_ID on the server). */
const randomCode = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");

/**
 * Unique people in the admin metrics (23/12/2026, migrations/0017_trip_visitor.sql): a random code in localStorage,
 * replaced every VISITOR_DAYS, so one person's itineraries on this device group together without a lasting trail.
 * Sent with "inicio", the steps after it (STEP_EVENTS) and "roteiro". Null when storage is blocked (the trip then counts as its own person).
 */
export const VISITOR_KEY = "planejai:visitante";
export const VISITOR_DAYS = 30;

export function visitorId(now = Date.now()): string | null {
  try {
    const saved = JSON.parse(localStorage.getItem(VISITOR_KEY) ?? "null") as { id?: unknown; since?: unknown } | null;
    const fresh = saved && typeof saved.id === "string" && /^[a-z0-9]{12}$/.test(saved.id) && typeof saved.since === "number" && saved.since <= now && now - saved.since < VISITOR_DAYS * 86_400_000;
    if (fresh) return saved.id as string;
    const id = randomCode();
    localStorage.setItem(VISITOR_KEY, JSON.stringify({ id, since: now }));
    return id;
  } catch {
    return null;
  }
}

function tripId(key: string): string {
  const fresh = randomCode;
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
  const v = visitorId();
  let g: string | null = null;
  try {
    g = sessionStorage.getItem(GUIDE_ORIGIN_KEY);
  } catch {}
  const secs = secondsSinceForm();
  track("roteiro", f.destino, `${f.destino}:${f.dias}:${f.versao}`, detail, { rid, t: tripSummary(f), p: currentTrip.places, ...(v ? { v } : {}), ...(g ? { g } : {}), ...(secs !== null ? { s: secs } : {}) });
}
