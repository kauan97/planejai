import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // CSS as cached files (28/12/2026): lighter HTML and half the TBT; turn back on if the guides' field LCP passes 2.5 s (p75).
  experimental: { inlineCss: false },
  // Dev only: lets a phone on the home network open `next dev` (http://<LAN IP>:3000) for testing.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*"],
  // Admin panel (docs/desenho-painel-admin.md): never indexed, cached, framed or leaked by Referer to other sites.
  async headers() {
    return [
      // Every page (audit, 24/12/2026): https only for a year, no MIME sniffing. No preload or includeSubDomains:
      // reversible, and the mail subdomain stays out of it.
      {
        source: "/:path*",
        headers: [
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
      // Public pages: no other site frames them (clickjacking). The admin has its own, stricter DENY below.
      {
        source: "/((?!admin(?:/|$)).*)",
        headers: [{ key: "X-Frame-Options", value: "SAMEORIGIN" }],
      },
      {
        source: "/admin/:path*", // also matches /admin itself
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Cache-Control", value: "no-store" },
          { key: "X-Frame-Options", value: "DENY" },
          // same-origin, not no-referrer: with no-referrer Chrome sends `Origin: null` on form posts, and sameOrigin() refuses them.
          { key: "Referrer-Policy", value: "same-origin" },
        ],
      },
    ];
  },
  // The tool left /prototipo on 01/12/2026: old shared links keep working (301, query string kept).
  async redirects() {
    const moved: [string, string][] = [
      ["/prototipo/montando", "/planejar/montando"],
      ["/prototipo/sugestoes", "/planejar/sugestoes"],
      ["/prototipo/planejar", "/planejar"],
      ["/prototipo/roteiro", "/roteiro"],
      ["/prototipo/viagens", "/viagens"],
      ["/prototipo", "/"],
    ];
    return [
      ...moved.flatMap(([from, to]) => [
        { source: from, destination: to, permanent: true },
        { source: `/es${from}`, destination: to === "/" ? "/es" : `/es${to}`, permanent: true },
      ]),
      // Short links said in videos (docs/plano-videos.md): roteirosc.com.br/v/v07 counts as via=video-v07.
      { source: "/v/:id(v\\d{2})", destination: "/?via=video-:id", permanent: false },
      { source: "/es/v/:id(v\\d{2})", destination: "/es?via=video-:id", permanent: false },
    ];
  },
};

export default nextConfig;

// Exposes Cloudflare bindings (KV, D1, R2...) to `next dev` via getCloudflareContext().
initOpenNextCloudflareForDev();
