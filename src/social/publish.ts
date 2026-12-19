/**
 * Publishes approved posts whose time has come. Pure orchestration over GraphClient: no file access here
 * (queue.ts reads and writes post.json), so the tests drive it with a fake client.
 */
import type { GraphClient, RecentMedia } from "./graph";
import { isVideoFile, type SocialPost, type SocialStory } from "./schema";

export function isDue(post: SocialPost, now: Date): boolean {
  return post.status === "aprovado" && Date.parse(post.publishAt) <= now.getTime();
}

/** Same caption once whitespace is normalized: the API may trim or reflow line ends. */
export function sameCaption(a: string | undefined, b: string): boolean {
  const norm = (s: string) => s.replace(/\s+/g, " ").trim();
  return a !== undefined && norm(a) === norm(b);
}

export type PublishOutcome =
  | { kind: "published"; mediaId: string; permalink?: string; commentError?: string }
  | { kind: "already"; mediaId: string; permalink?: string }
  | { kind: "error"; message: string };

type Client = Pick<
  GraphClient,
  "recentMedia" | "createReel" | "createImage" | "createCarouselItem" | "createCarousel" | "createStory" | "waitFinished" | "publish" | "permalink" | "comment"
>;

async function createContainer(client: Client, post: SocialPost): Promise<string> {
  const u = post.uploaded;
  if (!u) throw new Error("post sem as URLs da mídia");
  switch (post.type) {
    case "reel": {
      if (!u.video) throw new Error("reel sem a URL do vídeo");
      return client.createReel({
        videoUrl: u.video,
        caption: post.caption,
        ...(u.cover ? { coverUrl: u.cover } : {}),
        shareToFeed: post.shareToFeed,
        aiLabel: post.aiLabel,
      });
    }
    case "image": {
      const imageUrl = u.images?.[0];
      if (!imageUrl) throw new Error("post sem a URL da imagem");
      return client.createImage({ imageUrl, caption: post.caption, aiLabel: post.aiLabel });
    }
    case "carousel": {
      const children: string[] = [];
      for (const url of u.images ?? []) {
        const id = await client.createCarouselItem(url);
        await client.waitFinished(id, { intervalMs: 3_000, timeoutMs: 120_000 });
        children.push(id);
      }
      return client.createCarousel({ children, caption: post.caption, aiLabel: post.aiLabel });
    }
  }
}

export async function publishPost(client: Client, post: SocialPost): Promise<PublishOutcome> {
  try {
    // A run that published but died before committing post.json would publish twice on the next run.
    const recent: RecentMedia[] = await client.recentMedia();
    const twin = recent.find((m) => sameCaption(m.caption, post.caption));
    if (twin) return { kind: "already", mediaId: twin.id, ...(twin.permalink ? { permalink: twin.permalink } : {}) };

    const creationId = await createContainer(client, post);
    await client.waitFinished(creationId);
    let mediaId: string;
    try {
      mediaId = await client.publish(creationId);
    } catch (e) {
      // Meta sometimes answers media_publish with an error and publishes anyway (reel 03, 18/12/2026): if the post
      // is on the profile, carry on so it gets its permalink and first comment instead of ending as erro.
      const live = (await client.recentMedia().catch((): RecentMedia[] => [])).find((m) => sameCaption(m.caption, post.caption));
      if (!live) throw e;
      mediaId = live.id;
    }
    const permalink = await client.permalink(mediaId).catch(() => undefined);

    let commentError: string | undefined;
    if (post.firstComment) {
      // Never fails the post: it is already live. Needs instagram_manage_comments on the token.
      await client.comment(mediaId, post.firstComment).catch((e: unknown) => {
        commentError = e instanceof Error ? e.message : String(e);
      });
    }
    return { kind: "published", mediaId, ...(permalink ? { permalink } : {}), ...(commentError ? { commentError } : {}) };
  } catch (e) {
    return { kind: "error", message: e instanceof Error ? e.message : String(e) };
  }
}

/** The post after an outcome, ready to be written back. */
export function applyOutcome(post: SocialPost, outcome: PublishOutcome, now: Date): SocialPost {
  if (outcome.kind === "error") return { ...post, status: "erro", error: outcome.message };
  const { error: _drop, ...rest } = post;
  return {
    ...rest,
    status: "publicado",
    mediaId: outcome.mediaId,
    publishedAt: toIsoOffset(now),
    ...(outcome.permalink ? { permalink: outcome.permalink } : {}),
  } as SocialPost;
}

/** ISO 8601 in Brasília time (UTC−3, no daylight saving since 2019), as written by hand in post.json. */
export function toIsoOffset(d: Date): string {
  const local = new Date(d.getTime() - 3 * 3600_000);
  return `${local.toISOString().slice(0, 19)}-03:00`;
}

/** Indexes of the stories whose time has come: the post is live, the story never ran, the delay has passed. */
export function dueStories(post: SocialPost, now: Date): number[] {
  if (post.status !== "publicado" || !post.publishedAt) return [];
  const live = Date.parse(post.publishedAt);
  return (post.stories ?? []).flatMap((st, i) => (!st.status && st.url && live + st.delayMinutes * 60_000 <= now.getTime() ? [i] : []));
}

export async function publishStory(client: Client, story: SocialStory): Promise<{ kind: "published"; mediaId: string } | { kind: "error"; message: string }> {
  try {
    if (!story.url) throw new Error("story sem a URL da mídia");
    const creationId = await client.createStory(isVideoFile(story.file) ? { videoUrl: story.url } : { imageUrl: story.url });
    await client.waitFinished(creationId, isVideoFile(story.file) ? {} : { intervalMs: 3_000, timeoutMs: 120_000 });
    return { kind: "published", mediaId: await client.publish(creationId) };
  } catch (e) {
    return { kind: "error", message: e instanceof Error ? e.message : String(e) };
  }
}

export function applyStoryOutcome(
  post: SocialPost,
  index: number,
  outcome: { kind: "published"; mediaId: string } | { kind: "error"; message: string },
  now: Date,
): SocialPost {
  const stories = (post.stories ?? []).map((st, i) => {
    if (i !== index) return st;
    if (outcome.kind === "error") return { ...st, status: "erro" as const, error: outcome.message };
    const { error: _drop, ...rest } = st;
    return { ...rest, status: "publicado" as const, mediaId: outcome.mediaId, publishedAt: toIsoOffset(now) };
  });
  return { ...post, stories };
}
