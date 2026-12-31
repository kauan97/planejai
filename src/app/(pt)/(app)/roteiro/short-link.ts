/**
 * Short link (06/12/2026, docs/desenho-d1-gravacao.md): `/r/<code>` from /api/link, for the PDF QR code and
 * for "Compartilhar". Without network or D1 everything falls back to the long link; nothing waits long.
 * The QR code is drawn in the browser (uqr, loaded only on "Baixar PDF").
 */
import { shareQuery } from "@/prototype/share-query";

export type ShortLink = { url: string; label: string; qrSvg: string };
export type ShortVia = "qr" | "wa" | "link";

export const SHORT_LINK_EVENT = "roteirosc:short-link";
const TIMEOUT_MS = 1500;
/** One request per itinerary state (the same query always gets the same code). */
const codes = new Map<string, Promise<string | null>>();
let current: ShortLink | null = null;

/** The short link prepared for the PDF of the itinerary on screen, if any (read by the print layout). */
export const currentShortLink = () => current;

/** QR renderer, loaded by "Baixar PDF" (the day maps' codes in the PDF); null before that (Ctrl+P: links only). */
let renderQr: ((text: string) => string) | null = null;
/** One drawing per text: a swap changes one day, the other days' codes stay the same. */
const drawnQrs = new Map<string, string>();
export function qrSvg(text: string): string | null {
  if (!renderQr) return null;
  let svg = drawnQrs.get(text);
  if (svg === undefined) drawnQrs.set(text, (svg = renderQr(text)));
  return svg;
}

/** Loads the QR renderer (small chunk); the print layout calls it when idle, so Ctrl+P also gets the codes. */
export function loadQr(): Promise<boolean> {
  if (renderQr) return Promise.resolve(true);
  return import("uqr")
    .then(({ renderSVG }) => {
      renderQr = (text) => renderSVG(text, { border: 1, ecc: "L" });
      return true;
    })
    .catch(() => false);
}

function viewQuery(): {
  key: string;
  body: { path: "/r" | "/es/r"; query: string };
} {
  const url = new URL(window.location.href);
  const body = {
    path: url.pathname.startsWith("/es/")
      ? ("/es/r" as const)
      : ("/r" as const),
    query: shareQuery(url.searchParams),
  };
  return { key: `${body.path}?${body.query}`, body };
}

async function fetchCode(body: {
  path: string;
  query: string;
}): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch("/api/link", {
      method: "POST",
      body: JSON.stringify(body),
      signal: controller.signal,
      headers: { "content-type": "text/plain" },
    });
    if (!res.ok) return null;
    const { code } = (await res.json()) as { code: unknown };
    return typeof code === "string" && /^[0-9A-Za-z]{7,9}$/.test(code)
      ? code
      : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Starts (or reuses) the request for the current itinerary's code; failures are forgotten so a retry can work. */
export function requestShortCode(): Promise<string | null> {
  const { key, body } = viewQuery();
  // A pregnant traveler (gest=1) is sensitive data: never stored in the D1, so no short link; the long link works.
  if (new URLSearchParams(body.query).get("gest") === "1") return Promise.resolve(null);
  let pending = codes.get(key);
  if (!pending) {
    pending = fetchCode(body).then((code) => {
      if (!code) codes.delete(key);
      return code;
    });
    codes.set(key, pending);
  }
  return pending;
}

const shortUrl = (code: string, via: ShortVia) =>
  `${window.location.origin}/r/${code}${via === "qr" ? "" : `?via=${via}`}`;

/**
 * Short link for sharing, or null if it is not ready within `waitMs`. Kept short on purpose: the share sheet
 * and the clipboard need the tap to be recent (Safari), so the caller falls back to the long link.
 */
export async function shortShareUrl(
  via: Exclude<ShortVia, "qr">,
  waitMs = 600,
): Promise<string | null> {
  const code = await Promise.race([
    requestShortCode(),
    new Promise<null>((done) => setTimeout(() => done(null), waitMs)),
  ]);
  return code ? shortUrl(code, via) : null;
}

/** Prepares the PDF's short link and QR code; resolves null (long link stays) on any failure. */
export async function prepareShortLink(): Promise<ShortLink | null> {
  const [code] = await Promise.all([requestShortCode(), loadQr()]);
  let link: ShortLink | null = null;
  if (code) {
    try {
      const { renderSVG } = await import("uqr");
      const url = shortUrl(code, "qr");
      link = {
        url,
        label: `${window.location.host}/r/${code}`,
        qrSvg: renderSVG(url, { border: 1, ecc: "M" }),
      };
    } catch {
      link = null;
    }
  }
  current = link;
  window.dispatchEvent(new CustomEvent(SHORT_LINK_EVENT));
  return link;
}
