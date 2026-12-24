#!/usr/bin/env node
/**
 * The app's print for the approval e-mail (docs/desenho-hospedagem-cadastrada.md, 24/12/2026): two phone screens side
 * by side, the itinerary's first day and the business's own card in "Onde ficar", from the local app (`npm run dev`).
 * Saved to .cache/negocios/print-<id>.jpg and, with --upload, to R2 (roteirosc-negocios/negocios/print/<id>.jpg), where
 * /admin/negocios picks it up when it sends the e-mail.
 *
 *   node scripts/business-print.mjs --id=3 --stay=refugio-chales --url="/roteiro?destino=bombinhas&adultos=2&dias=4" [--upload]
 *
 * --stay is the place id of the card (lodging); without it the second screen is the first stop of the business on the
 * days (--stop=<place id>). The test device is internal (planejai:interno), so nothing is counted.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import sharp from "sharp";

const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? null;
const id = Number(arg("id"));
const url = arg("url");
const stay = arg("stay");
const stop = arg("stop");
const origin = arg("origin") ?? "http://localhost:3000";
if (!Number.isInteger(id) || id <= 0 || !url?.startsWith("/roteiro?") || (!stay && !stop)) {
  console.error('uso: --id=<envio> --url="/roteiro?..." (--stay=<id> | --stop=<id>) [--upload]');
  process.exit(1);
}

const W = 390;
const H = 760;
const browser = await chromium.launch();
const shot = async (target) => {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, colorScheme: "light", isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    localStorage.setItem("planejai:interno", "1");
    localStorage.setItem("planejai:tour-roteiro", "1");
    localStorage.setItem("planejai:dica-personalizar", "1");
  });
  await page.goto(`${origin}${url}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1200);
  // The dev overlay's badge is not part of the app; the sticky bar would cover the bottom of the print (ux-critic,
  // 24/12/2026); the owner's own card gets an orange ring so it is found at a glance.
  await page.addStyleTag({ content: `nextjs-portal{display:none!important} [class*=bottomBar]{display:none!important} article[aria-labelledby="stay-${stay}"]{box-shadow:0 0 0 4px #f2a33a!important}` });
  if (target === "day") {
    await page.evaluate(() => document.querySelector("#dia-1, [id^='dia-1']")?.scrollIntoView({ block: "start" }));
    await page.evaluate(() => window.scrollBy(0, -70));
  } else if (stay) {
    // The e-mail's #stay- link opens Resumo by itself; without it, one tap on the section.
    await page.evaluate((s) => {
      if (!document.getElementById(`stay-${s}`)?.offsetParent) document.querySelector("#resumo button")?.click();
    }, stay);
    await page.waitForTimeout(400);
    const found = await page.evaluate((s) => {
      const card = document.getElementById(`stay-${s}`)?.closest("article");
      card?.scrollIntoView({ block: "center" });
      return Boolean(card);
    }, stay);
    if (!found) throw new Error(`o cartão de ${stay} não aparece em ${url}`);
  } else {
    const found = await page.evaluate((s) => {
      const el = document.querySelector(`[data-place="${s}"], #parada-${s}`);
      el?.scrollIntoView({ block: "center" });
      return Boolean(el);
    }, stop);
    if (!found) throw new Error(`a parada ${stop} não aparece em ${url}`);
  }
  await page.waitForTimeout(500);
  const png = await page.screenshot();
  await ctx.close();
  return png;
};

const [day, own] = [await shot("day"), await shot("own")];
await browser.close();

// Two phones on a light sea-blue band, rounded like a screen.
const PAD = 40;
const GAP = 32;
const w = W * 2;
const h = H * 2;
const round = Buffer.from(`<svg width="${w}" height="${h}"><rect width="${w}" height="${h}" rx="44" ry="44"/></svg>`);
const phone = (png) => sharp(png).resize(w, h).composite([{ input: round, blend: "dest-in" }]).png().toBuffer();
const width = PAD * 2 + w * 2 + GAP;
const height = PAD * 2 + h;
// sharp resizes before it composites: the sheet is made first, then shrunk.
const sheet = await sharp({ create: { width, height, channels: 3, background: "#e3f1f8" } })
  .composite([
    { input: await phone(day), left: PAD, top: PAD },
    { input: await phone(own), left: PAD + w + GAP, top: PAD },
  ])
  .png()
  .toBuffer();
const out = await sharp(sheet).resize(1040).jpeg({ quality: 78, mozjpeg: true }).toBuffer();
const dir = join(process.cwd(), ".cache", "negocios");
mkdirSync(dir, { recursive: true });
const file = join(dir, `print-${id}.jpg`);
await sharp(out).toFile(file);
console.log(`${file} (${Math.round(out.length / 1024)} KB)`);

if (process.argv.includes("--upload")) {
  execFileSync("npx", ["wrangler", "r2", "object", "put", `roteirosc-negocios/negocios/print/${id}.jpg`, "--file", file, "--content-type", "image/jpeg", "--remote"], { stdio: ["ignore", "ignore", "inherit"] });
  console.log(`R2: negocios/print/${id}.jpg`);
}
