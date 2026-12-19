/**
 * Instagram radar (docs/desenho-radar-instagram.md): what radar-social.yml collects every morning.
 * - inbox: comments on our posts of the last 30 days still without our reply (text only, never the user name);
 * - radar: outliers of the watched profiles, top posts of the watched hashtags, posts that tagged us.
 * Pure functions plus `collect` (Graph client injected) and the SQL that writes both to D1 through wrangler.
 * The repo is public and so are the Action logs: callers print counts, never comment text.
 */
import { z } from "zod";
import { GraphError, type GraphClient, type OtherMedia, type OwnMedia, type PostComment } from "./graph";

export const RADAR_CONFIG = "data/social/radar.json";
const DAY = 86_400_000;
export const INBOX_SCAN_DAYS = 30;
/** Comments older than this are not worth a late reply; also how long one stays in D1. */
export const INBOX_KEEP_DAYS = 14;
export const RADAR_KEEP_DAYS = 14;
export const DRAFT_KEEP_DAYS = 30;
/** A comment hours after the post still rides its reach; days later it does not. */
export const RADAR_MAX_AGE_HOURS = 72;
export const OUTLIER_MIN_RATIO = 2;
/** Fewer posts than this and the median says nothing. */
export const OUTLIER_MIN_SAMPLE = 6;
/** Small accounts have a noisy median: below this many likes + comments a post is never an outlier. */
export const OUTLIER_MIN_ENGAGEMENT = 30;
export const HASHTAG_PICKS = 3;
const CAPTION_MAX = 300;
const COMMENT_MAX = 2200;

export const RadarConfigSchema = z
  .object({
    profiles: z.array(z.string().regex(/^[a-z0-9._]{1,30}$/)).max(40),
    /** Each one counts against 30 unique hashtags per rolling 7 days. */
    hashtags: z.array(z.string().regex(/^[a-z0-9_]{2,50}$/)).max(10),
  })
  .strict();
export type RadarConfig = z.infer<typeof RadarConfigSchema>;

export type InboxRow = { commentId: string; mediaId: string; mediaPermalink?: string; mediaCaption?: string; text: string; commentedAt: string };
export type RadarSource = "perfil" | "hashtag" | "marcacao";
export type RadarRow = {
  mediaId: string;
  source: RadarSource;
  owner?: string;
  tag?: string;
  permalink: string;
  caption?: string;
  mediaType?: string;
  likes?: number;
  comments?: number;
  score?: number;
  postedAt: string;
};

const clip = (s: string | undefined, max: number) => (s === undefined ? undefined : s.length > max ? `${s.slice(0, max - 1)}…` : s);
const ageMs = (iso: string | undefined, now: Date) => (iso ? now.getTime() - Date.parse(iso) : Infinity);
const fromUs = (from: { id?: string; username?: string } | undefined, me: { id: string; username: string }) =>
  !!from && (from.id === me.id || from.username?.toLowerCase() === me.username.toLowerCase());

/** Comments of one of our posts that are recent, not ours and not answered by us yet. */
export function pendingComments(post: OwnMedia, comments: PostComment[], me: { id: string; username: string }, now: Date): InboxRow[] {
  const out: InboxRow[] = [];
  for (const c of comments) {
    if (!c.text?.trim() || !c.timestamp || fromUs(c.from, me)) continue;
    if (ageMs(c.timestamp, now) > INBOX_KEEP_DAYS * DAY) continue;
    if ((c.replies?.data ?? []).some((r) => fromUs(r.from, me))) continue;
    out.push({
      commentId: c.id,
      mediaId: post.id,
      ...(post.permalink ? { mediaPermalink: post.permalink } : {}),
      ...(post.caption ? { mediaCaption: clip(post.caption, CAPTION_MAX)! } : {}),
      text: clip(c.text, COMMENT_MAX)!,
      commentedAt: c.timestamp,
    });
  }
  return out;
}

export function median(values: number[]): number {
  if (!values.length) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

const isReel = (m: OtherMedia) => m.media_product_type === "REELS";

/**
 * Posts of a watched profile that did at least OUTLIER_MIN_RATIO× its median, recent enough for a comment.
 * Reels are compared with reels and the rest with the rest when each side has OUTLIER_MIN_SAMPLE posts (reels reach
 * further), else with every post. Likes count only when every post shows them: a profile that hides likes on some
 * posts is compared by comments.
 */
export function profileOutliers(owner: string, media: OtherMedia[], now: Date): RadarRow[] {
  if (media.length < OUTLIER_MIN_SAMPLE) return [];
  const withLikes = media.every((m) => typeof m.like_count === "number");
  const eng = (m: OtherMedia) => (withLikes ? (m.like_count ?? 0) : 0) + (m.comments_count ?? 0);
  const overall = median(media.map(eng));
  const peers = (m: OtherMedia) => media.filter((x) => isReel(x) === isReel(m));
  const base = (m: OtherMedia) => (peers(m).length >= OUTLIER_MIN_SAMPLE ? median(peers(m).map(eng)) : overall);
  return media
    .filter((m) => m.permalink && m.timestamp && ageMs(m.timestamp, now) <= RADAR_MAX_AGE_HOURS * 3_600_000)
    .filter((m) => eng(m) >= OUTLIER_MIN_ENGAGEMENT && base(m) > 0)
    .map((m) => ({ m, score: eng(m) / base(m) }))
    .filter(({ score }) => score >= OUTLIER_MIN_RATIO)
    .map(({ m, score }) => toRow(m, "perfil", { owner, score: Math.round(score * 10) / 10 }));
}

/** The hashtag's best recent posts (top_media is already ranked by Instagram; we keep the fresh ones). */
export function hashtagPicks(tag: string, media: OtherMedia[], now: Date, exclude: Set<string>): RadarRow[] {
  return media
    .filter((m) => m.permalink && m.timestamp && !exclude.has(m.id) && ageMs(m.timestamp, now) <= RADAR_MAX_AGE_HOURS * 3_600_000)
    .sort((a, b) => (b.like_count ?? 0) + (b.comments_count ?? 0) - ((a.like_count ?? 0) + (a.comments_count ?? 0)))
    .slice(0, HASHTAG_PICKS)
    .map((m) => toRow(m, "hashtag", { tag }));
}

export function taggedPicks(media: OtherMedia[], now: Date): RadarRow[] {
  return media.filter((m) => m.permalink && m.timestamp && ageMs(m.timestamp, now) <= RADAR_KEEP_DAYS * DAY).map((m) => toRow(m, "marcacao", {}));
}

function toRow(m: OtherMedia, source: RadarSource, extra: { owner?: string; tag?: string; score?: number }): RadarRow {
  return {
    mediaId: m.id,
    source,
    ...extra,
    permalink: m.permalink!,
    ...(m.caption ? { caption: clip(m.caption, CAPTION_MAX)! } : {}),
    ...(m.media_product_type === "REELS" ? { mediaType: "REELS" } : m.media_type ? { mediaType: m.media_type } : {}),
    ...(typeof m.like_count === "number" ? { likes: m.like_count } : {}),
    ...(typeof m.comments_count === "number" ? { comments: m.comments_count } : {}),
    postedAt: m.timestamp!,
  };
}

export type Collected = {
  inbox: InboxRow[];
  /** Our posts whose comments were read: their inbox rows not in `inbox` were answered or deleted. */
  scannedMedia: string[];
  radar: RadarRow[];
  /** Safe to print in a public log: our own config names and Graph error codes, never someone's text. */
  problems: string[];
};

const why = (e: unknown) => (e instanceof GraphError ? `erro ${e.code ?? e.status}${e.subcode ? `/${e.subcode}` : ""}` : "erro");

export async function collect(client: GraphClient, cfg: RadarConfig, now: Date): Promise<Collected> {
  const problems: string[] = [];
  const me = await client.account();
  const own = (await client.ownMedia(25)).filter((m) => ageMs(m.timestamp, now) <= INBOX_SCAN_DAYS * DAY);
  const inbox: InboxRow[] = [];
  const scannedMedia: string[] = [];
  for (const post of own) {
    try {
      inbox.push(...pendingComments(post, await client.mediaComments(post.id), me, now));
      scannedMedia.push(post.id);
    } catch (e) {
      problems.push(`comentários de um post nosso: ${why(e)}`);
    }
  }

  const radar = new Map<string, RadarRow>();
  const add = (rows: RadarRow[]) => rows.forEach((r) => radar.has(r.mediaId) || radar.set(r.mediaId, r));
  for (const handle of cfg.profiles) {
    try {
      const bd = await client.businessDiscovery(handle);
      add(profileOutliers(bd.username, bd.media, now));
    } catch (e) {
      problems.push(`@${handle}: ${why(e)} (conta pessoal, inexistente ou renomeada?)`);
    }
  }
  const ours = new Set(own.map((m) => m.id));
  for (const tag of cfg.hashtags) {
    try {
      const id = await client.hashtagId(tag);
      if (!id) {
        problems.push(`#${tag}: não encontrada`);
        continue;
      }
      add(hashtagPicks(tag, await client.hashtagTopMedia(id), now, ours));
    } catch (e) {
      problems.push(`#${tag}: ${why(e)}`);
    }
  }
  try {
    add(taggedPicks(await client.taggedMedia(), now));
  } catch (e) {
    problems.push(`marcações: ${why(e)}`);
  }
  return { inbox, scannedMedia, radar: [...radar.values()], problems };
}

// ── SQL for `wrangler d1 execute --file`. wrangler takes no bound parameters, so every value goes through `sql()`:
// SQLite string literals have a single escape (a doubled quote) and no backslash escapes.

export function sql(v: string | number | null | undefined): string {
  if (v === null || v === undefined) return "NULL";
  if (typeof v === "number") {
    if (!Number.isFinite(v)) throw new Error("número inválido no SQL");
    return String(v);
  }
  return `'${v.replace(/\0/g, "").replace(/'/g, "''")}'`;
}

const plus = (now: Date, days: number) => new Date(now.getTime() + days * DAY).toISOString();

/** One run of the radar: purge what expired, refresh the inbox and the radar, drop drafts of answered comments. */
export function ingestSql(c: Pick<Collected, "inbox" | "scannedMedia" | "radar">, now: Date): string {
  const at = sql(now.toISOString());
  const out = [
    `DELETE FROM ig_inbox WHERE expires_at < ${at};`,
    `DELETE FROM ig_radar WHERE expires_at < ${at};`,
    `DELETE FROM ig_drafts WHERE expires_at < ${at};`,
  ];
  if (c.scannedMedia.length) {
    const keep = c.inbox.length ? ` AND comment_id NOT IN (${c.inbox.map((i) => sql(i.commentId)).join(", ")})` : "";
    out.push(`DELETE FROM ig_inbox WHERE media_id IN (${c.scannedMedia.map(sql).join(", ")})${keep};`);
  }
  for (const i of c.inbox) {
    const expires = new Date(Date.parse(i.commentedAt) + INBOX_KEEP_DAYS * DAY).toISOString();
    out.push(
      `INSERT INTO ig_inbox (comment_id, media_id, media_permalink, media_caption, text, commented_at, fetched_at, expires_at) VALUES (${[
        i.commentId,
        i.mediaId,
        i.mediaPermalink,
        i.mediaCaption,
        i.text,
        i.commentedAt,
        now.toISOString(),
        expires,
      ]
        .map(sql)
        .join(", ")}) ON CONFLICT (comment_id) DO UPDATE SET text = excluded.text, media_caption = excluded.media_caption, fetched_at = excluded.fetched_at;`,
    );
  }
  // A reply draft whose comment left the inbox (answered in the app, deleted, expired) has nothing left to answer.
  out.push(`UPDATE ig_drafts SET status = 'descartado', updated_at = ${at} WHERE kind = 'resposta' AND status IN ('rascunho', 'falhou') AND target_id NOT IN (SELECT comment_id FROM ig_inbox);`);
  for (const r of c.radar) {
    out.push(
      `INSERT INTO ig_radar (media_id, source, owner, tag, permalink, caption, media_type, likes, comments, score, posted_at, fetched_at, expires_at) VALUES (${[
        r.mediaId,
        r.source,
        r.owner,
        r.tag,
        r.permalink,
        r.caption,
        r.mediaType,
        r.likes,
        r.comments,
        r.score,
        r.postedAt,
        now.toISOString(),
        plus(now, RADAR_KEEP_DAYS),
      ]
        .map(sql)
        .join(", ")}) ON CONFLICT (media_id) DO UPDATE SET likes = excluded.likes, comments = excluded.comments, score = excluded.score, caption = excluded.caption, fetched_at = excluded.fetched_at;`,
    );
  }
  return `${out.join("\n")}\n`;
}
