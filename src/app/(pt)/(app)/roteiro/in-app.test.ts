import { describe, expect, it } from "vitest";
import { chromeIntent, inAppBrowser, ownLink } from "./in-app";

const IG_IOS = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22B83 Instagram 360.0.0.30.109 (iPhone15,3; iOS 18_1; pt_BR; pt; scale=3.00; 1290x2796; 123456789)";
const IG_ANDROID = "Mozilla/5.0 (Linux; Android 14; SM-A546E Build/UP1A.231005.007; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.39 Mobile Safari/537.36 Instagram 360.0.0.30.109 Android (34/14; 450dpi; 1080x2340; samsung; SM-A546E; a54x; s5e8835; pt_BR; 123456789)";
const FB_IOS = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/470.0.0.40.94;FBBV/123]";
const TIKTOK = "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0 Mobile Safari/537.36 musical_ly_2023405030 BytedanceWebview/d8a21c6";
const SAFARI = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const CHROME_ANDROID = "Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";

describe("inAppBrowser", () => {
  it("finds the social apps' browsers and the platform", () => {
    expect(inAppBrowser(IG_IOS)).toEqual({ app: "Instagram", android: false });
    expect(inAppBrowser(IG_ANDROID)).toEqual({ app: "Instagram", android: true });
    expect(inAppBrowser(FB_IOS)).toEqual({ app: "Facebook", android: false });
    expect(inAppBrowser(TIKTOK)).toEqual({ app: "TikTok", android: true });
  });

  it("leaves the real browsers alone, where window.print() works", () => {
    expect(inAppBrowser(SAFARI)).toBeNull();
    expect(inAppBrowser(CHROME_ANDROID)).toBeNull();
  });
});

describe("chromeIntent", () => {
  const HREF = "https://roteirosc.com.br/roteiro?destino=bombinhas&dias=4&a=2";
  const fallback = (url: string) => `S.browser_fallback_url=${encodeURIComponent(url)}`;
  it("keeps the path and the whole query (the itinerary lives in it); without Chrome, falls back to the same page", () => {
    expect(chromeIntent(HREF)).toBe(`intent://roteirosc.com.br/roteiro?destino=bombinhas&dias=4&a=2#Intent;scheme=https;package=com.android.chrome;${fallback(HREF)};end`);
  });
  it("carries the pass and the channel to Chrome, but the fallback never gets the pass", () => {
    const out = chromeIntent(HREF, { pass: "abc.def.123", via: "instagram" });
    expect(out).toContain("&via=instagram&passe=abc.def.123#Intent");
    expect(out).toContain(fallback(`${HREF}&via=instagram`));
  });
});

describe("ownLink", () => {
  it("drops the pass and the hash, and adds the channel only when the link has none", () => {
    expect(ownLink("https://roteirosc.com.br/roteiro?dias=4&passe=x.y.1#dia-2", "instagram")).toBe("https://roteirosc.com.br/roteiro?dias=4&via=instagram");
    expect(ownLink("https://roteirosc.com.br/roteiro?dias=4&via=google", "instagram")).toBe("https://roteirosc.com.br/roteiro?dias=4&via=google");
    expect(ownLink("https://roteirosc.com.br/roteiro?dias=4", null)).toBe("https://roteirosc.com.br/roteiro?dias=4");
  });
});
