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

// Favicon (21/12/2026, tech lead: the same map of SC as the profile picture): the white state and island with the
// orange pin on the profile's blue gradient. No dashed route: at 16 px it turns into a smudge.
const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><defs><radialGradient id="g" cx="50%" cy="32%" r="75%"><stop offset="0" stop-color="#1f95d6"/><stop offset=".55" stop-color="${BRAND}"/><stop offset="1" stop-color="#06486d"/></radialGradient></defs><rect width="32" height="32" rx="7" fill="url(#g)"/><svg x="1.5" y="3.2" width="29" height="25.6" viewBox="-12 -40 534.5 431.8"><path d="${STATE}" fill="#fff" stroke="#fff" stroke-width="10" stroke-linejoin="round"/><path d="${ISLAND}" fill="#fff" stroke="#fff" stroke-width="10" stroke-linejoin="round"/>${pin("#fff")}</svg></svg>\n`;
writeFileSync("src/app/icon.svg", icon);

const page = (w, h, body) => `<!doctype html><html><head><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Inter:wght@500;800&display=block" rel="stylesheet"><style>*{margin:0;box-sizing:border-box}body{width:${w}px;height:${h}px;overflow:hidden;font-family:Inter,sans-serif}</style></head><body>${body}</body></html>`;

const og = page(1200, 630, `<div style="position:relative;width:1200px;height:630px;background:#f6f9fb;padding:72px 80px">
  <div style="height:64px">${lockup("#f6f9fb", INK).replace("<svg ", '<svg style="height:64px;width:auto" ')}</div>
  <h1 style="margin-top:72px;max-width:760px;font-weight:800;font-size:64px;line-height:1.08;letter-spacing:-0.03em;color:${INK}">Diz quem vai e quanto quer gastar. A gente monta o roteiro.</h1>
  <p style="margin-top:28px;font-weight:500;font-size:28px;color:#4d5f6c">Santa Catarina, do litoral à serra · grátis e sem cadastro</p>
  <svg style="position:absolute;right:-40px;bottom:-30px;width:470px;opacity:.12" viewBox="-12 -40 534.5 431.8"><path d="${STATE}" fill="${BRAND}"/><path d="${ISLAND}" fill="${BRAND}"/></svg>
</div>`);

// Profile picture (15/12/2026): the video cover's blue (radial gradient, soft blobs, dot grid) with the white state,
// blue route and orange pin. Square; the networks crop the circle, so the symbol stays inside it.
const profile = page(1080, 1080, `<div style="position:relative;width:1080px;height:1080px;overflow:hidden;background:radial-gradient(circle at 50% 32%,#1f95d6 0,#0b6fa4 55%,#06486d 100%);display:grid;place-items:center">
  <div style="position:absolute;width:620px;height:620px;left:-230px;top:-200px;border-radius:50%;background:#59c2f2;filter:blur(110px);opacity:.55"></div>
  <div style="position:absolute;width:560px;height:560px;right:-260px;bottom:-200px;border-radius:50%;background:#ff9d3b;filter:blur(110px);opacity:.4"></div>
  <div style="position:absolute;inset:0;background-image:radial-gradient(rgb(255 255 255/.12) 3px,transparent 3.2px);background-size:54px 54px"></div>
  <svg style="position:relative;width:790px;margin-top:30px;filter:drop-shadow(0 18px 30px rgb(0 0 0/.25))" viewBox="-12 -40 534.5 431.8">
    <path d="${STATE}" fill="#fff" stroke="#fff" stroke-width="5" stroke-linejoin="round"/><path d="${ISLAND}" fill="#fff" stroke="#fff" stroke-width="5" stroke-linejoin="round"/>
    <path d="${ROUTE}" fill="none" stroke="${BRAND}" stroke-width="22" stroke-linecap="round" stroke-dasharray="30 30"/>${pin("#fff")}</svg></div>`);
// Home-screen icon (15/12/2026): the profile picture's symbol at 180 px; iOS and Android round the corners themselves.
const apple = page(180, 180, `<div style="position:relative;width:180px;height:180px;overflow:hidden;background:radial-gradient(circle at 50% 32%,#1f95d6 0,${BRAND} 55%,#06486d 100%);display:grid;place-items:center">
  <div style="position:absolute;width:100px;height:100px;left:-40px;top:-36px;border-radius:50%;background:#59c2f2;filter:blur(20px);opacity:.5"></div>
  <svg style="position:relative;width:150px;margin-top:6px;filter:drop-shadow(0 3px 5px rgb(0 0 0/.25))" viewBox="-12 -40 534.5 431.8">
    <path d="${STATE}" fill="#fff" stroke="#fff" stroke-width="5" stroke-linejoin="round"/><path d="${ISLAND}" fill="#fff" stroke="#fff" stroke-width="5" stroke-linejoin="round"/>
    <path d="${ROUTE}" fill="none" stroke="${BRAND}" stroke-width="22" stroke-linecap="round" stroke-dasharray="30 30"/>${pin("#fff")}</svg></div>`);

// Profile background (TikTok, 16/12/2026): the profile picture's blue with a dashed route and orange pins crossing the
// whole width. No text and nothing in the middle that matters: the network has no published size and crops freely,
// and the avatar covers the center.
const pinAt = (x, y, s) => `<g transform="translate(${x - 50 * s} ${y - 118 * s}) scale(${s})"><path d="${PIN}" fill="${DOT}" stroke="#fff" stroke-width="7" stroke-linejoin="round"/><circle cx="50" cy="37" r="12.5" fill="#fff"/></g>`;
const cover = page(1920, 1080, `<div style="position:relative;width:1920px;height:1080px;overflow:hidden;background:radial-gradient(ellipse at 50% 30%,#1f95d6 0,#0b6fa4 55%,#06486d 100%)">
  <div style="position:absolute;width:900px;height:900px;left:-300px;top:-420px;border-radius:50%;background:#59c2f2;filter:blur(140px);opacity:.5"></div>
  <div style="position:absolute;width:800px;height:800px;right:-280px;bottom:-420px;border-radius:50%;background:#ff9d3b;filter:blur(140px);opacity:.35"></div>
  <div style="position:absolute;inset:0;background-image:radial-gradient(rgb(255 255 255/.12) 3px,transparent 3.2px);background-size:54px 54px"></div>
  <svg style="position:absolute;inset:0;filter:drop-shadow(0 10px 18px rgb(0 0 0/.22))" width="1920" height="1080" viewBox="0 0 1920 1080">
    <path d="M-40 760 C 220 600, 380 520, 560 600 S 860 820, 1060 700 S 1360 380, 1560 470 S 1820 640, 1960 560" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="16" stroke-linecap="round" stroke-dasharray="34 30"/>
    <path d="M-40 300 C 260 220, 520 360, 760 300 S 1180 140, 1420 220 S 1760 330, 1960 260" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="10" stroke-linecap="round" stroke-dasharray="24 24"/>
    ${pinAt(250, 640, 0.9)}${pinAt(1560, 470, 1.05)}${pinAt(1830, 590, 0.7)}${pinAt(640, 640, 0.6)}
  </svg></div>`);

const browser = await chromium.launch();
const all = [[og, 1200, 630, "public/og.png"], [profile, 1080, 1080, "docs/marca/perfil-1080.png"], [apple, 180, 180, "src/app/apple-icon.png"], [cover, 1920, 1080, "docs/marca/capa-1920x1080.png"]];
// ONLY=perfil regenerates just the matching outputs (the others stay byte for byte).
for (const [html, w, h, out] of all.filter(([, , , o]) => !process.env.ONLY || o.includes(process.env.ONLY))) {
  const p = await browser.newPage({ viewport: { width: w, height: h } });
  await p.setContent(html, { waitUntil: "networkidle" });
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: out });
  await p.close();
  console.log("ok", out);
}
await browser.close();
