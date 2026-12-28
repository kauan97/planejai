// Art of the ticket stories (1080x1920), one per sight in src/social/ticket-stories.json. The coupon comes from the
// sight's data (tours.json), never typed here: no coupon, no art. Writes public/stories/<id>-<hash>.jpg and records the
// file name and the coupon in the JSON; /admin/stories only shows an art whose coupon is still valid.
// A sight without a free photo of itself gets a drawing in brand colors, never a photo of another place.
// Usage: node scripts/story-art.mjs   (needs Playwright's Chromium; run after changing the JSON or a coupon)
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const DATA = "src/social/ticket-stories.json";
const OUT = "public/stories";
const TOURS = ["data/balneario-camboriu/tours.json"];
/** The link sticker is added by hand in Instagram and needs this room under the coupon (bottom safe area: 1640 px). */
const STICKER = 170;
const SAFE_BOTTOM = 1640;

const b64 = (path, type) => `data:${type};base64,${readFileSync(path).toString("base64")}`;
const FONT = b64("docs/marca/inter-latin.woff2", "font/woff2");
const OWL = b64("docs/marca/logo-coruja-recorte.png", "image/png");
const esc = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

const fish = (x, y, k, fill, o) =>
  `<g transform="translate(${x} ${y}) scale(${k})" opacity="${o}"><path d="M0 0C50-62 150-62 205 0 150 62 50 62 0 0ZM195 0 268-48 250 0 268 48Z" fill="${fill}"/><circle cx="48" cy="-10" r="9" fill="#063a59"/></g>`;
const bubble = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#fff" stroke-width="5" opacity=".45"/>`;
const paw = (x, y, k, a, o) =>
  `<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})" opacity="${o}" fill="#ffc861"><path d="M0 8c34 0 62 38 62 66 0 26-24 32-62 32s-62-6-62-32C-62 46-34 8 0 8Z"/><ellipse cx="-70" cy="-6" rx="20" ry="29" transform="rotate(-24 -70 -6)"/><ellipse cx="-27" cy="-42" rx="21" ry="32"/><ellipse cx="27" cy="-42" rx="21" ry="32"/><ellipse cx="70" cy="-6" rx="20" ry="29" transform="rotate(24 70 -6)"/></g>`;
const DRAWINGS = {
  sea: {
    background: "linear-gradient(180deg,#0b6fa4,#0b86b8 40%,#063a59 72%)",
    svg: fish(170, 560, 1.75, "#ffc861", 1) + fish(690, 760, 0.95, "#ffffff", 0.9) + fish(560, 440, 0.6, "#ffffff", 0.55) + fish(120, 800, 0.7, "#ff9d5c", 0.95) + [[720, 560, 26], [775, 490, 16], [735, 430, 11], [90, 690, 18], [900, 640, 14]].map((b) => bubble(...b)).join(""),
  },
  paws: {
    background: "linear-gradient(180deg,#0e6b52,#12805f 40%,#063a59 72%)",
    svg: paw(215, 735, 1, 28, 1) + paw(465, 665, 1, 40, 0.92) + paw(610, 510, 1, 28, 0.8) + paw(870, 455, 1, 40, 0.66),
  },
};

const html = (s, coupon) => `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Inter;font-weight:100 900;src:url(${FONT})}
*{box-sizing:border-box;margin:0}
body{width:1080px;height:1920px;position:relative;font-family:Inter,sans-serif;color:#fff;overflow:hidden;background:#08466a}
.bg,.bg svg{position:absolute;inset:0}
.shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(5,40,62,.72) 0,rgba(5,40,62,.12) 24%,rgba(5,40,62,0) 40%,rgba(5,40,62,.88) 63%,#063a59 100%)}
.top{position:absolute;left:72px;right:72px;top:270px;display:flex;justify-content:space-between;align-items:center;font-size:34px;font-weight:700;text-shadow:0 2px 10px #0008}
.top span:first-child{display:flex;align-items:center;gap:18px}.top img{height:92px}
.ad{font-size:28px;font-weight:600;background:#0009;border-radius:10px;padding:10px 18px;text-shadow:none}
.main{position:absolute;left:72px;right:72px;bottom:${1920 - (SAFE_BOTTOM - STICKER)}px}
.kicker{display:inline-block;background:#c2410c;border-radius:99px;padding:12px 28px;font-size:32px;font-weight:800}
h1{font-size:92px;line-height:1.02;font-weight:900;letter-spacing:-3px;margin:24px 0 18px;text-wrap:balance}
p{font-size:42px;line-height:1.28;font-weight:500;text-wrap:pretty}
.coupon{margin-top:34px;display:flex;align-items:center;gap:26px;border:5px dashed #ffc861;border-radius:26px;padding:22px 32px;background:#063a59cc}
.coupon small{font-size:34px;font-weight:600;line-height:1.15}.coupon b{font-size:64px;font-weight:900;color:#ffc861;letter-spacing:2px;margin-left:auto}
.credit{position:absolute;left:72px;top:372px;font-size:22px;opacity:.85}
</style>
<div class="bg" style="background:${s.photo ? `url(${b64(`docs/marketing/stories/${s.photo.file}`, "image/jpeg")}) ${s.photo.position}/cover` : DRAWINGS[s.drawing].background}">${s.photo ? "" : `<svg viewBox="0 0 1080 1920">${DRAWINGS[s.drawing].svg}</svg>`}</div>
${s.photo ? '<div class="shade"></div>' : ""}
<div class="top"><span><img src="${OWL}">@roteiro_sc</span><span class="ad">Publicidade · link de afiliado</span></div>
<div class="main"><span class="kicker">${esc(s.place)}</span><h1>${esc(s.title)}</h1><p>${esc(s.tip)}</p>
<div class="coupon"><small>Desconto no ingresso<br>com o cupom</small><b>${esc(coupon)}</b></div></div>
${s.photo ? `<div class="credit">Foto: ${esc(s.photo.credit)}</div>` : ""}`;

const couponOf = new Map(
  TOURS.flatMap((f) => {
    const { programs, links } = JSON.parse(readFileSync(f, "utf8"));
    return [...links, ...programs].map((e) => [e.id, e.ticket?.sellers.find((s) => s.coupon)?.coupon.code]);
  }),
);

mkdirSync(OUT, { recursive: true });
const stories = JSON.parse(readFileSync(DATA, "utf8"));
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  for (const s of stories) {
    const coupon = couponOf.get(s.id);
    if (!coupon) throw new Error(`${s.id}: sem cupom em tours.json`);
    await page.setContent(html(s, coupon), { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    const box = await page.evaluate(() => {
      const r = (q) => document.querySelector(q).getBoundingClientRect();
      return { top: r(".main").top, brand: r(".top").bottom, inner: document.querySelector(".coupon").scrollWidth - document.querySelector(".coupon").clientWidth };
    });
    if (box.top < box.brand + 40 || box.inner > 0) throw new Error(`${s.id}: o texto não cabe na arte`);
    const jpg = await page.screenshot({ type: "jpeg", quality: 88 });
    s.coupon = coupon;
    s.art = `${s.id}-${createHash("sha256").update(jpg).digest("hex").slice(0, 10)}.jpg`;
    writeFileSync(`${OUT}/${s.art}`, jpg);
    console.log(s.art, Math.round(jpg.length / 1024), "KB");
  }
} finally {
  await browser.close();
}
const used = new Set(stories.map((s) => s.art));
for (const f of readdirSync(OUT)) if (!used.has(f)) rmSync(`${OUT}/${f}`);
writeFileSync(DATA, `${JSON.stringify(stories, null, 2)}\n`);
