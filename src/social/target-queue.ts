/**
 * The queue of the other networks (YouTube, Facebook, TikTok). While reels are waiting there with a time of their own,
 * a newly approved reel takes the next free slot after them instead of going out with Instagram (tech lead,
 * 27/12/2026: the best reels go first and the new ones stand by). With no one waiting, it goes out with the post.
 */
import { openTargets, targetOf, type SocialPost } from "./schema";

/** Reel times in Brasília (UTC-3 all year), as minutes of the day: 11h45 and 17h45. */
const SLOT_MINUTES = [11 * 60 + 45, 17 * 60 + 45];
const MINUTE = 60_000;
const DAY = 86_400_000;
const BRT = 3 * 3_600_000;

/** The first slot strictly after `t`. */
export function slotAfter(t: number): string {
  const day = Math.floor((t - BRT) / DAY) * DAY;
  const local = [day, day + DAY].flatMap((d) => SLOT_MINUTES.map((m) => d + m * MINUTE)).find((s) => s > t - BRT)!;
  return `${new Date(local).toISOString().slice(0, 19)}-03:00`;
}

/** The time for this post's networks, or undefined to go out with the post. A time already set is kept. */
export function nextTargetSlot(post: SocialPost, queue: SocialPost[]): string | undefined {
  const open = openTargets(post);
  if (!open.length || open.some((name) => targetOf(post, name)?.publishAt)) return undefined;
  const last = Math.max(
    ...queue
      .filter((p) => p.id !== post.id)
      .flatMap((p) => openTargets(p).map((name) => Date.parse(targetOf(p, name)?.publishAt ?? "")))
      .filter((t) => !Number.isNaN(t)),
  );
  return last >= Date.parse(post.publishAt) ? slotAfter(last) : undefined;
}

export function withTargetTime(post: SocialPost, publishAt: string): SocialPost {
  if (post.type !== "reel" || !post.targets) return post;
  const targets = { ...post.targets };
  for (const name of openTargets(post)) targets[name] = { ...targets[name]!, publishAt };
  return { ...post, targets };
}
