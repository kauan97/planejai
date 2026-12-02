import type { Metadata } from "next";
import type { ReactNode } from "react";
import { RootDocument } from "../_root/RootDocument";
import { SITE } from "../site";

export { viewport } from "../_root/RootDocument";

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: {
    default: "Roteiro de viagem grátis por Santa Catarina | Roteiro SC",
    template: "%s | Roteiro SC",
  },
  description:
    "Planejador de viagem gratuito para Santa Catarina: diga quem vai, quantos dias e quanto quer gastar e receba o roteiro dia a dia, sem cadastro.",
  // Shared on WhatsApp: title and description must make sense on their own. The image is opengraph-image.png.
  openGraph: { type: "website", locale: "pt_BR", siteName: "Roteiro SC" },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <RootDocument lang="pt">{children}</RootDocument>;
}
