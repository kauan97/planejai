/**
 * How far a guide was read (23/12/2026, tech lead: which guides people read, and where a trigger to the planner fits).
 * Pure, so the thresholds are tested (guide-reads.test.ts); GuideReads.tsx measures and sends.
 */
export type ReadMark = "meio" | "fim";

/**
 * Marks reached, from the positions on screen: `textTop` (top of the article), `endTop` (the marker right after the
 * text, before "Este guia ajudou?") and the viewport height. The middle is half the text above the bottom of the screen;
 * the end is the marker on screen. Reaching the end also counts the middle (a jump from the table of contents).
 */
export function readMarks(textTop: number, endTop: number, viewport: number): ReadMark[] {
  const length = endTop - textTop;
  if (endTop <= viewport) return ["meio", "fim"];
  if (length > 0 && viewport - textTop >= length / 2) return ["meio"];
  return [];
}

/** A link that opens the planner (Portuguese or Spanish route), from a guide: a click on a trigger. */
export const isPlannerLink = (href: string, base: string): boolean => {
  try {
    return /^\/(es\/)?planejar\/?$/.test(new URL(href, base).pathname);
  } catch {
    return false;
  }
};
