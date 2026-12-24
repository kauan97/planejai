/**
 * Reels performance in /admin (tech lead, 24/12/2026; docs/desenho-metricas-instagram.md). Once a day (insights-social.yml)
 * a snapshot of every recent reel's lifetime numbers and of the account (followers now, yesterday's profile views and
 * link taps) goes to D1. Nothing about people: only our own posts' counts.
 *
 * The API gives no follows per reel and no daily follower gain under 100 followers, so the gain is the difference
 * between two daily followers_count snapshots. Numbers may arrive up to 48 h late (Meta), so a reel keeps being read
 * for MAX_AGE_DAYS.
 */
import { GraphError, type GraphClient } from "./graph";
import { sql } from "./radar";
import type { SocialPost } from "./schema";

/** Lifetime metrics of a reel, as the API names them (Instagram Media Insights, REELS, checked 24/12/2026). */
export const REEL_METRICS = ["views", "reach", "likes", "comments", "saved", "shares", "ig_reels_avg_watch_time", "reels_skip_rate"] as const;
export type ReelMetric = (typeof REEL_METRICS)[number];
/** Yesterday's account totals (period=day, metric_type=total_value). */
export const ACCOUNT_METRICS = ["profile_views", "profile_links_taps"] as const;
/** A reel is read daily for this long after it went out. */
export const MAX_AGE_DAYS = 60;

export type ReelSnapshot = {
  mediaId: string;
  postId: string | null;
  permalink: string | null;
  caption: string | null;
  postedAt: string;
  values: Partial<Record<ReelMetric, number>>;
};

export type InsightsRun = {
  /** Brasília day of the snapshot. */
  day: string;
  takenAt: string;
  followers: number | null;
  mediaCount: number | null;
  /** The Brasília day the account totals refer to (yesterday, complete). */
  totalsDay: string;
  profileViews: number | null;
  linkTaps: number | null;
  reels: ReelSnapshot[];
  problems: string[];
};

const DAY_MS = 86_400_000;
/** Brasília is UTC−3 all year (no daylight saving since 2019). */
export const brasiliaDay = (d: Date) => new Date(d.getTime() - 3 * 3_600_000).toISOString().slice(0, 10);
/** 00:00 of a Brasília day, as a UTC instant. */
const dayStart = (day: string) => new Date(`${day}T03:00:00Z`);

/** A missing permission or a metric the API version does not know: worth one clear line, not a crash. */
const why = (e: unknown) => (e instanceof GraphError ? e.message : e instanceof Error ? e.message : String(e)).slice(0, 200);

/** All metrics in one call; if the API refuses the set (an unknown metric), one call per metric and skip the refused. */
async function reelValues(client: GraphClient, mediaId: string, problems: string[]): Promise<Partial<Record<ReelMetric, number>>> {
  try {
    return await client.mediaInsights(mediaId, REEL_METRICS);
  } catch (e) {
    if (e instanceof GraphError && e.status !== 400) throw e;
    const out: Partial<Record<ReelMetric, number>> = {};
    for (const m of REEL_METRICS) {
      try {
        Object.assign(out, await client.mediaInsights(mediaId, [m]));
      } catch (inner) {
        // Once per metric, not per reel: the path (with the media id) is cut off.
        const line = `métrica ${m}: ${why(inner).replace(/^(GET|POST) \S+: /, "")}`;
        if (!problems.includes(line)) problems.push(line);
      }
    }
    return out;
  }
}

/** Reads the account and every reel posted in the last MAX_AGE_DAYS. `posts` link a media id to our post folder. */
export async function collectInsights(client: GraphClient, posts: SocialPost[], now: Date): Promise<InsightsRun> {
  const problems: string[] = [];
  const day = brasiliaDay(now);
  const totalsDay = brasiliaDay(new Date(now.getTime() - DAY_MS));
  const byMedia = new Map(posts.filter((p) => p.mediaId).map((p) => [p.mediaId!, p.id]));

  let followers: number | null = null;
  let mediaCount: number | null = null;
  try {
    const c = await client.accountCounts();
    followers = c.followers ?? null;
    mediaCount = c.media ?? null;
  } catch (e) {
    problems.push(`conta: ${why(e)}`);
  }

  let profileViews: number | null = null;
  let linkTaps: number | null = null;
  try {
    const t = await client.accountTotals(ACCOUNT_METRICS, dayStart(totalsDay), dayStart(day));
    profileViews = t.profile_views ?? null;
    linkTaps = t.profile_links_taps ?? null;
  } catch (e) {
    problems.push(`totais da conta: ${why(e)}`);
  }

  const reels: ReelSnapshot[] = [];
  let media: Awaited<ReturnType<GraphClient["ownMediaKinds"]>> = [];
  try {
    media = await client.ownMediaKinds(50);
  } catch (e) {
    problems.push(`posts: ${why(e)}`);
  }
  for (const m of media) {
    if (m.media_product_type !== "REELS" || !m.timestamp || !/^\d+$/.test(m.id)) continue;
    const posted = Date.parse(m.timestamp);
    if (!Number.isFinite(posted) || now.getTime() - posted > MAX_AGE_DAYS * DAY_MS) continue;
    let values: Partial<Record<ReelMetric, number>> = {};
    try {
      values = await reelValues(client, m.id, problems);
    } catch (e) {
      problems.push(`reel ${m.id}: ${why(e)}`);
    }
    reels.push({
      mediaId: m.id,
      postId: byMedia.get(m.id) ?? null,
      permalink: m.permalink ?? null,
      caption: m.caption ? firstLine(m.caption) : null,
      postedAt: new Date(posted).toISOString(),
      values,
    });
  }
  return { day, takenAt: now.toISOString(), followers, mediaCount, totalsDay, profileViews, linkTaps, reels, problems };
}

/** The first line of a caption, short: enough to recognize the reel in the panel. */
export function firstLine(caption: string): string {
  const line = caption.split("\n").find((l) => l.trim()) ?? "";
  return line.trim().slice(0, 140);
}

const int = (v: number | undefined) => (v === undefined ? null : Math.round(v));

/** The run as SQL for D1 (values escaped by radar.ts sql()). Re-running the same day replaces that day's numbers. */
export function insightsSql(run: InsightsRun): string {
  const out: string[] = [];
  if (run.followers !== null || run.mediaCount !== null) {
    out.push(
      `INSERT INTO ig_account_daily (day, followers, media_count, taken_at) VALUES (${sql(run.day)}, ${sql(run.followers)}, ${sql(run.mediaCount)}, ${sql(run.takenAt)}) ON CONFLICT (day) DO UPDATE SET followers = excluded.followers, media_count = excluded.media_count, taken_at = excluded.taken_at;`,
    );
  }
  if (run.profileViews !== null || run.linkTaps !== null) {
    out.push(
      `INSERT INTO ig_account_daily (day, profile_views, link_taps) VALUES (${sql(run.totalsDay)}, ${sql(run.profileViews)}, ${sql(run.linkTaps)}) ON CONFLICT (day) DO UPDATE SET profile_views = excluded.profile_views, link_taps = excluded.link_taps;`,
    );
  }
  for (const r of run.reels) {
    out.push(
      `INSERT INTO ig_media (media_id, post_id, permalink, caption, posted_at) VALUES (${sql(r.mediaId)}, ${sql(r.postId)}, ${sql(r.permalink)}, ${sql(r.caption)}, ${sql(r.postedAt)}) ON CONFLICT (media_id) DO UPDATE SET post_id = COALESCE(excluded.post_id, ig_media.post_id), permalink = excluded.permalink, caption = excluded.caption;`,
    );
    if (!Object.keys(r.values).length) continue;
    const v = r.values;
    out.push(
      `INSERT INTO ig_media_daily (day, media_id, taken_at, views, reach, likes, comments, saved, shares, avg_watch_ms, skip_rate) VALUES (${sql(run.day)}, ${sql(r.mediaId)}, ${sql(run.takenAt)}, ${sql(int(v.views))}, ${sql(int(v.reach))}, ${sql(int(v.likes))}, ${sql(int(v.comments))}, ${sql(int(v.saved))}, ${sql(int(v.shares))}, ${sql(int(v.ig_reels_avg_watch_time))}, ${sql(v.reels_skip_rate ?? null)}) ON CONFLICT (day, media_id) DO UPDATE SET taken_at = excluded.taken_at, views = excluded.views, reach = excluded.reach, likes = excluded.likes, comments = excluded.comments, saved = excluded.saved, shares = excluded.shares, avg_watch_ms = excluded.avg_watch_ms, skip_rate = excluded.skip_rate;`,
    );
  }
  out.push("DELETE FROM ig_media_daily WHERE day < date('now', '-730 days');", "DELETE FROM ig_account_daily WHERE day < date('now', '-730 days');");
  return out.join("\n");
}
