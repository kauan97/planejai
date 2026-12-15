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
export const EVENTS = ["inicio", "quiz", "sugestoes", "escolha", "roteiro", "pdf", "compartilhar", "reserva", "dica", "dia-leve", "ritmo-normal", "guia"] as const;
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
export function track(event: TrackEvent, destino?: string, once?: string, detail?: string): void {
  if (typeof window === "undefined" || !navigator.sendBeacon || isInternal()) return;
  const key = `${event}:${once ?? Math.random()}`;
  if (sent.has(key)) return;
  sent.add(key);
  let via = "";
  try {
    via = sessionStorage.getItem(VIA_KEY) ?? "";
  } catch {}
  const body = JSON.stringify({ e: event, destino: destino ?? "", via, ...(detail ? { d: detail } : {}) });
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
