/**
 * The itinerary as first recommended (02/12/2026): "Desfazer alterações" shows after any change — a
 * preference in "Personalizar", a swap, a move, a free slot, a day trip — and goes back to exactly this.
 * Kept in this tab (sessionStorage): set when the traveler opens a version from the suggestions; a direct
 * link or a reload of a different trip starts from the URL it opened with.
 */
const KEY = "planejai:roteiro-original";
/** View-only keys: they never count as a change. */
const VIEW_KEYS = new Set(["salva", "horarios", "ver"]);
/** What makes it the same trip (who, how long, from where, when, which version). */
const IDENTITY = ["destino", "dias", "de", "adultos", "criancas", "idosos", "mes", "inicio", "versao"];

export function normalizeSearch(search: string): string {
  const p = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  return [...p.entries()]
    .filter(([k, v]) => !VIEW_KEYS.has(k) && v !== "")
    .sort(([a, va], [b, vb]) => (a === b ? (va < vb ? -1 : 1) : a < b ? -1 : 1))
    .map(([k, v]) => `${k}=${v}`)
    .join("&");
}

const identity = (search: string) => {
  const p = new URLSearchParams(search);
  return IDENTITY.map((k) => p.get(k) ?? "").join("|");
};

export function rememberOriginal(search: string): void {
  try {
    sessionStorage.setItem(KEY, normalizeSearch(search));
  } catch {
    // Storage blocked: the itinerary keeps the URL it opened with as the original.
  }
}

/** The original for the trip now on screen: the stored one when it is this trip, else the current URL. */
export function originalFor(current: string): string {
  const now = normalizeSearch(current);
  try {
    const stored = sessionStorage.getItem(KEY);
    if (stored && identity(stored) === identity(now)) return stored;
    sessionStorage.setItem(KEY, now);
  } catch {
    // Storage blocked: fall back to the URL it opened with.
  }
  return now;
}
