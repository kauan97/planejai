/**
 * Anonymous funnel counter (03/12/2026): one beacon per step to /api/evento, which only adds 1 to a daily
 * count (event × destination × where the visit came from). No cookie, no id, nothing about the person.
 * Where the visit came from (`via`) is kept for the tab by the inline script in RootDocument.
 */
export const EVENTS = ["inicio", "roteiro", "pdf", "compartilhar", "reserva"] as const;
export type TrackEvent = (typeof EVENTS)[number];

/** sessionStorage key written by VIA_SCRIPT (RootDocument) on landing. */
export const VIA_KEY = "planejai:via";

/** Steps already counted in this tab (one "roteiro" per trip, not one per swap). */
const sent = new Set<string>();

export function track(event: TrackEvent, destino?: string, once?: string): void {
  if (typeof window === "undefined" || !navigator.sendBeacon) return;
  const key = `${event}:${once ?? Math.random()}`;
  if (sent.has(key)) return;
  sent.add(key);
  let via = "";
  try {
    via = sessionStorage.getItem(VIA_KEY) ?? "";
  } catch {}
  const body = JSON.stringify({ e: event, destino: destino ?? "", via });
  try {
    navigator.sendBeacon("/api/evento", new Blob([body], { type: "text/plain" }));
  } catch {}
}
