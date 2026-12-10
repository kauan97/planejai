/** Reasons as one paragraph (09/12/2026): each ends with a single period ("Cozinha: regional. Combina com…"). */
export function joinSentences(parts: readonly string[]): string {
  return parts
    .map((p) => p.trim().replace(/[.;:,\s]+$/, ""))
    .filter(Boolean)
    .map((p) => `${p}.`)
    .join(" ");
}
