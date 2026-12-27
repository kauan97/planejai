/**
 * What "Conte sua viagem" understood, kept only in this tab (sessionStorage) for the "Entendi" card of the
 * form, and the text being written (02/12/2026: going back home keeps it). Both stay in this browser tab:
 * nothing is sent anywhere, and closing the tab forgets them.
 */
export type TellSummary = { chips: string[]; outside: string[]; kidsWithoutAge: number; originAsked: string | null; originFound: string | null; unused?: string[];
  /** Nothing about when (no month, window, long weekend or date): the "Entendi" card offers the dates (08/12/2026). */
  noDates?: boolean;
  /** All the children: those of the text, then those the form was sent with. */
  kids?: number;
};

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

/** How many children the form still owes an age: those of the text beyond the ages the address already has. */
export const kidsOwed = (tell: TellSummary | null, ages: number): number => Math.max(0, Math.min(8, tell?.kids ?? 0) - ages);

/** The form was sent with these children, all with an age: the card stops asking, and coming back keeps their number. */
export function settleKids(kids: number): void {
  const tell = readTell();
  if (tell) saveTell({ ...tell, kids, kidsWithoutAge: 0 });
}

export function clearTell(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Nothing stored or storage blocked: nothing to clear.
  }
}

const DRAFT_KEY = "planejai:conte-texto";

/** The text of "Conte sua viagem" as last typed in this tab (restored when the traveler comes back home). */
export function readTellDraft(): string {
  try {
    return sessionStorage.getItem(DRAFT_KEY) ?? "";
  } catch {
    return "";
  }
}

export function saveTellDraft(text: string): void {
  try {
    if (text) sessionStorage.setItem(DRAFT_KEY, text);
    else sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    // Storage blocked: the text just is not restored.
  }
}
