import { CONTENT_PAGES, contentPath, PLACE_PAGES, placePagePath } from "@/content/pages";
import { fromThisSite } from "../evento/event";

/**
 * "Este guia ajudou?" (06/12/2026, tech lead): like, dislike and share counted per page and day (guide_votes).
 * Nothing about the person; the vote itself and the saved guides stay on the device.
 */
export const GUIDE_VOTE_KINDS = ["like", "dislike", "share"] as const;
export type GuideVoteKind = (typeof GUIDE_VOTE_KINDS)[number];

const PATHS = new Set([...CONTENT_PAGES.map(contentPath), ...PLACE_PAGES.map(placePagePath)]);

export const GUIDE_VOTE_UPSERT = "INSERT INTO guide_votes (day, path, kind, n) VALUES (?1, ?2, ?3, 1) ON CONFLICT (day, path, kind) DO UPDATE SET n = n + 1";
/** Counts older than 24 months go (privacy page); run on ~1% of writes. */
export const GUIDE_VOTE_PRUNE = "DELETE FROM guide_votes WHERE day < date('now', '-24 months')";

/** The vote as stored, or null: only a published guide or place page, a known kind, from this site. */
export function readGuideVote(body: unknown, headers: Headers, siteHost: string): { path: string; kind: GuideVoteKind } | null {
  if (!fromThisSite(headers, siteHost)) return null;
  if (!body || typeof body !== "object") return null;
  const { path, kind } = body as Record<string, unknown>;
  if (typeof path !== "string" || !PATHS.has(path)) return null;
  if (!GUIDE_VOTE_KINDS.includes(kind as GuideVoteKind)) return null;
  return { path, kind: kind as GuideVoteKind };
}
