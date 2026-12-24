// Home Screen icon of the admin panel (24/12/2026): the owl with the suitcase on the dark ink, an orange "ADMIN" band,
// so it never gets mixed up with the site's icon on the iPhone. Outputs src/app/admin/apple-icon.png (180) and
// public/marca/admin-512.png (the admin manifest). Run after changing docs/marca/coruja-mala.png: `node scripts/admin-icon.mjs`.
import sharp from "sharp";

const INK = "#0f2a3a", ACCENT = "#f2a33a";

async function icon(px, out) {
  const band = Math.round(px * 0.26);
  const owlBox = px - band - Math.round(px * 0.12);
  const owl = await sharp("docs/marca/coruja-mala.png").resize({ width: Math.round(px * 0.78), height: owlBox, fit: "inside" }).toBuffer();
  const meta = await sharp(owl).metadata();
  const label = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${band}"><rect width="100%" height="100%" fill="${ACCENT}"/>` +
      `<text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" font-family="Inter, DejaVu Sans, sans-serif" font-weight="800" font-size="${Math.round(band * 0.56)}" letter-spacing="${Math.round(px * 0.012)}" fill="${INK}">ADMIN</text></svg>`,
  );
  await sharp({ create: { width: px, height: px, channels: 4, background: INK } })
    .composite([
      { input: owl, left: Math.round((px - (meta.width ?? 0)) / 2), top: Math.round((px - band - (meta.height ?? 0)) / 2) },
      { input: label, left: 0, top: px - band },
    ])
    .flatten({ background: INK })
    .png()
    .toFile(out);
}

await icon(180, "src/app/admin/apple-icon.png");
await icon(512, "public/marca/admin-512.png");
console.log("admin icons: src/app/admin/apple-icon.png, public/marca/admin-512.png");
