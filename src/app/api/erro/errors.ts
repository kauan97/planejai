import { fromThisSite } from "../evento/event";
import { DEVICES, pageOf, type Device } from "../vitais/vitals";

/**
 * Errors in the visitor's browser (31/12/2026, docs/desenho-d1-gravacao.md section 6): a daily count per page type,
 * device, kind and cleaned message (migration 0035). The message is the only free text, so it is cleaned here: a browser
 * message can quote what the page was reading (an address with `gest=1`, a saved trip), and none of that may be stored.
 */
export const ERROR_KINDS = ["js", "promessa", "rede", "arquivo", "tela"] as const;
export type ErrorKind = (typeof ERROR_KINDS)[number];

/** Errors counted per day, all together: a broken deploy (or someone playing) never eats the D1 quota. */
export const DAILY_CEILING = 1000;
export const KEEP_DAYS = 90;
const MAX_MESSAGE = 160;
export const OMITTED = "(mensagem omitida)";

/** Known noise: nothing broke for the person, or it is not our code. */
const NOISE = /^(uncaught )?script error\.?$|ResizeObserver loop|webkit\.messageHandlers|AbortError|the operation was aborted|-extension:\/\/|__gCrWeb|instantSearchSDK|_AutofillCallbackHandler|Java object is gone|Java bridge/i;

/** The message without anything that could tell the person or the trip, or null when nothing useful is left. */
export function cleanMessage(raw: string): string | null {
  if (NOISE.test(raw.trim())) return null;
  // The whole message goes, not only the word: around it there may be the rest of the itinerary's address.
  if (/\bgest(\b|ante|a[çc])/i.test(raw)) return OMITTED;
  // A JSON error quotes the data it was reading (a saved trip): only its start stays.
  const said = /JSON/i.test(raw) ? raw.replace(/["'`“{[][^]*$/, "(texto)") : raw;
  const text = said
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/\b[a-z][a-z0-9+.-]*:\/\/[^\s"'`)]+/gi, "(url)")
    .replace(/[^\s"'`(]*[?&][\w-]+=[^\s"'`)]*/g, "(url)")
    .replace(/[^\s@"'`(]+@[^\s@"'`)]+/g, "(email)")
    // Quoted text stays only when it is a name from the code ('map', "x.y"); a trip's data or the person's text goes.
    .replace(/"[^"]*"|'[^']*'|`[^`]*`|“[^”]*”/g, (q) => (/^[\w$.]{1,40}$/.test(q.slice(1, -1)) ? q : "(texto)"))
    .replace(/[{[][^}\]]*[}\]]/g, "(dados)")
    .replace(/\/[^\s"'`):]*\/[^\s"'`):]*/g, "(caminho)")
    .replace(/\d{4,}/g, "#")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_MESSAGE)
    .trim();
  return text || null;
}

const SCREENS = new Set(["sugestoes", "viagens", "privacidade", "creditos", "ig", "cadastre-seu-negocio"]);

/** Screen type, never the address: a short link's code or an unknown path becomes "roteiro" or "outra". */
export function screenOf(path: string): string {
  const parts = path.split("?")[0]!.split("/").filter(Boolean);
  const es = parts[0] === "es";
  if (es) parts.shift();
  const page = SCREENS.has(parts[0] ?? "") ? parts[0]! : pageOf(path);
  return es ? `es/${page}` : page;
}

export type SiteError = { kind: ErrorKind; message: string; page: string; device: Device };

export function readError(body: unknown, headers: Headers, siteHost: string): SiteError | null {
  // sendBeacon always sends the origin: without it, it is a script filling the daily ceiling.
  if (!headers.get("origin") || !fromThisSite(headers, siteHost)) return null;
  if (!body || typeof body !== "object") return null;
  const { k, m, p, d } = body as Record<string, unknown>;
  if (!ERROR_KINDS.includes(k as ErrorKind) || !DEVICES.includes(d as Device)) return null;
  if (typeof p !== "string" || !p.startsWith("/") || p.startsWith("/admin") || p.length > 300) return null;
  if (typeof m !== "string" || m.length > 400) return null;
  const message = cleanMessage(m);
  return message ? { kind: k as ErrorKind, message, page: screenOf(p), device: d as Device } : null;
}

/** Binds: day, page, device, kind, message. The ceiling is in the statement: past it, nothing is written. */
export const ERROR_UPSERT = `INSERT INTO site_errors (day, page, device, kind, message, n)
SELECT ?1, ?2, ?3, ?4, ?5, 1 WHERE (SELECT COALESCE(SUM(n), 0) FROM site_errors WHERE day = ?1) < ${DAILY_CEILING}
ON CONFLICT (day, page, device, kind, message) DO UPDATE SET n = n + 1`;

/** Run on every write: errors are few, and a promise about time should not depend on luck. */
export const ERROR_PRUNE = `DELETE FROM site_errors WHERE day < date('now', '-${KEEP_DAYS} days')`;
