/**
 * Publishes approved posts whose time has come. Pure orchestration over GraphClient: no file access here
 * (queue.ts reads and writes post.json), so the tests drive it with a fake client.
 */
import type { BufferClient } from "./buffer";
import { reelUrl, type FacebookClient } from "./facebook";
import type { GraphClient, RecentMedia } from "./graph";
import { isVideoFile, networkVideoUrl, openTargets, targetOf, targetTime, type SocialPost, type SocialStory, type SocialTarget, type TargetName } from "./schema";
import { shortsUrl, type YoutubeClient } from "./youtube";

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

/**
 * The other networks whose time has come. They follow the approval and the schedule, not the Instagram outcome: a
 * failure there does not hold the Short, and a failed Short never repeats the reel.
 */
export function dueTargets(post: SocialPost, now: Date): TargetName[] {
  if (post.status === "pendente" || !post.approvedAt || !networkVideoUrl(post)) return [];
  return openTargets(post).filter((name) => targetTime(post, name) <= now.getTime());
}

export type TargetOutcome =
  | { kind: "published" | "already"; mediaId: string; permalink: string; coverError?: string }
  | { kind: "error"; message: string; mediaId?: string };

type Youtube = Pick<YoutubeClient, "recentUploads" | "upload" | "privacy" | "setThumbnail">;
type Download = (url: string) => Promise<Uint8Array<ArrayBuffer>>;

/** What the Short needs to get its cover again: the video already on the channel and the cover file of the post. */
export function youtubeCoverOf(post: SocialPost): { mediaId: string; file: string } {
  const mediaId = targetOf(post, "youtube")?.mediaId;
  if (!mediaId) throw new Error(`${post.id}: ainda não está no YouTube`);
  if (post.type !== "reel" || !post.cover) throw new Error(`${post.id}: post sem capa`);
  return { mediaId, file: post.cover };
}

export async function publishYoutube(client: Youtube, download: Download, post: SocialPost): Promise<TargetOutcome> {
  let mediaId = targetOf(post, "youtube")?.mediaId;
  try {
    const target = targetOf(post, "youtube");
    const videoUrl = networkVideoUrl(post);
    if (!target) throw new Error("post sem o texto do YouTube");
    if (!videoUrl) throw new Error("post sem a URL do vídeo");

    // Same guard as Instagram: a run that uploaded but died before the commit must not upload again.
    mediaId ??= (await client.recentUploads()).find((v) => sameCaption(v.title, target.title))?.id;
    const already = mediaId !== undefined;
    mediaId ??= await client.upload(await download(videoUrl), { title: target.title, description: target.description, aiLabel: post.aiLabel });

    const privacy = await client.privacy(mediaId);
    if (privacy !== "public") {
      throw new Error(privacy ? `o YouTube deixou o vídeo como ${privacy}: mude para público no YouTube Studio e rode social retry` : "o vídeo não está mais no canal");
    }

    let coverError: string | undefined;
    if (!already && post.uploaded?.cover) {
      // Never fails the target: the Short is already live with an automatic frame.
      const cover = post.uploaded.cover;
      await (async () => client.setThumbnail(mediaId, await download(cover)))().catch((e: unknown) => {
        coverError = e instanceof Error ? e.message : String(e);
      });
    }
    return { kind: already ? "already" : "published", mediaId, permalink: shortsUrl(mediaId), ...(coverError ? { coverError } : {}) };
  } catch (e) {
    return { kind: "error", message: e instanceof Error ? e.message : String(e), ...(mediaId ? { mediaId } : {}) };
  }
}

type Facebook = Pick<FacebookClient, "recentReels" | "state" | "start" | "upload" | "finish" | "waitPublished" | "setCover">;

export async function publishFacebook(client: Facebook, download: Download, post: SocialPost): Promise<TargetOutcome> {
  const target = targetOf(post, "facebook");
  let mediaId = target?.mediaId;
  try {
    const videoUrl = networkVideoUrl(post);
    if (!target) throw new Error("post sem o texto do Facebook");
    if (!videoUrl) throw new Error("post sem a URL do vídeo");

    // Same guard as the others. An upload that never got to publishing is invisible, so that one is sent again.
    mediaId ??= (await client.recentReels()).find((r) => sameCaption(r.description, target.description))?.id;
    if (mediaId) {
      const state = await client.state(mediaId);
      if (state.kind === "running") await client.waitPublished(mediaId);
      if (state.kind === "running" || state.kind === "published") return { kind: "already", mediaId, permalink: reelUrl(mediaId) };
    }

    const video = await download(videoUrl);
    const id = (mediaId = await client.start());
    await client.upload(id, video);
    await client.finish(id, { title: target.title, description: target.description, aiLabel: post.aiLabel });
    await client.waitPublished(id);

    let coverError: string | undefined;
    if (post.uploaded?.cover) {
      const cover = post.uploaded.cover;
      await (async () => client.setCover(id, await download(cover)))().catch((e: unknown) => {
        coverError = e instanceof Error ? e.message : String(e);
      });
    }
    return { kind: "published", mediaId: id, permalink: reelUrl(id), ...(coverError ? { coverError } : {}) };
  } catch (e) {
    return { kind: "error", message: e instanceof Error ? e.message : String(e), ...(mediaId ? { mediaId } : {}) };
  }
}

type Tiktok = Pick<BufferClient, "recentPosts" | "state" | "upload" | "create" | "waitSent">;

export async function publishTiktok(client: Tiktok, download: Download, post: SocialPost): Promise<TargetOutcome> {
  const target = targetOf(post, "tiktok");
  let mediaId = target?.mediaId;
  try {
    const videoUrl = networkVideoUrl(post);
    if (!target) throw new Error("post sem o texto do TikTok");
    if (!videoUrl) throw new Error("post sem a URL do vídeo");

    // Same guard as the others. A post Buffer failed to send never went out, so that one is created again.
    mediaId ??= (await client.recentPosts()).find((p) => sameCaption(p.text, target.description))?.id;
    if (mediaId) {
      const { kind } = await client.state(mediaId);
      if (kind === "running" || kind === "sent") return { kind: "already", mediaId, permalink: await client.waitSent(mediaId) };
    }

    const asset = await client.upload(await download(videoUrl), `${post.id}.mp4`);
    mediaId = await client.create(asset, { text: target.description, aiLabel: post.aiLabel });
    return { kind: "published", mediaId, permalink: await client.waitSent(mediaId) };
  } catch (e) {
    return { kind: "error", message: e instanceof Error ? e.message : String(e), ...(mediaId ? { mediaId } : {}) };
  }
}

function withTarget(post: SocialPost, name: TargetName, target: SocialTarget): SocialPost {
  return post.type === "reel" ? { ...post, targets: { ...post.targets, [name]: target } } : post;
}

export function applyTargetOutcome(post: SocialPost, name: TargetName, outcome: TargetOutcome, now: Date): SocialPost {
  const target = targetOf(post, name);
  if (!target) return post;
  const { error: _drop, ...rest } = target;
  if (outcome.kind === "error") {
    return withTarget(post, name, { ...rest, status: "erro", error: outcome.message, ...(outcome.mediaId ? { mediaId: outcome.mediaId } : {}) });
  }
  return withTarget(post, name, { ...rest, status: "publicado", mediaId: outcome.mediaId, permalink: outcome.permalink, publishedAt: toIsoOffset(now) });
}

/** Opens a failed network again for the next run; the video id stays, so a video already sent is only checked. */
export function retryTarget(post: SocialPost, name: TargetName): SocialPost {
  const target = targetOf(post, name);
  if (target?.status !== "erro") throw new Error(`${post.id}: ${name} não está com erro`);
  if (post.mediaRemovedAt) throw new Error(`${post.id}: a mídia já saiu do release`);
  const { error: _e, status: _s, ...rest } = target;
  return withTarget(post, name, rest);
}
