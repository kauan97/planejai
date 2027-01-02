// Art of the ticket stories (1080x1920), one per sight in src/social/ticket-stories.json. The coupon comes from the
// sight's data (tours.json), never typed here: no coupon, no art. Writes public/stories/<id>-<hash>.jpg and records the
// file name and the coupon in the JSON; /admin/stories only shows an art whose coupon is still valid.
// A sight without a free photo of itself gets a drawing in brand colors, never a photo of another place.
// An entry with `sights` is a general art: a grid with one tile per sight, all of them under the same coupon.
// Usage: node scripts/story-art.mjs   (needs Playwright's Chromium; run after changing the JSON or a coupon)
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { DRAWINGS } from "./ticket-drawings.mjs";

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

/** A tip first, with the look of a plain story (tech lead, 02/01/2027: the other layout read as a forced ad). The coupon is
 * one quiet line over the link sticker, and "parceria" identifies the partnership once. */
const tipHtml = (s, coupon) => `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Inter;font-weight:100 900;src:url(${FONT})}
*{box-sizing:border-box;margin:0}
body{width:1080px;height:1920px;position:relative;font-family:Inter,sans-serif;color:#10283a;overflow:hidden}
.bg{position:absolute;inset:0;background:url(${b64(`docs/marketing/stories/${s.photo.file}`, "image/jpeg")}) ${s.photo.position}/${s.photo.size ?? "cover"} no-repeat}
.shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(5,30,48,.1) 0,rgba(5,30,48,0) 30%,rgba(5,30,48,0) 58%,rgba(5,30,48,.55) 82%,rgba(5,30,48,.6) 100%)}
.top{position:absolute;left:72px;right:72px;top:270px}
.line span{background:#fff;border-radius:20px;padding:8px 26px 12px;-webkit-box-decoration-break:clone;box-decoration-break:clone}
h1{font-size:74px;line-height:1.38;font-weight:800;letter-spacing:-2px}
.top p{font-size:42px;line-height:1.55;font-weight:600;margin-top:22px}.top p span{border-radius:14px;padding:6px 20px 9px}
.main{position:absolute;left:72px;right:72px;bottom:${1920 - (SAFE_BOTTOM - STICKER)}px;color:#fff;text-align:center;text-shadow:0 2px 12px #000a}
.coupon{font-size:42px;line-height:1.35;font-weight:600}.coupon b{font-weight:800;color:#ffd37a}
.credit{position:absolute;left:72px;right:72px;top:${SAFE_BOTTOM + 8}px;display:flex;justify-content:space-between;font-size:22px;color:#fff;opacity:.9;text-shadow:0 1px 6px #000c}
.credit{align-items:center}.credit b{font-size:26px;font-weight:600;background:#0008;border-radius:10px;padding:4px 14px}
</style><div class="bg"></div><div class="shade"></div>
<div class="top"><h1 class="line"><span>${s.headline.map(esc).join("<br>")}</span></h1><p class="line"><span>${esc(s.detail)}</span></p></div>
<div class="main"><div class="coupon">${esc(s.ask)}<br>O cupom é <b>${esc(coupon)}</b></div></div>
<div class="credit"><span>Foto: ${esc(s.photo.credit)}</span><b>parceria</b></div>`;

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
    await page.setContent(s.headline ? tipHtml(s, coupon) : html({ ...s, sights }, coupon), { waitUntil: "load" });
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
