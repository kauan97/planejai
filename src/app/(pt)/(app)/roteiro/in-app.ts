/**
 * Social apps' in-app browsers ignore window.print(): "Baixar PDF" did nothing there, with no error (tech lead,
 * 20/12/2026, after the reel 06 went viral: 17 itineraries, 0 PDFs). These are detected by their user agent, and the
 * button explains how to open the itinerary in the phone's own browser instead.
 */
export type InApp = { app: "Instagram" | "Facebook" | "TikTok"; android: boolean };

export function inAppBrowser(ua: string): InApp | null {
  const app = /Instagram/i.test(ua)
    ? "Instagram"
    : /FBAN|FBAV|FB_IAB|FBIOS/.test(ua)
      ? "Facebook"
      : /musical_ly|BytedanceWebview|TikTok/i.test(ua)
        ? "TikTok"
        : null;
  return app ? { app, android: /Android/i.test(ua) } : null;
}

/** The person's own link, to paste in another browser: where the visit came from goes along, the pass (track.ts) never does. */
export function ownLink(href: string, via?: string | null): string {
  const u = new URL(href);
  u.searchParams.delete("passe");
  if (via && !u.searchParams.has("via")) u.searchParams.set("via", via);
  u.hash = "";
  return u.toString();
}

/**
 * Android: an intent link opens the same page in Chrome, leaving the app's browser (the state is in the URL). `pass`
 * (track.ts makePass) keeps the visit the same person and itinerary there. Without Chrome, the page stays where it is.
 */
export function chromeIntent(href: string, opts: { pass?: string | null; via?: string | null } = {}): string {
  const own = ownLink(href, opts.via);
  const u = new URL(own);
  if (opts.pass) u.searchParams.set("passe", opts.pass);
  return `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=${u.protocol.replace(":", "")};package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(own)};end`;
}
