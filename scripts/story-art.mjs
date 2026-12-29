// Art of the ticket stories (1080x1920), one per sight in src/social/ticket-stories.json. The coupon comes from the
// sight's data (tours.json), never typed here: no coupon, no art. Writes public/stories/<id>-<hash>.jpg and records the
// file name and the coupon in the JSON; /admin/stories only shows an art whose coupon is still valid.
// A sight without a free photo of itself gets a drawing in brand colors, never a photo of another place.
// An entry with `sights` is a general art: a grid with one tile per sight, all of them under the same coupon.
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
  ship: {
    background: "linear-gradient(180deg,#f08a3c,#f7b55e 26%,#0b86b8 46%,#063a59 72%)",
    svg: `<circle cx="800" cy="600" r="120" fill="#ffe3a3"/><g stroke="#4a2a12" stroke-width="16" stroke-linecap="round"><path d="M400 790V430M620 790V470"/></g><path d="M400 430l-74 30 74 30Z" fill="#c2410c"/><path d="M412 505c110 24 118 150 0 200 34-66 34-134 0-200ZM388 505c-140 30-150 170 0 216-30-70-30-146 0-216Z" fill="#fff"/><path d="M632 540c110 24 116 126 0 166 32-56 32-110 0-166ZM608 540c-92 24-98 126 0 166-24-56-24-110 0-166Z" fill="#fff2dc"/><path d="M170 740c60 34 110 44 170 44h330c60 0 120-22 170-78l40 6c-10 100-70 190-170 190H350c-100 0-160-70-180-162Z" fill="#7a4520"/><path d="M196 806c60 26 100 32 160 32h340c60 0 110-16 150-50" fill="none" stroke="#ffc861" stroke-width="12"/><path d="M0 890c90-44 180-44 270 0s180 44 270 0 180-44 270 0 180 44 270 0v140H0Z" fill="#0b6fa4"/><path d="M0 945c90-36 180-36 270 0s180 36 270 0 180-36 270 0 180 36 270 0v975H0Z" fill="#063a59"/>`,
  },
  dino: {
    background: "linear-gradient(180deg,#0f7f6c,#5fb58a 38%,#063a59 72%)",
    svg: `<circle cx="850" cy="540" r="90" fill="#ffe3a3" opacity=".9"/><path d="M0 860C160 720 330 760 470 830s420-90 610 20v300H0Z" fill="#0a5a48"/><path d="M70 872c90-10 140-50 200-96 70-54 180-70 270-40 60 20 98 0 122-60 26-66 30-150 60-206 26-48 92-58 134-26 22 16 34 36 30 48-4 14-60 18-94 18-20 60-20 150-52 226-20 48-46 84-80 108l8 116h-62l-18-88c-60 14-130 14-190 0l-14 88h-62l-8-124c-70-4-160 34-244 36Z" fill="#ffc861"/><circle cx="800" cy="474" r="9" fill="#063a59"/><g fill="#e0912f"><circle cx="400" cy="786" r="17"/><circle cx="470" cy="768" r="13"/><circle cx="540" cy="796" r="16"/><circle cx="340" cy="816" r="11"/></g><path d="M0 950c180-40 360-40 540-10s360 30 540-10v990H0Z" fill="#063a59"/>`,
  },
  car: {
    background: "linear-gradient(180deg,#3a1d5c,#8a2f6b 26%,#c2410c 44%,#063a59 48%)",
    svg: `<circle cx="540" cy="640" r="230" fill="#ffc861" opacity=".9"/><path d="M0 838h1080v90H0Z" fill="#052b43"/><path d="M130 800c-6-70 20-104 100-112l116-10c50-70 96-98 170-98h110c80 0 118 34 158 100l92 14c60 10 86 44 84 106Z" fill="#e8402a"/><path d="M400 676c34-46 64-60 112-60h16v64ZM560 616h62c50 0 76 20 104 64H560Z" fill="#cfeaf5"/><path d="M150 750h790" stroke="#fff" stroke-width="12"/><circle cx="926" cy="730" r="18" fill="#ffe3a3"/><path d="M110 794h870" stroke="#d9e2e8" stroke-width="20" stroke-linecap="round"/><g><circle cx="318" cy="806" r="72" fill="#111"/><circle cx="318" cy="806" r="44" fill="#fff"/><circle cx="318" cy="806" r="22" fill="#9fb2bd"/><circle cx="776" cy="806" r="72" fill="#111"/><circle cx="776" cy="806" r="44" fill="#fff"/><circle cx="776" cy="806" r="22" fill="#9fb2bd"/></g>`,
  },
};

/** One tile of a general art: the sight's own photo, or its drawing cut around the subject. */
const tile = (t) =>
  `<div class="tile" style="background:${t.photo ? `url(${b64(`docs/marketing/stories/${t.photo.file}`, "image/jpeg")}) ${t.tile}/cover no-repeat #000` : DRAWINGS[t.drawing].background}">${t.photo ? "" : `<svg viewBox="${t.tile}" preserveAspectRatio="xMidYMid slice">${DRAWINGS[t.drawing].svg}</svg>`}<b>${esc(t.title)}</b></div>`;
const backdrop = (s) => {
  if (s.sights) return `<div class="tiles">${s.sights.map(tile).join("")}</div>`;
  const fill = s.photo ? `url(${b64(`docs/marketing/stories/${s.photo.file}`, "image/jpeg")}) ${s.photo.position}/cover no-repeat #000` : DRAWINGS[s.drawing].background;
  return `<div class="bg" style="background:${fill}">${s.photo ? "" : `<svg viewBox="0 0 1080 1920">${DRAWINGS[s.drawing].svg}</svg>`}</div>`;
};
const creditOf = (s) => (s.sights ? s.sights.flatMap((t) => (t.photo ? [`${t.title}: ${t.photo.credit}`] : [])).join(" · ") : s.photo?.credit);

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
.credit{position:absolute;left:72px;right:72px;top:372px;font-size:22px;opacity:.85}
.tiles{position:absolute;left:72px;right:72px;top:392px;display:grid;grid-template-columns:1fr 1fr;gap:20px}
.tile{position:relative;height:250px;border-radius:26px;overflow:hidden}.tile svg{position:absolute;inset:0;width:100%;height:100%}
.tile::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(5,40,62,0) 45%,rgba(5,40,62,.88))}
.tile b{position:absolute;left:22px;right:22px;bottom:16px;z-index:1;font-size:35px;font-weight:800;line-height:1.1}
.tiles~.credit{top:922px;font-size:18px;line-height:1.3}
</style>
${backdrop(s)}
${s.photo ? '<div class="shade"></div>' : ""}
<div class="top"><span><img src="${OWL}">@roteiro_sc</span><span class="ad">Publicidade · link de afiliado</span></div>
<div class="main"><span class="kicker">${esc(s.place)}</span><h1>${esc(s.title)}</h1><p>${esc(s.tip)}</p>
<div class="coupon"><small>Desconto no ingresso<br>com o cupom</small><b>${esc(coupon)}</b></div></div>
${creditOf(s) ? `<div class="credit">${s.sights ? "Fotos" : "Foto"}: ${esc(creditOf(s))}</div>` : ""}`;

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
    const coupons = new Set((s.sights?.map((t) => t.id) ?? [s.id]).map((id) => couponOf.get(id)));
    const [coupon] = coupons;
    if (!coupon || coupons.size > 1) throw new Error(`${s.id}: sem cupom único em tours.json`);
    const sights = s.sights?.map((t) => ({ ...stories.find((x) => x.id === t.id), ...t }));
    await page.setContent(html({ ...s, sights }, coupon), { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    const box = await page.evaluate(() => {
      const r = (q) => document.querySelector(q).getBoundingClientRect();
      const above = document.querySelector(".tiles") ? r(".credit").bottom - 20 : r(".top").bottom;
      return { top: r(".main").top, brand: above, inner: document.querySelector(".coupon").scrollWidth - document.querySelector(".coupon").clientWidth };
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
