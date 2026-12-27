/**
 * The one shape of a shared itinerary query (06/12/2026, tech lead: shared links came out with the
 * parameters in different orders, and Floripa's had no `destino` at all because it is the default, so the
 * short-link API refused them and Floripa never got a short link).
 *
 * - `destino` always explicit (a shared link must not depend on which city is the default today);
 * - trip keys in the order of DEFAULTS, then the itinerary state (versao, fixo…) alphabetically;
 * - `ver=1` and, when given, `via` last;
 * - this device's keys (salva, passe) and campaign tags (utm_*) dropped.
 * The same itinerary therefore always gives the same query, and the same short-link code.
 * Zod-free: used by the browser (share, copy, QR) and by the Worker (POST /api/link).
 */
import { DEFAULTS } from "./query";

const TRIP_ORDER = Object.keys(DEFAULTS).filter((k) => k !== "lang");
const DROP = new Set(["salva", "via", "ver", "lang", "passe"]);

export function shareQuery(search: string | URLSearchParams, via?: string): string {
  const input = new URLSearchParams(search);
  if (!input.get("destino")) input.set("destino", DEFAULTS.destino);
  const keys = [...new Set(input.keys())].filter((k) => !DROP.has(k) && !k.startsWith("utm_"));
  const rank = (k: string) => {
    const i = TRIP_ORDER.indexOf(k);
    return i === -1 ? TRIP_ORDER.length : i;
  };
  keys.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b, "en"));
  const out = new URLSearchParams();
  for (const k of keys) for (const v of input.getAll(k)) out.append(k, v);
  out.set("ver", "1");
  if (via) out.set("via", via);
  return out.toString();
}
