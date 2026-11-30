import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Dev only: lets a phone on the home network open `next dev` (http://<LAN IP>:3000) for testing.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*"],
};

export default nextConfig;

// Exposes Cloudflare bindings (KV, D1, R2...) to `next dev` via getCloudflareContext().
initOpenNextCloudflareForDev();
