/**
 * Reels performance (/admin/reels, 24/12/2026; docs/desenho-metricas-instagram.md). Reads the daily snapshots that
 * insights-social.yml writes (migrations/0027_ig_insights.sql) and joins each reel with what it brought to the site:
 * guide visits (event "guia") and itineraries made with its `via` (the /ig link, ig-links.ts igVia).
 */
import { igVia } from "@/social/ig-links";
import type { D1Db } from "./store";

type Counts = { views: number | null; reach: number | null; likes: number | null; comments: number | null; saved: number | null; shares: number | null; avg_watch_ms: number | null; skip_rate: number | null };
type Snapshot = Counts & { media_id: string; day: string; taken_at: string };

export type ReelStats = {
  mediaId: string;
  postId: string | null;
  permalink: string | null;
  caption: string | null;
  postedAt: string;
  /** Latest numbers, and the first snapshot ~1 day and ~7 days after posting (null until it exists). */
  now: (Counts & { takenAt: string }) | null;
  day1: number | null;
  day7: number | null;
  /** Followers gained from the day before the post to the day after (the API gives no follows per reel). */
  followersAround: number | null;
  /** From the site: guide visits and itineraries with this reel's via. */
  guideVisits: number;
  trips: number;
};

export type FollowerDay = { day: string; followers: number | null; gained: number | null; profileViews: number | null; linkTaps: number | null };

/** A snapshot counts as "~1 day" from 20 h after posting, and as "~7 days" from 6 days 20 h (one run a day). */
const DAY1_MS = 20 * 3_600_000;
const DAY7_MS = 6 * 86_400_000 + DAY1_MS;

const all = async <T>(db: D1Db, q: string, ...args: unknown[]) => ((await db.prepare(q).bind(...args).all<T>()).results ?? []) as T[];

const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const brDay = (iso: string) => new Date(Date.parse(iso) - 3 * 3_600_000).toISOString().slice(0, 10);

/** Followers per day (oldest first), with the gain against the previous snapshot. */
export async function followerDays(db: D1Db, days = 60): Promise<FollowerDay[]> {
  const rows = await all<{ day: string; followers: number | null; profile_views: number | null; link_taps: number | null }>(
    db,
    "SELECT day, followers, profile_views, link_taps FROM ig_account_daily WHERE day >= date('now', '-3 hours', ?) ORDER BY day",
    `-${days} days`,
  );
  let prev: number | null = null;
  return rows.map((r) => {
    const gained = r.followers !== null && prev !== null ? r.followers - prev : null;
    if (r.followers !== null) prev = r.followers;
    return { day: r.day, followers: r.followers, gained, profileViews: r.profile_views, linkTaps: r.link_taps };
  });
}

/** Every reel we have numbers for, newest first. */
export async function reelStats(db: D1Db, limit = 30): Promise<ReelStats[]> {
  const media = await all<{ media_id: string; post_id: string | null; permalink: string | null; caption: string | null; posted_at: string }>(
    db,
    "SELECT media_id, post_id, permalink, caption, posted_at FROM ig_media ORDER BY posted_at DESC LIMIT ?",
    limit,
  );
  if (!media.length) return [];
  const ids = media.map((m) => m.media_id);
  const marks = ids.map(() => "?").join(", ");
  const snaps = await all<Snapshot>(db, `SELECT * FROM ig_media_daily WHERE media_id IN (${marks}) ORDER BY taken_at`, ...ids);
  const followers = await all<{ day: string; followers: number | null }>(db, "SELECT day, followers FROM ig_account_daily WHERE followers IS NOT NULL ORDER BY day");
  const vias = media.flatMap((m) => (m.post_id ? [igVia(m.post_id)] : []));
  const viaMarks = vias.map(() => "?").join(", ");
  const visits = vias.length ? await all<{ via: string; n: number }>(db, `SELECT via, SUM(n) AS n FROM events WHERE event = 'guia' AND via IN (${viaMarks}) GROUP BY via`, ...vias) : [];
  const trips = vias.length ? await all<{ via: string; n: number }>(db, `SELECT via, COUNT(*) AS n FROM trips WHERE via IN (${viaMarks}) GROUP BY via`, ...vias) : [];
  const followersOn = (day: string, dir: -1 | 1) => {
    // The snapshot on that day, or the nearest one on the right side of the post (runs can skip a day).
    const list = dir < 0 ? followers.filter((f) => f.day <= day).reverse() : followers.filter((f) => f.day >= day);
    return list[0]?.followers ?? null;
  };
  return media.map((m) => {
    const own = snaps.filter((s) => s.media_id === m.media_id);
    const posted = Date.parse(m.posted_at);
    const at = (ms: number) => own.find((s) => Date.parse(s.taken_at) >= posted + ms)?.views ?? null;
    const last = own.at(-1);
    const postDay = brDay(m.posted_at);
    const before = followersOn(addDays(postDay, -1), -1);
    const after = followersOn(addDays(postDay, 1), 1);
    const via = m.post_id ? igVia(m.post_id) : null;
    return {
      mediaId: m.media_id,
      postId: m.post_id,
      permalink: m.permalink,
      caption: m.caption,
      postedAt: m.posted_at,
      now: last
        ? { views: last.views, reach: last.reach, likes: last.likes, comments: last.comments, saved: last.saved, shares: last.shares, avg_watch_ms: last.avg_watch_ms, skip_rate: last.skip_rate, takenAt: last.taken_at }
        : null,
      day1: at(DAY1_MS),
      day7: at(DAY7_MS),
      followersAround: before !== null && after !== null ? after - before : null,
      guideVisits: visits.find((v) => v.via === via)?.n ?? 0,
      trips: trips.find((t) => t.via === via)?.n ?? 0,
    };
  });
}

/** Where a visit from Instagram entered (24/12/2026): the bio holds the domain root; /ig is for stories and comments. */
export type IgSource = "bio" | "ig" | "story" | "outros";
export const IG_SOURCES: readonly IgSource[] = ["bio", "ig", "story", "outros"];
/** The Instagram app's own referrers, and the old `?via=ig` / `?via=instagram` of the bio: visits that came through the bio. */
const APP_VIAS = new Set(["l.instagram.com", "instagram.com", "m.instagram.com", "lm.instagram.com", "ig", "instagram"]);

export function igSource(via: string): IgSource | null {
  if (via.startsWith("ig-bio-")) return "ig";
  if (via.startsWith("ig-story-")) return "story";
  if (via.startsWith("ig-")) return "outros";
  return APP_VIAS.has(via) ? "bio" : null;
}

export type IgTraffic = {
  days: number;
  /** Openings of /ig by how the tab arrived: from the Instagram app (story stickers), typed (comments, captions) or a tagged link. */
  opens: { app: number; typed: number; tagged: number };
  /** Guide visits (only counted for `ig-` vias), form starts and itineraries per entry. */
  bySource: Record<IgSource, { guides: number; starts: number; trips: number }>;
};

/** Instagram on the site over the last `days` days (anonymous daily counts of the events table). */
export async function igTraffic(db: D1Db, days = 28): Promise<IgTraffic> {
  const rows = await all<{ event: string; via: string; n: number }>(
    db,
    "SELECT event, via, SUM(n) AS n FROM events WHERE event IN ('ig', 'guia', 'inicio', 'roteiro') AND day >= date('now', '-3 hours', ?) GROUP BY event, via",
    `-${days - 1} days`,
  );
  const bySource = Object.fromEntries(IG_SOURCES.map((s) => [s, { guides: 0, starts: 0, trips: 0 }])) as IgTraffic["bySource"];
  const opens = { app: 0, typed: 0, tagged: 0 };
  for (const r of rows) {
    if (r.event === "ig") {
      if (r.via === "direto") opens.typed += r.n;
      else if (APP_VIAS.has(r.via)) opens.app += r.n;
      else opens.tagged += r.n;
      continue;
    }
    const src = igSource(r.via);
    if (!src) continue;
    const key = r.event === "guia" ? "guides" : r.event === "inicio" ? "starts" : "trips";
    bySource[src][key] += r.n;
  }
  return { days, opens, bySource };
}
