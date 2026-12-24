/**
 * Free-text fields of "Cadastre seu negócio" that came wrong in the first approved submission (23/12/2026): the site
 * was a bare word (the Instagram, without the @) and the hours held an e-mail. Shared by the form and the server, so
 * both say the same; no zod here, the browser imports it.
 */

const EMAIL_IN = /[^\s@]+@[^\s@]+\.[a-z]{2,}/i;
const LINK_IN = /https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|br)\b/i;
const HANDLE = /^[a-z0-9._]{1,30}$/i;

/**
 * The business's site or Instagram, as a link: "@handle" and instagram.com/handle become the profile URL; a site
 * gets https and loses its query string. A bare word (is it a handle?), an e-mail or a broken link: false.
 */
export function siteLink(raw: string | undefined): string | null | false {
  const text = (raw ?? "").trim();
  if (!text) return null;
  if (EMAIL_IN.test(text)) return false;
  if (text.startsWith("@")) return HANDLE.test(text.slice(1)) ? `https://www.instagram.com/${text.slice(1).toLowerCase()}/` : false;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return false;
  }
  const host = url.hostname.toLowerCase().replace(/^(www|m)\./, "");
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(host)) return false;
  if (host === "instagram.com") {
    const handle = url.pathname.split("/").filter(Boolean)[0] ?? "";
    return HANDLE.test(handle) ? `https://www.instagram.com/${handle.toLowerCase()}/` : false;
  }
  return `https://${url.hostname.toLowerCase()}${url.pathname === "/" ? "" : url.pathname}`.slice(0, 200);
}

/** Hours are text ("check-in às 14h"), never an e-mail or a link: those go in their own fields. */
export const hoursProblem = (raw: string | undefined): boolean => {
  const text = (raw ?? "").trim();
  return Boolean(text) && (EMAIL_IN.test(text) || LINK_IN.test(text));
};
