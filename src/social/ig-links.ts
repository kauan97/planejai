/**
 * /ig, the fixed link in the Instagram bio (tech lead, 19/12/2026: changing the bio link for every reel was too much
 * manual work, and Instagram makes no link clickable in a caption or comment). Lists the guides of the posts already
 * out, newest first. Pure: the page reads the queue from GitHub (github.ts) and calls this.
 */
import type { SocialPost } from "./schema";

export const IG_LINKS_MAX = 12;

export type IgLink = { id: string; label: string; href: string; publishedAt: string; type: SocialPost["type"] };

/** `via` is capped at 40 characters by the funnel script (via-script.ts). */
export const igVia = (id: string) => `ig-bio-${id}`.slice(0, 40);

export function igLinks(posts: (SocialPost | null)[]): IgLink[] {
  const seen = new Set<string>();
  return posts
    .filter((p): p is SocialPost & { link: NonNullable<SocialPost["link"]>; publishedAt: string } => !!p && p.status === "publicado" && !!p.publishedAt && !!p.link)
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
    .filter((p) => (seen.has(p.link.path) ? false : (seen.add(p.link.path), true))) // the same guide once, at its newest post
    .slice(0, IG_LINKS_MAX)
    .map((p) => ({ id: p.id, label: p.link.label, href: `${p.link.path}?via=${igVia(p.id)}`, publishedAt: p.publishedAt, type: p.type }));
}
