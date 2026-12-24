import { fromThisSite } from "../evento/event";
import { shareQuery } from "@/prototype/share-query";

/**
 * Short link of a shared itinerary (docs/desenho-d1-gravacao.md): `/r/<code>` → `/r?<query>&via=qr`.
 * The code comes from a hash of path + query, so the same itinerary always gets the same code.
 */
export type LinkRequest = { path: "/r" | "/es/r"; query: string };

const MAX_QUERY = 2000;
export function readLink(body: unknown, headers: Headers, siteHost: string): LinkRequest | null {
  if (!fromThisSite(headers, siteHost)) return null;
  if (!body || typeof body !== "object") return null;
  const { path, query } = body as Record<string, unknown>;
  if (path !== "/r" && path !== "/es/r") return null;
  if (typeof query !== "string" || query.length > MAX_QUERY || !/^[\w.~%+=&,:|*-]*$/.test(query)) return null;
  // Pregnancy (gest=1) is sensitive data (LGPD): it never goes into the D1 (07/12/2026).
  // Any gest other than "0", in any of its copies: the reader keeps the last one (audit, 24/12/2026).
  if (new URLSearchParams(query).getAll("gest").some((g) => g !== "0")) return null;
  // One shape for every link (share-query.ts): Floripa's query has no `destino` (it is the default) and
  // used to be refused here, so Floripa never got a short link.
  return { path, query: shareQuery(query) };
}

const BASE62 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

/** Base62 code of `length` characters from the SHA-256 of path + query (Web Crypto: Workers and Node). */
export async function codeFor(link: LinkRequest, length = 7): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${link.path}?${link.query}`)));
  let out = "";
  for (let i = 0; out.length < length; i++) out += BASE62[digest[i]! % 62];
  return out;
}

export const isCode = (code: string) => /^[0-9A-Za-z]{7,9}$/.test(code);

export const LINK_INSERT = "INSERT OR IGNORE INTO short_links (code, path, query, created_at, last_used_at, hits) VALUES (?1, ?2, ?3, ?4, ?4, 0)";
export const LINK_SELECT = "SELECT path, query FROM short_links WHERE code = ?1";
export const LINK_HIT = "UPDATE short_links SET hits = hits + 1, last_used_at = ?2 WHERE code = ?1";
/**
 * Links unused for 12 months go (privacy page); run on ~1% of writes instead of a cron job. A link a rating
 * points to stays as long as the rating (24 months, FEEDBACK_PRUNE), so the feedback keeps what was seen.
 */
export const LINK_PRUNE =
  "DELETE FROM short_links WHERE last_used_at < date('now', '-12 months') AND code NOT IN (SELECT link_code FROM feedback WHERE link_code IS NOT NULL)";

/**
 * Link-preview crawlers (WhatsApp, Facebook/Instagram, Telegram, X, Slack, Discord, LinkedIn, Skype, Apple's
 * iMessage, which sends the Facebook and Twitter names, Google/Bing): they need /r's title and description.
 * An empty user agent counts as a bot (no browser sends none).
 */
const PREVIEW_BOTS = /whatsapp|facebookexternalhit|facebot|meta-externalagent|telegrambot|twitterbot|slackbot|discordbot|linkedinbot|skypeuripreview|pinterest|redditbot|embedly|googlebot|google-inspectiontool|bingbot|applebot|yandex|duckduckbot|bot\b|crawler|spider|preview/i;
export const isPreviewBot = (ua: string) => ua.trim() === "" || PREVIEW_BOTS.test(ua);
