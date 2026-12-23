// The owl and the map of SC without the blue background (23/12/2026, tech lead), for the site's logo symbol
// (public/marca/simbolo.webp, made by scripts/brand-assets.mjs). Reads docs/marca/logo-coruja-1080.png and writes
// docs/marca/logo-coruja-recorte.png: the transparent cutout, trimmed, with a brand-blue outline around the white map
// only, so the map still reads on a white page; and docs/marca/coruja-mala.png, the owl with the suitcase alone, for
// the favicon (step 6). Run after changing the logo: `node scripts/brand-cutout.mjs`, then brand-assets.mjs.
//
// How: the background is a smooth gradient and every figure has a sharp edge, so a flood fill from the borders that only
// crosses small colour steps finds it. Then: blue pockets the fill can't reach (between the suitcase and the arm) leave,
// except the sticker on the suitcase; grid dots left over leave; the edge is eroded 2 px to drop the dark drop-shadow
// fringe; the outline is a distance band around the large white areas (the mainland and the island, not the eyebrows).
import sharp from "sharp";

const SRC = "docs/marca/logo-coruja-1080.png";
const OUT = "docs/marca/logo-coruja-recorte.png";
const STEP = 10; // largest colour step (per channel) the background fill crosses between neighbours
const ERODE = 2; // px taken from the edge
const STROKE = 22; // outline width in px of the 1080 source (~0.75 px at 34 px tall; 16 read too thin, ux-critic)
const STROKE_COLOR = [0x0b, 0x6f, 0xa4]; // --brand
const STICKER = { x: 289, y: 480, r: 40 }; // the blue sticker on the suitcase stays

const { data: rgb, info } = await sharp(SRC).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height, N = W * H;
const neighbours = (i) => { const x = i % W; return [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i >= W ? i - W : -1, i + W < N ? i + W : -1]; };

/** Connected components of the pixels where pred holds: label per pixel and size/centroid per label. */
function components(pred) {
  const label = new Int32Array(N).fill(-1), parts = [], queue = new Int32Array(N);
  for (let s = 0; s < N; s++) {
    if (label[s] >= 0 || !pred(s)) continue;
    const id = parts.length; let head = 0, tail = 0, sx = 0, sy = 0;
    label[s] = id; queue[tail++] = s;
    while (head < tail) {
      const i = queue[head++]; sx += i % W; sy += (i / W) | 0;
      for (const j of neighbours(i)) if (j >= 0 && label[j] < 0 && pred(j)) { label[j] = id; queue[tail++] = j; }
    }
    parts.push({ size: tail, x: sx / tail, y: sy / tail });
  }
  return { label, parts };
}

/** Chamfer distance (1, √2) from every pixel to the nearest pixel where inside is 1. */
function distance(inside) {
  const d = new Float32Array(N);
  for (let i = 0; i < N; i++) d[i] = inside[i] ? 0 : 1e9;
  const pass = (forward) => {
    const s = forward ? 1 : -1;
    for (let k = 0; k < N; k++) {
      const i = forward ? k : N - 1 - k, x = i % W, y = (i / W) | 0;
      const xb = x - s, yb = y - s; // the side already visited
      let v = d[i];
      if (xb >= 0 && xb < W) v = Math.min(v, d[i - s] + 1);
      if (yb >= 0 && yb < H) {
        v = Math.min(v, d[i - s * W] + 1);
        if (xb >= 0 && xb < W) v = Math.min(v, d[i - s * W - s] + Math.SQRT2);
        const xf = x + s;
        if (xf >= 0 && xf < W) v = Math.min(v, d[i - s * W + s] + Math.SQRT2);
      }
      d[i] = v;
    }
  };
  pass(true); pass(false);
  return d;
}

// 1. background: flood fill from the borders
const bg = new Uint8Array(N), queue = new Int32Array(N);
let head = 0, tail = 0;
const seed = (i) => { if (!bg[i]) { bg[i] = 1; queue[tail++] = i; } };
for (let x = 0; x < W; x++) { seed(x); seed((H - 1) * W + x); }
for (let y = 0; y < H; y++) { seed(y * W); seed(y * W + W - 1); }
const step = (a, b) => Math.max(...[0, 1, 2].map((k) => Math.abs(rgb[a * 3 + k] - rgb[b * 3 + k])));
while (head < tail) { const i = queue[head++]; for (const j of neighbours(i)) if (j >= 0 && !bg[j] && step(i, j) < STEP) seed(j); }
const fg = new Uint8Array(N);
for (let i = 0; i < N; i++) fg[i] = 1 - bg[i];

// 2. blue pockets the fill could not reach, except the sticker
const blue = components((i) => fg[i] === 1 && rgb[i * 3 + 2] > rgb[i * 3] + 25);
for (let i = 0; i < N; i++) {
  const l = blue.label[i];
  if (l >= 0 && Math.hypot(blue.parts[l].x - STICKER.x, blue.parts[l].y - STICKER.y) > STICKER.r) fg[i] = 0;
}
// 3. grid dots out, pinholes in
const solid = components((i) => fg[i] === 1);
for (let i = 0; i < N; i++) if (fg[i] && solid.parts[solid.label[i]].size < 500) fg[i] = 0;
const holes = components((i) => fg[i] === 0);
for (let i = 0; i < N; i++) if (!fg[i] && holes.parts[holes.label[i]].size < 300) fg[i] = 1;

// 4. eroded, antialiased alpha
const clamp = (v) => Math.max(0, Math.min(1, v));
const toEdge = distance(fg.map((v) => 1 - v));
const alpha = Float32Array.from(toEdge, (d) => clamp(d - ERODE + 0.5));

// 5. outline around the large white areas
// pure white only: the cream eyebrows (255, 249, 238) touch the head's edge and got outlined too (fixed 23/12/2026)
const white = components((i) => alpha[i] > 0.5 && rgb[i * 3] > 246 && rgb[i * 3 + 1] > 246 && rgb[i * 3 + 2] > 246);
const map = new Uint8Array(N);
for (let i = 0; i < N; i++) map[i] = white.label[i] >= 0 && white.parts[white.label[i]].size > 2000 ? 1 : 0;
const toMap = distance(map);

const out = Buffer.alloc(N * 4);
for (let i = 0; i < N; i++) {
  const a = alpha[i], ring = clamp(STROKE - toMap[i] + 0.5), A = a + ring * (1 - a);
  for (let k = 0; k < 3; k++) out[i * 4 + k] = A ? Math.round((rgb[i * 3 + k] * a + STROKE_COLOR[k] * ring * (1 - a)) / A) : 0;
  out[i * 4 + 3] = Math.round(255 * A);
}
const png = await sharp(out, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer();
const trimmed = await sharp(png).trim({ threshold: 1 }).png({ compressionLevel: 9 }).toFile(OUT);
console.log("ok", OUT, `${trimmed.width}×${trimmed.height}`);

// 6. The favicon (23/12/2026, tech lead): the owl holding the suitcase, no map, no background
// (docs/marca/coruja-mala.png). The map hid the owl's lower body, so the belly is completed: cut straight at the
// highest point of the old coastline between the arm and the right wing, then the cream belly and brown sides go down
// to a round bottom level with the wing tip. The belly spots cut in half by the coastline turn cream (unseen at 16–32 px).
const OWL_OUT = "docs/marca/coruja-mala.png";
const BODY = { x0: 462, x1: 756, depth: 100 }; // body columns between the arm and the right wing; bottom curve depth
const CREAM = [242, 228, 201];
const mapish = (i) => alpha[i] > 0.02 && Math.min(rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]) > 150 && rgb[i * 3 + 2] >= rgb[i * 3] - 6;
const mapParts = components(mapish);
const gone = new Uint8Array(N); // the map, its shading and the island
for (let i = 0; i < N; i++) { const l = mapParts.label[i]; gone[i] = l >= 0 && mapParts.parts[l].size > 2000 && mapParts.parts[l].y > 420 ? 1 : 0; }
const toGone = distance(gone);
const owlA = Float32Array.from(alpha, (a, i) => a * clamp(toGone[i] - 1));
for (let i = 0; i < N; i++) { // stray blue by the handle, except the sticker
  if (rgb[i * 3 + 2] > rgb[i * 3] + 60 && Math.hypot((i % W) - STICKER.x, ((i / W) | 0) - STICKER.y) > STICKER.r) owlA[i] = 0;
}
let cut = H;
for (let x = BODY.x0; x <= BODY.x1; x++) { let y = 380; while (y < H && owlA[y * W + x] > 0.5) y++; cut = Math.min(cut, y); }
cut -= 2;
const owlRgb = Uint8Array.from(rgb), srcRow = cut - 1, cx = (BODY.x0 + BODY.x1) / 2, hw = (BODY.x1 - BODY.x0) / 2;
let c0 = BODY.x1, c1 = BODY.x0; // the cream belly's span on the row above the cut
for (let x = BODY.x0; x <= BODY.x1; x++) { const si = srcRow * W + x; if (rgb[si * 3] > 215 && rgb[si * 3 + 1] > 150) { c0 = Math.min(c0, x); c1 = Math.max(c1, x); } }
for (let y = cut - 40; y < cut; y++) for (let x = c0 + 3; x <= c1 - 3; x++) { // spots and their rims; the body brown (178, 129, 88) stays
  const i = y * W + x;
  if (rgb[i * 3] > 185 && rgb[i * 3 + 1] > 140) owlRgb.set(CREAM, i * 3);
}
for (let x = BODY.x0; x <= BODY.x1; x++) {
  const si = srcRow * W + x, col = x >= c0 && x <= c1 ? CREAM : [rgb[si * 3], rgb[si * 3 + 1], rgb[si * 3 + 2]];
  const t = (x - cx) / hw, bottom = cut + BODY.depth * Math.sqrt(Math.max(0, 1 - t * t));
  for (let y = cut; y < H; y++) { const i = y * W + x; owlRgb.set(col, i * 3); owlA[i] = clamp(bottom - y + 0.5) * owlA[si]; }
}
const solidOwl = components((i) => owlA[i] > 0.3); // leftover specks of the map's edge
for (let i = 0; i < N; i++) if (solidOwl.label[i] < 0 || solidOwl.parts[solidOwl.label[i]].size < 800) owlA[i] = 0;
const owlOut = Buffer.alloc(N * 4);
for (let i = 0; i < N; i++) { owlOut[i * 4] = owlRgb[i * 3]; owlOut[i * 4 + 1] = owlRgb[i * 3 + 1]; owlOut[i * 4 + 2] = owlRgb[i * 3 + 2]; owlOut[i * 4 + 3] = Math.round(255 * owlA[i]); }
const owlPng = await sharp(owlOut, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer();
const owlTrim = await sharp(owlPng).trim({ threshold: 1 }).png({ compressionLevel: 9 }).toFile(OWL_OUT);
console.log("ok", OWL_OUT, `${owlTrim.width}×${owlTrim.height}`);
