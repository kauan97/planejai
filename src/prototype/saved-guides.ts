/**
 * Guides saved and voted on this device (06/12/2026, tech lead): "Salvar" never leaves the browser
 * (localStorage, like the saved trips); the like/dislike is kept here too, so the article shows it again on
 * the next visit. Only the anonymous counts go to D1 (/api/guia).
 */
export type SavedGuide = { path: string; title: string; savedAt: string };
export type GuideVote = "like" | "dislike";

const SAVED_KEY = "planejai:guias-salvos:v1";
const VOTES_KEY = "planejai:guias-votos:v1";

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    // The header's "Minhas viagens" button listens (same tab; other tabs get the storage event).
    if (key === SAVED_KEY && typeof window !== "undefined") window.dispatchEvent(new Event("planejai:viagens"));
  } catch {
    // Private mode or a full storage: the button still works for this visit.
  }
}

/** Newest first. */
export const listSavedGuides = (): SavedGuide[] => read<SavedGuide[]>(SAVED_KEY, []).filter((g) => typeof g?.path === "string" && typeof g?.title === "string");

export const isGuideSaved = (path: string) => listSavedGuides().some((g) => g.path === path);

/** Saves or removes; returns whether it is saved now. */
export function toggleSavedGuide(path: string, title: string, now = new Date()): boolean {
  const list = listSavedGuides();
  if (list.some((g) => g.path === path)) {
    write(SAVED_KEY, list.filter((g) => g.path !== path));
    return false;
  }
  write(SAVED_KEY, [{ path, title, savedAt: now.toISOString() }, ...list].slice(0, 200));
  return true;
}

export const removeSavedGuide = (path: string) => write(SAVED_KEY, listSavedGuides().filter((g) => g.path !== path));

export const guideVote = (path: string): GuideVote | null => read<Record<string, GuideVote>>(VOTES_KEY, {})[path] ?? null;

/** Sets the vote (null clears it). */
export function setGuideVote(path: string, vote: GuideVote | null): void {
  const votes = read<Record<string, GuideVote>>(VOTES_KEY, {});
  if (vote) votes[path] = vote;
  else delete votes[path];
  write(VOTES_KEY, votes);
}
