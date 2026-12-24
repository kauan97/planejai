import type { MetadataRoute } from "next";

/**
 * "Adicionar à Tela de Início" (24/12/2026): the site opens as an app, without Safari's bars. No service worker:
 * iOS does not need one for the Home Screen and it would add JS to every public page. The PDF (window.print) and
 * "Compartilhar" (navigator.share) both work in this mode. The admin has its own manifest (admin/manifest.webmanifest).
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Roteiro SC",
    short_name: "Roteiro SC",
    description: "Roteiro de viagem por Santa Catarina dia a dia, pronto para baixar em PDF.",
    lang: "pt-BR",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f4f7f9",
    theme_color: "#f4f7f9",
    icons: [
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
      { src: "/marca/logo-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
