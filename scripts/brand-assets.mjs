// Brand images from the logo in src/app/(pt)/(app)/_ui/Logo.tsx (06/12/2026): favicon (src/app/icon.svg), iPhone icon
// (src/app/apple-icon.png), share image (public/og.png) and the social profile picture (docs/marca/perfil-1080.png).
// Run after changing the logo: `node scripts/brand-assets.mjs` (needs Playwright's Chromium and internet for Inter).
import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const src = readFileSync("src/app/(pt)/(app)/_ui/Logo.tsx", "utf8");
const get = (name) => src.match(new RegExp(`const ${name} = "([^"]+)"`))[1];
const [STATE, ISLAND, ROTEIRO, SC, ROUTE, PIN] = ["STATE", "ISLAND", "ROTEIRO", "SC", "ROUTE", "PIN"].map(get);
const BRAND = "#0b6fa4", INK = "#0f2a3a", DOT = "#f08a1c";

const pin = (rim) => `<g transform="translate(162 -22) scale(2)"><path d="${PIN}" fill="${DOT}" stroke="${rim}" stroke-width="7" stroke-linejoin="round"/><circle cx="50" cy="37" r="12.5" fill="${rim}"/></g>`;
const symbol = (rim, route = true) => `<path d="${STATE}" fill="${BRAND}" stroke="${BRAND}" stroke-width="5" stroke-linejoin="round"/><path d="${ISLAND}" fill="${BRAND}" stroke="${BRAND}" stroke-width="5" stroke-linejoin="round"/>${route ? `<path d="${ROUTE}" fill="none" stroke="${rim}" stroke-width="22" stroke-linecap="round" stroke-dasharray="30 30"/>` : ""}${pin(rim)}`;
const lockup = (rim, ink) => `<svg viewBox="0 -104 738 128" xmlns="http://www.w3.org/2000/svg"><svg x="0" y="-103" width="156" height="126" viewBox="-12 -40 534.5 431.8" overflow="visible">${symbol(rim)}</svg><g transform="translate(181 0)"><path d="${ROTEIRO}" fill="${ink}"/><path d="${SC}" fill="${BRAND}"/></g></svg>`;

// Favicon: at 16 px the state is a blur, so the pin alone on the blue square.
const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="${BRAND}"/><g transform="translate(4.6 3.6) scale(.228)"><path d="${PIN}" fill="${DOT}" stroke="#fff" stroke-width="7" stroke-linejoin="round"/><circle cx="50" cy="37" r="12.5" fill="#fff"/></g></svg>\n`;
writeFileSync("src/app/icon.svg", icon);

const page = (w, h, body) => `<!doctype html><html><head><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Inter:wght@500;800&display=block" rel="stylesheet"><style>*{margin:0;box-sizing:border-box}body{width:${w}px;height:${h}px;overflow:hidden;font-family:Inter,sans-serif}</style></head><body>${body}</body></html>`;

const og = page(1200, 630, `<div style="position:relative;width:1200px;height:630px;background:#f6f9fb;padding:72px 80px">
  <div style="height:64px">${lockup("#f6f9fb", INK).replace("<svg ", '<svg style="height:64px;width:auto" ')}</div>
  <h1 style="margin-top:72px;max-width:760px;font-weight:800;font-size:64px;line-height:1.08;letter-spacing:-0.03em;color:${INK}">Diz quem vai e quanto quer gastar. A gente monta o roteiro.</h1>
  <p style="margin-top:28px;font-weight:500;font-size:28px;color:#4d5f6c">Santa Catarina, do litoral à serra · grátis e sem cadastro</p>
  <svg style="position:absolute;right:-40px;bottom:-30px;width:470px;opacity:.12" viewBox="-12 -40 534.5 431.8"><path d="${STATE}" fill="${BRAND}"/><path d="${ISLAND}" fill="${BRAND}"/></svg>
</div>`);

// Profile picture: square (the networks crop the circle); the symbol with room around it.
const profile = page(1080, 1080, `<div style="width:1080px;height:1080px;background:#f6f9fb;display:grid;place-items:center"><svg style="width:820px" viewBox="-12 -40 534.5 431.8">${symbol("#f6f9fb")}</svg></div>`);
const apple = page(180, 180, `<div style="width:180px;height:180px;background:${BRAND};display:grid;place-items:center"><svg style="width:100px" viewBox="0 0 100 100"><path d="${PIN}" fill="${DOT}" stroke="#fff" stroke-width="7" stroke-linejoin="round"/><circle cx="50" cy="37" r="12.5" fill="#fff"/></svg></div>`);

const browser = await chromium.launch();
for (const [html, w, h, out] of [[og, 1200, 630, "public/og.png"], [profile, 1080, 1080, "docs/marca/perfil-1080.png"], [apple, 180, 180, "src/app/apple-icon.png"]]) {
  const p = await browser.newPage({ viewport: { width: w, height: h } });
  await p.setContent(html, { waitUntil: "networkidle" });
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: out });
  await p.close();
  console.log("ok", out);
}
await browser.close();
