/**
 * Minimal Instagram Graph API client (Instagram API with Facebook Login / unified login: graph.facebook.com and
 * a system user token). Only what publishing needs. `fetch` and `sleep` are injected so the tests never reach Meta.
 *
 * Flow: create a container (POST /{ig-user-id}/media) → wait for status_code FINISHED → POST media_publish.
 */

export const DEFAULT_GRAPH_VERSION = "v24.0";

export type FetchLike = (url: string, init?: { method?: string; headers?: Record<string, string>; body?: string }) => Promise<{
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
}>;

export interface GraphConfig {
  token: string;
  igUserId: string;
  version?: string;
  fetch?: FetchLike;
  sleep?: (ms: number) => Promise<void>;
}

export class GraphError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: number,
    readonly subcode?: number,
  ) {
    super(message);
    this.name = "GraphError";
  }
}

export type ContainerStatus = "EXPIRED" | "ERROR" | "FINISHED" | "IN_PROGRESS" | "PUBLISHED";

export interface RecentMedia {
  id: string;
  caption?: string;
  permalink?: string;
  timestamp?: string;
}

type Params = Record<string, string | boolean | number | undefined>;

export class GraphClient {
  private readonly base: string;
  private readonly doFetch: FetchLike;
  private readonly sleep: (ms: number) => Promise<void>;

  constructor(private readonly cfg: GraphConfig) {
    this.base = `https://graph.facebook.com/${cfg.version ?? DEFAULT_GRAPH_VERSION}`;
    this.doFetch = cfg.fetch ?? (globalThis.fetch as unknown as FetchLike);
    this.sleep = cfg.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  }

  get igUserId(): string {
    return this.cfg.igUserId;
  }

  private async call<T>(method: "GET" | "POST", path: string, params: Params = {}): Promise<T> {
    const clean = Object.entries(params).filter((e): e is [string, string | boolean | number] => e[1] !== undefined);
    const query = new URLSearchParams(clean.map(([k, v]) => [k, String(v)]));
    // The token goes in the header, never in a URL that could end up in a log.
    const headers: Record<string, string> = { Authorization: `Bearer ${this.cfg.token}` };
    let url = `${this.base}/${path}`;
    let body: string | undefined;
    if (method === "GET") {
      if (clean.length) url += `?${query}`;
    } else {
      headers["Content-Type"] = "application/x-www-form-urlencoded";
      body = query.toString();
    }
    const res = await this.doFetch(url, { method, headers, ...(body === undefined ? {} : { body }) });
    const json = (await res.json().catch(() => ({}))) as { error?: { message?: string; code?: number; error_subcode?: number; error_user_msg?: string } };
    if (!res.ok || json.error) {
      const e = json.error ?? {};
      const msg = [e.message ?? `HTTP ${res.status}`, e.error_user_msg].filter(Boolean).join(" · ");
      throw new GraphError(`${method} ${path}: ${msg}`, res.status, e.code, e.error_subcode);
    }
    return json as T;
  }

  async account(): Promise<{ id: string; username: string }> {
    return this.call("GET", this.cfg.igUserId, { fields: "id,username" });
  }

  async publishingQuota(): Promise<{ quotaUsage: number; quotaTotal: number | undefined }> {
    const r = await this.call<{ data?: { quota_usage?: number; config?: { quota_total?: number } }[] }>(
      "GET",
      `${this.cfg.igUserId}/content_publishing_limit`,
      { fields: "quota_usage,config" },
    );
    const d = r.data?.[0];
    return { quotaUsage: d?.quota_usage ?? 0, quotaTotal: d?.config?.quota_total };
  }

  // 50: the caption check in publishPost is the last guard against posting twice; 12 covered under two weeks (19/12/2026).
  async recentMedia(limit = 50): Promise<RecentMedia[]> {
    const r = await this.call<{ data?: RecentMedia[] }>("GET", `${this.cfg.igUserId}/media`, {
      fields: "id,caption,permalink,timestamp",
      limit,
    });
    return r.data ?? [];
  }

  private async createContainer(params: Params): Promise<string> {
    const r = await this.call<{ id: string }>("POST", `${this.cfg.igUserId}/media`, params);
    return r.id;
  }

  createReel(p: { videoUrl: string; caption: string; coverUrl?: string; shareToFeed: boolean; aiLabel: boolean }): Promise<string> {
    return this.createContainer({
      media_type: "REELS",
      video_url: p.videoUrl,
      caption: p.caption,
      cover_url: p.coverUrl,
      share_to_feed: p.shareToFeed,
      is_ai_generated: p.aiLabel || undefined,
    });
  }

  createImage(p: { imageUrl: string; caption: string; aiLabel: boolean }): Promise<string> {
    return this.createContainer({ image_url: p.imageUrl, caption: p.caption, is_ai_generated: p.aiLabel || undefined });
  }

  createCarouselItem(imageUrl: string): Promise<string> {
    return this.createContainer({ image_url: imageUrl, is_carousel_item: true });
  }

  /** Business accounts only. No caption and no stickers: the API has none for stories. */
  createStory(p: { imageUrl?: string; videoUrl?: string }): Promise<string> {
    return this.createContainer({ media_type: "STORIES", image_url: p.imageUrl, video_url: p.videoUrl });
  }

  /** The AI label goes on the carousel container only (Meta changelog). */
  createCarousel(p: { children: string[]; caption: string; aiLabel: boolean }): Promise<string> {
    return this.createContainer({
      media_type: "CAROUSEL",
      children: p.children.join(","),
      caption: p.caption,
      is_ai_generated: p.aiLabel || undefined,
    });
  }

  async containerStatus(id: string): Promise<{ code: ContainerStatus; detail?: string }> {
    const r = await this.call<{ status_code: ContainerStatus; status?: string }>("GET", id, { fields: "status_code,status" });
    return { code: r.status_code, ...(r.status ? { detail: r.status } : {}) };
  }

  /** Video containers take seconds to minutes; images are usually FINISHED at once. */
  async waitFinished(id: string, opts: { intervalMs?: number; timeoutMs?: number } = {}): Promise<void> {
    const interval = opts.intervalMs ?? 10_000;
    const deadline = opts.timeoutMs ?? 15 * 60_000;
    for (let waited = 0; ; waited += interval) {
      const s = await this.containerStatus(id);
      if (s.code === "FINISHED") return;
      if (s.code === "ERROR" || s.code === "EXPIRED" || s.code === "PUBLISHED") {
        throw new GraphError(`container ${id}: ${s.code}${s.detail ? ` (${s.detail})` : ""}`, 0);
      }
      if (waited >= deadline) throw new GraphError(`container ${id}: ainda IN_PROGRESS depois de ${Math.round(deadline / 60_000)} min`, 0);
      await this.sleep(interval);
    }
  }

  async publish(creationId: string): Promise<string> {
    const r = await this.call<{ id: string }>("POST", `${this.cfg.igUserId}/media_publish`, { creation_id: creationId });
    return r.id;
  }

  async permalink(mediaId: string): Promise<string | undefined> {
    const r = await this.call<{ permalink?: string }>("GET", mediaId, { fields: "permalink" });
    return r.permalink;
  }

  async comment(mediaId: string, message: string): Promise<string> {
    const r = await this.call<{ id: string }>("POST", `${mediaId}/comments`, { message });
    return r.id;
  }

  // ── Radar and comments (docs/desenho-radar-instagram.md). Reading comments and replying need
  // instagram_manage_comments; Business Discovery and hashtags need instagram_basic (hashtags may also need the
  // "Instagram Public Content Access" feature).

  /** Our posts, newest first, with what the radar needs to show them. */
  async ownMedia(limit = 25): Promise<OwnMedia[]> {
    const r = await this.call<{ data?: OwnMedia[] }>("GET", `${this.cfg.igUserId}/media`, { fields: "id,caption,permalink,timestamp", limit });
    return r.data ?? [];
  }

  /** Our posts with their kind (media_product_type REELS, FEED…), for the insights (social insights). */
  async ownMediaKinds(limit = 50): Promise<(OwnMedia & { media_product_type?: string })[]> {
    const r = await this.call<{ data?: (OwnMedia & { media_product_type?: string })[] }>("GET", `${this.cfg.igUserId}/media`, { fields: "id,caption,permalink,timestamp,media_product_type", limit });
    return r.data ?? [];
  }

  /** Followers and posts right now: works at any size (the daily follower_count insight needs 100 followers). */
  async accountCounts(): Promise<{ followers?: number; media?: number }> {
    const r = await this.call<{ followers_count?: number; media_count?: number }>("GET", this.cfg.igUserId, { fields: "followers_count,media_count" });
    return { followers: r.followers_count, media: r.media_count };
  }

  /**
   * Lifetime insights of one post (needs instagram_manage_insights). The API answers an empty list, not 0, when a
   * number is not ready; a metric the version does not know fails the whole call, so the caller retries one by one.
   */
  async mediaInsights(mediaId: string, metrics: readonly string[]): Promise<Record<string, number>> {
    const r = await this.call<{ data?: InsightRow[] }>("GET", `${mediaId}/insights`, { metric: metrics.join(",") });
    return insightValues(r.data);
  }

  /** Account totals of one window (period=day, metric_type=total_value), e.g. yesterday's profile views. */
  async accountTotals(metrics: readonly string[], since: Date, until: Date): Promise<Record<string, number>> {
    const r = await this.call<{ data?: InsightRow[] }>("GET", `${this.cfg.igUserId}/insights`, {
      metric: metrics.join(","),
      period: "day",
      metric_type: "total_value",
      since: Math.floor(since.getTime() / 1000),
      until: Math.floor(until.getTime() / 1000),
    });
    return insightValues(r.data);
  }

  /** Top-level comments of a post with who wrote them and who replied (the API returns at most 50 per page). */
  async mediaComments(mediaId: string): Promise<PostComment[]> {
    const r = await this.call<{ data?: PostComment[] }>("GET", `${mediaId}/comments`, {
      fields: "id,text,timestamp,from{id,username},replies{from{id,username}}",
      limit: 50,
    });
    return r.data ?? [];
  }

  /** Every top-level comment of a post, following the pages (50 each) up to `max`. Replies are left out. */
  async allMediaComments(mediaId: string, max = 1000): Promise<PostComment[]> {
    const out: PostComment[] = [];
    let after: string | undefined;
    do {
      const r = await this.call<{ data?: PostComment[]; paging?: { cursors?: { after?: string }; next?: string } }>("GET", `${mediaId}/comments`, {
        fields: "id,text,timestamp,from{id,username}",
        limit: 50,
        after,
      });
      out.push(...(r.data ?? []));
      after = r.paging?.next ? r.paging.cursors?.after : undefined;
    } while (after && out.length < max);
    return out.slice(0, max);
  }

  async reply(commentId: string, message: string): Promise<string> {
    const r = await this.call<{ id: string }>("POST", `${commentId}/replies`, { message });
    return r.id;
  }

  /** Whether our account already replied to this comment (guards a retried send). */
  async repliedByUs(commentId: string): Promise<boolean> {
    const me = await this.account();
    const r = await this.call<{ replies?: { data?: { from?: { id?: string; username?: string } }[] } }>("GET", commentId, { fields: "replies{from{id,username}}" });
    return (r.replies?.data ?? []).some((x) => x.from?.id === me.id || x.from?.username?.toLowerCase() === me.username.toLowerCase());
  }

  /** Recent posts of another business or creator account. Throws for a personal or missing account. */
  async businessDiscovery(username: string, limit = 25): Promise<{ username: string; followers?: number; media: OtherMedia[] }> {
    if (!/^[a-z0-9._]{1,30}$/.test(username)) throw new GraphError(`@${username}: nome inválido`, 0);
    const r = await this.call<{ business_discovery?: { username: string; followers_count?: number; media?: { data?: OtherMedia[] } } }>("GET", this.cfg.igUserId, {
      fields: `business_discovery.username(${username}){username,followers_count,media.limit(${limit}){${OTHER_MEDIA_FIELDS}}}`,
    });
    const bd = r.business_discovery;
    if (!bd) throw new GraphError(`@${username}: sem business_discovery`, 0);
    return { username: bd.username, ...(bd.followers_count === undefined ? {} : { followers: bd.followers_count }), media: bd.media?.data ?? [] };
  }

  /** Each new hashtag counts against the 30 unique hashtags per rolling 7 days. */
  async hashtagId(tag: string): Promise<string | undefined> {
    const r = await this.call<{ data?: { id: string }[] }>("GET", "ig_hashtag_search", { user_id: this.cfg.igUserId, q: tag });
    return r.data?.[0]?.id;
  }

  /** The hashtag's top posts (no owner: the API does not say who posted them). */
  async hashtagTopMedia(hashtagId: string, limit = 25): Promise<OtherMedia[]> {
    const r = await this.call<{ data?: OtherMedia[] }>("GET", `${hashtagId}/top_media`, {
      user_id: this.cfg.igUserId,
      fields: "id,caption,like_count,comments_count,media_type,permalink,timestamp",
      limit,
    });
    return r.data ?? [];
  }

  /** Posts where someone tagged our account. */
  async taggedMedia(limit = 25): Promise<OtherMedia[]> {
    const r = await this.call<{ data?: OtherMedia[] }>("GET", `${this.cfg.igUserId}/tags`, {
      fields: "id,caption,like_count,comments_count,media_type,permalink,timestamp",
      limit,
    });
    return r.data ?? [];
  }
}

const OTHER_MEDIA_FIELDS = "id,caption,like_count,comments_count,media_type,media_product_type,permalink,timestamp";

/** One insight as the API returns it: lifetime values in `values`, totals in `total_value`. */
export interface InsightRow {
  name: string;
  values?: { value?: unknown }[];
  total_value?: { value?: unknown };
}

/** name → number, skipping what is not a finite number (not ready yet, or a breakdown object). */
export function insightValues(rows: InsightRow[] | undefined): Record<string, number> {
  const out: Record<string, number> = {};
  for (const row of rows ?? []) {
    const v = row.total_value?.value ?? row.values?.[0]?.value;
    if (typeof v === "number" && Number.isFinite(v)) out[row.name] = v;
  }
  return out;
}

export interface OwnMedia {
  id: string;
  caption?: string;
  permalink?: string;
  timestamp?: string;
}

export interface PostComment {
  id: string;
  text?: string;
  timestamp?: string;
  from?: { id?: string; username?: string };
  replies?: { data?: { from?: { id?: string; username?: string } }[] };
}

/** like_count is missing when the owner hides likes. */
export interface OtherMedia {
  id: string;
  caption?: string;
  like_count?: number;
  comments_count?: number;
  media_type?: string;
  media_product_type?: string;
  permalink?: string;
  timestamp?: string;
}
