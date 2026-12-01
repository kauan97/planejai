import type { PlaceDraft } from "../schemas";

/**
 * Adds a batch's drafts to the drafts by kind. An id already there is kept untouched (it may carry the
 * travel-critic review), unless `force`. Returns how many were added and how many existing were kept.
 */
export function mergeDrafts(byKind: Map<string, Map<string, PlaceDraft>>, batch: PlaceDraft[], force = false): { added: number; kept: number } {
  let added = 0;
  let kept = 0;
  for (const d of batch) {
    if (!byKind.has(d.kind)) byKind.set(d.kind, new Map());
    const drafts = byKind.get(d.kind)!;
    if (drafts.has(d.id) && !force) {
      kept += 1;
      continue;
    }
    if (!drafts.has(d.id)) added += 1;
    drafts.set(d.id, d);
  }
  return { added, kept };
}
