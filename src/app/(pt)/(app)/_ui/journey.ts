/**
 * Journey history (tech lead, 24/12/2026; docs/desenho-d1-gravacao.md): what one anonymous visitor did, in order,
 * for the admin to check the navigation. Events wait in a queue and leave in one beacon every FLUSH_MS and when the
 * page hides. Nothing on an internal device (`?interno=1`) or on the business's own link (`via=negocio`).
 * What may leave: the page and its query (the answers; `gest` is dropped here and again on the server), the visible
 * label of what was tapped (never what was typed), days seen and read to the end, the sight of a tapped ticket, swaps and the itinerary on screen as place names.
 */
import { currentTripId, isInternal, trackHooks, UNCOUNTED_VIA, VIA_KEY, visitorId, type TrackEvent } from "./track";

export const JOURNEY_KINDS = ["pagina", "clique", "dia", "troca", "edicao", "roteiro", "marco", "leu", "fim", "ingresso"] as const;
export type JourneyKind = (typeof JOURNEY_KINDS)[number];
export type JourneyEvent = { k: JourneyKind; i: string; d?: string; q?: string; s?: string; p?: string; rid?: string; t: number };

const FLUSH_MS = 8_000;
/** A tab that runs away (a stuck loop) stops sending. */
export const TAB_MAX = 400;
/** Keys never sent, whatever the page: pregnancy is sensitive (CLAUDE.md) and the rest is noise. */
export const DROP_KEYS = ["gest", "interno", "lang", "passe"];
/** Pregnancy in any visible text (the "🤰 Gestante" chip, the trip tags): never recorded (audit, 24/12/2026). */
export const SENSITIVE_TEXT = /gestant|gr[aá]vid|gravidez|embaraz|pregnan|🤰/i;

/** The query without the keys that never leave. */
export function cleanQuery(search: string): string {
  const q = new URLSearchParams(search);
  for (const k of DROP_KEYS) q.delete(k);
  return q.toString().slice(0, 2000);
}

/** The page's query with the channel of the visit when the URL does not carry it: Métricas compares who starts and who arrives by channel. */
export function withChannel(search: string): string {
  const q = new URLSearchParams(search);
  if (q.has("via")) return search;
  try {
    const via = sessionStorage.getItem(VIA_KEY);
    if (!via) return search;
    q.set("via", via);
  } catch {
    return search;
  }
  return q.toString();
}

let queue: JourneyEvent[] = [];
/** The queue is mirrored in the tab: a full page load (or a beacon lost while unloading) sends it on the next page. */
const QUEUE_KEY = "planejai:jornada-fila";
const save = () => {
  try {
    if (queue.length) sessionStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
    else sessionStorage.removeItem(QUEUE_KEY);
  } catch {}
};
let sentInTab = 0;
let timer: ReturnType<typeof setInterval> | null = null;
let tab: string | null = null;

function tabId(): string {
  if (tab) return tab;
  try {
    tab = sessionStorage.getItem("planejai:aba");
    if (!tab || !/^[a-z0-9]{12}$/.test(tab)) {
      tab = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");
      sessionStorage.setItem("planejai:aba", tab);
    }
  } catch {
    tab = "semsessao000";
  }
  return tab;
}

function off(): boolean {
  if (typeof window === "undefined" || !navigator.sendBeacon || isInternal()) return true;
  try {
    return sessionStorage.getItem(VIA_KEY) === UNCOUNTED_VIA;
  } catch {
    return false;
  }
}

/** `unloading`: the page is going away, so the batch also stays in the tab for the next page (the server drops repeats). */
export function flushJourney(unloading = false): void {
  if (!queue.length || off()) return void ((queue = []), save());
  const v = visitorId();
  if (!v) return void ((queue = []), save());
  const now = Date.now();
  const batch = queue.splice(0, 60);
  const ev = batch.map(({ t, ...e }) => ({ ...e, a: Math.max(0, now - t) }));
  let ok = false;
  try {
    ok = navigator.sendBeacon("/api/jornada", new Blob([JSON.stringify({ v, tab: tabId(), ev })], { type: "text/plain" }));
  } catch {}
  if (!ok || unloading) queue.unshift(...batch);
  save();
  if (ok && !unloading && queue.length) flushJourney();
}

function start(): void {
  if (timer) return;
  try {
    const left = JSON.parse(sessionStorage.getItem(QUEUE_KEY) ?? "[]") as JourneyEvent[];
    if (Array.isArray(left) && left.length) queue.unshift(...left.filter((e) => e && typeof e.t === "number" && Date.now() - e.t < 6 * 3600_000).slice(-120));
  } catch {}
  timer = setInterval(() => flushJourney(), FLUSH_MS);
  addEventListener("pagehide", () => flushJourney(true));
  document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && flushJourney(true));
}

export function journey(k: JourneyKind, fields: Omit<JourneyEvent, "k" | "t" | "i"> = {}): void {
  if (off() || sentInTab >= TAB_MAX) return;
  sentInTab++;
  const rid = fields.rid ?? currentTripId() ?? undefined;
  start();
  queue.push({ k, i: Math.random().toString(36).slice(2, 10), p: location.pathname, ...fields, ...(rid ? { rid } : {}), t: Date.now() });
  save();
}

/** Funnel events worth a line of their own (the PDF really opened, a booking click with its program). */
const MARKS: ReadonlySet<TrackEvent> = new Set(["sugestoes", "escolha", "pdf", "pdf-app", "compartilhar", "salvar", "reserva", "whatsapp", "personalizar", "dia-leve", "ritmo-normal", "dica", "guia", "abrir-chrome", "copiar-link"]);
trackHooks.push((event, detail) => {
  if (MARKS.has(event)) journey("marco", { d: detail ? `${event}:${detail}` : event });
});

/** The visible label of a tap: the button, link or summary text (or its aria-label), never a field's value. */
export function tapLabel(target: Element | null): string | null {
  const el = target?.closest("button, a, summary, [role=button], [role=tab], label");
  if (!el || el.closest("[data-jornada=nao]")) return null;
  if (el.tagName === "LABEL" && el.querySelector("input[type=text], input[type=search], textarea")) return null;
  const text = (el.getAttribute("aria-label") || (el as HTMLElement).innerText || el.getAttribute("title") || "").replace(/\s+/g, " ").trim();
  return text && !SENSITIVE_TEXT.test(text) ? text.slice(0, 120) : null;
}
