// Card images of the ticketed sights (home, tabs by city): public/fotos/ingressos/<id>-<hash>.webp, 4:3.
// To swap a drawing for a photo: put the file in docs/marketing/stories, change the line here, run, and fill the credit
// in src/prototype/ticket-photos.ts (the file names there are rewritten by this script).
// Usage: node scripts/ticket-images.mjs
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { CARD_DRAWINGS, DRAWINGS } from "./ticket-drawings.mjs";

const OUT = "public/fotos/ingressos";
const NAMES = "src/prototype/ticket-images.json";
const [W, H] = [560, 420];

/** Photo: `y` is the center of the 4:3 cut (0 top, 1 bottom). */
const photo = (file, y = 0.5) => async () => {
  const src = sharp(`docs/marketing/stories/${file}`);
  const { width, height } = await src.metadata();
  const h = Math.min(height, Math.round((width * H) / W));
  const w = Math.min(width, Math.round((h * W) / H));
  const top = Math.round(Math.min(height - h, Math.max(0, height * y - h / 2)));
  return src.extract({ left: Math.round((width - w) / 2), top, width: w, height: h });
};
const svg = (viewBox, body) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${W * 2}" height="${H * 2}">${body}</svg>`));
/** The story drawing, cut around its subject; its CSS gradient covers the whole 1920 px. */
const story = (key, viewBox) => async () => {
  const stops = DRAWINGS[key].background.match(/#[0-9a-f]{6}(?: \d+%)?/g).map((c, i, all) => {
    const [color, at] = c.split(" ");
    return `<stop offset="${at ?? (i === 0 ? "0%" : `${(100 * i) / (all.length - 1)}%`)}" stop-color="${color}"/>`;
  });
  return svg(viewBox, `<defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="1920">${stops.join("")}</linearGradient></defs><rect width="1080" height="1920" fill="url(#g)"/>${DRAWINGS[key].svg}`);
};
const card = (key) => async () => svg("0 0 800 600", CARD_DRAWINGS[key]);

const IMAGES = {
  "fg-big-wheel": photo("foto-roda-fg.jpg", 0.27),
  "parque-unipraias": photo("foto-unipraias.jpg", 0.5),
  "complexo-turistico-cristo-luz": photo("foto-cristo-luz.jpg", 0.34),
  "barco-pirata-de-balneario-camboriu": photo("foto-barco-pirata.jpg"),
  "oceanic-aquarium": story("sea", "80 280 900 675"),
  "zoo-balneario-camboriu": story("paws", "60 262 940 705"),
  "parque-aventura-jurassica": story("dino", "40 310 1040 780"),
  "classic-car-show": story("car", "60 330 960 720"),
  "beto-carrero-world": photo("foto-beto-castelo.jpg"),
  "terra-atlantica": card("forest"),
  "roda-gigante-itapema": card("pierWheel"),
  "parque-aquatico-zacarias": card("water"),
  "bioparque-zoo-pomerode": photo("foto-zoo-pomerode.jpg"),
  "tour-nugali": card("chocolate"),
  "vila-encantada": card("enchanted"),
  "alles-park": card("snowVillage"),
  "cervejaria-pomerania": card("beer"),
};

mkdirSync(OUT, { recursive: true });
const names = Object.fromEntries(
  await Promise.all(
    Object.entries(IMAGES).map(async ([id, make]) => {
      const webp = await (await make()).resize(W, H).webp({ quality: 64, effort: 6 }).toBuffer();
      const name = `${id}-${createHash("sha256").update(webp).digest("hex").slice(0, 10)}.webp`;
      writeFileSync(`${OUT}/${name}`, webp);
      console.log(name, Math.round(webp.length / 1024), "KB");
      return [id, name];
    }),
  ),
);
const kept = new Set(Object.values(names));
for (const f of readdirSync(OUT)) if (!kept.has(f)) rmSync(`${OUT}/${f}`);
writeFileSync(NAMES, `${JSON.stringify(names, null, 2)}\n`);
