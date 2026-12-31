/**
 * Journey history (journey.ts in the browser, migrations/0024_journey_events.sql): reads one beacon, keeps only the
 * whitelisted kinds and shapes, and writes one row per event. Kept JOURNEY_DAYS; nothing about the device.
 */
import { fromThisSite } from "../evento/event";
import { TRIP_ID } from "../evento/trips";
import { DROP_KEYS, JOURNEY_KINDS, SENSITIVE_TEXT, type JourneyKind } from "@/app/(pt)/(app)/_ui/journey";

/** 12 months (tech lead, 31/12/2026; was 30 days). The visitor code still changes every 30 days (track.ts). */
export const JOURNEY_DAYS = 365;
export const JOURNEY_PRUNE = `DELETE FROM journey_events WHERE at < strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-${JOURNEY_DAYS} days')`;
export const JOURNEY_INSERT = "INSERT OR IGNORE INTO journey_events (visitor, tab, eid, rid, at, kind, page, detail, q, summary) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)";
const PER_BEACON = 60;
/** How old an event may be when it arrives (a tab asleep in the background flushes late). */
const MAX_AGE_MS = 6 * 3600_000;

export type JourneyRow = { visitor: string; tab: string; eid: string; rid: string | null; at: string; kind: JourneyKind; page: string | null; detail: string | null; q: string | null; summary: string | null };

const text = (v: unknown, max: number): string | null => {
  if (typeof v !== "string") return null;
  const t = v.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").trim();
  // Pregnancy is sensitive (CLAUDE.md): a text that mentions it is dropped whole, whatever the browser sent.
  return t && !SENSITIVE_TEXT.test(t) ? t.slice(0, max) : null;
};

/** The answers in the URL, without what never leaves (pregnancy) and without odd keys. */
export function safeQuery(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const out = new URLSearchParams();
  for (const [k, val] of new URLSearchParams(v.slice(0, 2000))) if (/^[a-z]{1,16}$/.test(k) && !DROP_KEYS.includes(k)) out.append(k, val.slice(0, 300));
  return out.toString() || null;
}

export function readJourney(body: unknown, headers: Headers, siteHost: string, now = new Date()): JourneyRow[] {
  if (!fromThisSite(headers, siteHost) || !body || typeof body !== "object") return [];
  const { v, tab, ev } = body as Record<string, unknown>;
  if (typeof v !== "string" || !TRIP_ID.test(v) || typeof tab !== "string" || !TRIP_ID.test(tab) || !Array.isArray(ev)) return [];
  const rows: JourneyRow[] = [];
  for (const raw of ev.slice(0, PER_BEACON)) {
    if (!raw || typeof raw !== "object") continue;
    const e = raw as Record<string, unknown>;
    if (!(JOURNEY_KINDS as readonly unknown[]).includes(e.k) || typeof e.i !== "string" || !/^[a-z0-9]{4,12}$/.test(e.i)) continue;
    const age = typeof e.a === "number" && Number.isFinite(e.a) ? Math.min(Math.max(0, e.a), MAX_AGE_MS) : 0;
    const page = typeof e.p === "string" && /^\/[a-z0-9/_-]{0,80}$/.test(e.p) ? e.p : null;
    rows.push({
      visitor: v,
      tab,
      eid: e.i,
      rid: typeof e.rid === "string" && TRIP_ID.test(e.rid) ? e.rid : null,
      at: new Date(now.getTime() - age).toISOString(),
      kind: e.k as JourneyKind,
      page,
      detail: text(e.d, 300),
      q: safeQuery(e.q),
      summary: e.k === "roteiro" ? text(e.s, 3000) : null,
    });
  }
  return rows;
}
