/**
 * Stable slugs. A slug is a public URL, so once assigned to an OSM object it never
 * changes, even if the name changes in OSM. The mapping lives in ids.json.
 */

export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " e ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export type SlugRequest = {
  /** All OSM refs of the object (primary first); a hit on any of them reuses the slug. */
  refs: string[];
  name: string;
  /** Used to disambiguate collisions, e.g. "praia-do-forte-jurere". */
  qualifier?: string | null;
};

/**
 * Assigns slugs to `requests` in order, reusing `existing` (ref → slug) first.
 * Returns the full mapping for every ref in the requests plus the untouched old ones.
 * Old mappings are kept even when the object disappeared from OSM, so a slug is never reused
 * for a different place. `reserved` holds slugs renamed away (slug-renames.json): taken forever.
 */
export function assignSlugs(requests: SlugRequest[], existing: Record<string, string>, reserved: readonly string[] = []): {
  slugs: string[];
  map: Record<string, string>;
} {
  const map: Record<string, string> = { ...existing };
  const taken = new Set([...Object.values(existing), ...reserved]);
  const slugs: string[] = new Array<string>(requests.length);
  const pending: number[] = [];

  // First pass: reuse known slugs, so a new object can never steal an existing URL.
  requests.forEach((request, index) => {
    const known = request.refs.map((ref) => existing[ref]).find((slug) => slug !== undefined);
    if (known) slugs[index] = known;
    else pending.push(index);
  });

  for (const index of pending) {
    const request = requests[index]!;
    const base = slugify(request.name) || "lugar";
    const qualified = request.qualifier ? `${base}-${slugify(request.qualifier)}` : null;
    const idSuffix = `${base}-${request.refs[0]!.split("/")[1]}`;
    const slug = [base, qualified, idSuffix].find((candidate) => candidate && !taken.has(candidate)) ?? idSuffix;
    taken.add(slug);
    slugs[index] = slug;
  }

  requests.forEach((request, index) => {
    for (const ref of request.refs) map[ref] = slugs[index]!;
  });

  return { slugs, map: sortKeys(map) };
}

export function sortKeys<T>(record: Record<string, T>): Record<string, T> {
  return Object.fromEntries(Object.entries(record).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}
