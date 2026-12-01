/**
 * What "Conte sua viagem" understood, kept only in this tab (sessionStorage) for the "Entendi" card
 * of the form. The free text itself is never stored: just the summary chips.
 */
export type TellSummary = { chips: string[]; outside: string[]; kidsWithoutAge: number; originAsked: string | null; originFound: string | null };

const KEY = "planejai:entendi";

export function saveTell(summary: TellSummary): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(summary));
  } catch {
    // Private mode or blocked storage: the form still works, just without the card.
  }
}

export function readTell(): TellSummary | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as TellSummary) : null;
  } catch {
    return null;
  }
}
