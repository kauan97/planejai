// Brand images from the owl logo (22/12/2026, tech lead): docs/marca/logo-coruja-1080.png, the burrowing owl with a
// suitcase over the white map of SC. Outputs: the site's logo symbol (public/marca/simbolo.webp, the owl and the whole
// map without the background, from docs/marca/logo-coruja-recorte.png: run scripts/brand-cutout.mjs first when the logo
// changes; 23/12/2026), favicon (src/app/icon.png, the owl with the suitcase alone, no background), iPhone icon (src/app/apple-icon.png), structured-data logo
// (public/marca/logo-512.png), share image (public/og.png, copied to src/app/(pt)/opengraph-image.png) and the profile picture (docs/marca/perfil-1080.png).
// Run after changing the logo: `node scripts/brand-assets.mjs` (needs Playwright's Chromium and internet for Inter).
// The previous map-and-pin symbol (option 7d, 06/12/2026) still lives in Logo.tsx's outlines and in docs/marca/.
import { readFileSync, copyFileSync } from "node:fs";
import { chromium } from "playwright";

const src = readFileSync("src/app/(pt)/(app)/_ui/Logo.tsx", "utf8");
const get = (name) => src.match(new RegExp(`const ${name} = "([^"]+)"`))[1];
const [ROTEIRO, SC] = ["ROTEIRO", "SC"].map(get);
const BRAND = "#0b6fa4", INK = "#0f2a3a";
const LOGO = "docs/marca/logo-coruja-1080.png";
const IMG = `data:image/png;base64,${readFileSync(LOGO).toString("base64")}`;
// the owl crop (x 140..960, y 20..840 of 1080) as a CSS background
const crop = (px) => `background:url(${IMG}) no-repeat;background-size:${(px * 1080) / 820}px;background-position:${(-px * 140) / 820}px ${(-px * 20) / 820}px`;
const wordmark = (ink) => `<svg viewBox="0 -104 557 128" style="height:64px;width:auto"><path d="${ROTEIRO}" fill="${ink}"/><path d="${SC}" fill="${BRAND}"/></svg>`;

const page = (w, h, body) => `<!doctype html><html><head><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Inter:wght@500;800&display=block" rel="stylesheet"><style>*{margin:0;box-sizing:border-box}html,body{background:transparent}body{width:${w}px;height:${h}px;overflow:hidden;font-family:Inter,sans-serif}</style></head><body>${body}</body></html>`;
const badge = (px, r) => page(px, px, `<div style="width:${px}px;height:${px}px;border-radius:${r}px;${crop(px)}"></div>`);

const og = page(1200, 630, `<div style="position:relative;width:1200px;height:630px;background:#f6f9fb;padding:72px 80px;overflow:hidden">
  <div style="display:flex;align-items:center;gap:22px;height:72px"><div style="width:72px;height:72px;border-radius:16px;${crop(72)}"></div>${wordmark(INK)}</div>
  <h1 style="margin-top:64px;max-width:600px;font-weight:800;font-size:54px;line-height:1.08;letter-spacing:-0.03em;color:${INK}">Diz quem vai e quanto quer gastar. A gente monta o roteiro.</h1>
  <p style="margin-top:28px;max-width:560px;font-weight:500;font-size:28px;color:#4d5f6c">Santa Catarina, do litoral à serra · grátis e sem cadastro</p>
  <div style="position:absolute;right:64px;top:95px;width:440px;height:440px;border-radius:40px;background:url(${IMG}) center/cover;box-shadow:0 24px 50px rgb(6 36 58/.25)"></div>
</div>`);
// the favicon (23/12/2026, tech lead): the owl with the suitcase, no map, no background (scripts/brand-cutout.mjs)
const OWL = `data:image/png;base64,${readFileSync("docs/marca/coruja-mala.png").toString("base64")}`;
const owlIcon = page(96, 96, `<div style="width:96px;height:96px;background:url(${OWL}) center/contain no-repeat"></div>`);
const apple = page(180, 180, `<div style="width:180px;height:180px;background:url(${IMG}) center/cover"></div>`);
const big = page(512, 512, `<div style="width:512px;height:512px;background:url(${IMG}) center/cover"></div>`);

copyFileSync(LOGO, "docs/marca/perfil-1080.png");
const browser = await chromium.launch();
// the symbol: 192 px tall covers the 34–45 px it is shown at on a 4× screen; its width/height ratio is in Logo.tsx
if (!process.env.ONLY || "public/marca/simbolo.webp".includes(process.env.ONLY)) {
  const { default: sharp } = await import("sharp");
  const info = await sharp("docs/marca/logo-coruja-recorte.png").resize({ height: 192 }).webp({ quality: 88, alphaQuality: 100 }).toFile("public/marca/simbolo.webp");
  console.log("ok public/marca/simbolo.webp", `${info.width}×${info.height}`);
}
const all = [[og, 1200, 630, "public/og.png"], [apple, 180, 180, "src/app/apple-icon.png"], [big, 512, 512, "public/marca/logo-512.png"], [owlIcon, 96, 96, "src/app/icon.png"]];
for (const [html, w, h, out] of all.filter(([, , , o]) => !process.env.ONLY || o.includes(process.env.ONLY))) {
  const p = await browser.newPage({ viewport: { width: w, height: h } });
  await p.setContent(html, { waitUntil: "networkidle" });
  await p.evaluate(() => document.fonts.ready);
  if (out.endsWith(".webp")) {
    const png = await p.screenshot({ omitBackground: true });
    const { default: sharp } = await import("sharp");
    await sharp(png).webp({ quality: 88 }).toFile(out);
  } else await p.screenshot({ path: out, omitBackground: true });
  await p.close();
  if (out === "public/og.png") copyFileSync(out, "src/app/(pt)/opengraph-image.png"); // the Portuguese pages' file-based card
  console.log("ok", out);
}
await browser.close();
