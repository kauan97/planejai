/**
 * Place reasons on the public guides. The reviewed drafts cite their source inline ("segundo o OSM"),
 * which is right for review but reads badly in a guide (sources are listed at the end of the page and in
 * /creditos), and some mention opening days or hours, which the guides never print.
 */
const SOURCE_PHRASES: [RegExp, string][] = [
  [/\b(?:marcad|registrad|mapead)[ao]s? no OSM como\b/gi, "com"],
  [/,?\s*\b(?:segundo|conforme|de acordo com) o OSM\b/gi, ""],
  [/\s*\b(?:marcad|registrad|mapead)[ao]s? no OSM\b/gi, ""],
  [/\s*\(OSM\)/g, ""],
  [/\s*\bno OSM\b/gi, ""],
];
/** Opening days or hours ("aberta à noite", "aberto de segunda a sábado", "das 8h"), not "mar aberto". */
const HOURS = /\b(?:abert[oa]s?|fecha(?:d[oa])?s?|funciona)\s+(?:à|às|ao|aos|de|das|do|dos|o dia|todos|diariamente|só|somente|apenas)\b|\b(?:segunda|terça|quarta|quinta|sexta|sábado|domingo)s?(?:-feira)?\b|\b\d{1,2}h\d{0,2}\b/i;

/** The sentence without its inline source ("segundo o OSM"): sources live in /creditos. Used by the itinerary too. */
export function stripSource(text: string): string {
  let out = text;
  for (const [re, by] of SOURCE_PHRASES) out = out.replace(re, by);
  return out.replace(/\s+([,.])/g, "$1").replace(/\s{2,}/g, " ").trim();
}

export function guideReason(text: string | null | undefined): string | null {
  if (!text) return null;
  const out = stripSource(text);
  return HOURS.test(out) ? null : out;
}
