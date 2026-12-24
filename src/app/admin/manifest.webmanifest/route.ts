/**
 * The admin as its own Home Screen app (24/12/2026): starts and stays in /admin, with the "ADMIN" icon
 * (scripts/admin-icon.mjs). Public on purpose: it holds nothing but the name and the icon; every admin page still asks
 * for the session. On iOS a Home Screen app keeps its own cookies, so the first open asks for the login.
 */
export const dynamic = "force-static";

const MANIFEST = {
  id: "/admin",
  name: "Roteiro SC Admin",
  short_name: "Admin SC",
  lang: "pt-BR",
  start_url: "/admin",
  scope: "/admin",
  display: "standalone",
  background_color: "#ffffff",
  theme_color: "#ffffff",
  icons: [
    { src: "/admin/apple-icon.png", sizes: "180x180", type: "image/png" },
    { src: "/marca/admin-512.png", sizes: "512x512", type: "image/png" },
  ],
};

export function GET(): Response {
  return new Response(JSON.stringify(MANIFEST), { headers: { "content-type": "application/manifest+json; charset=utf-8", "cache-control": "public, max-age=86400" } });
}
