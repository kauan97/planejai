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

/** Android: an intent link opens the same page in Chrome, leaving the app's browser (the state is in the URL). */
export function chromeIntent(href: string): string {
  const u = new URL(href);
  return `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=${u.protocol.replace(":", "")};package=com.android.chrome;end`;
}
