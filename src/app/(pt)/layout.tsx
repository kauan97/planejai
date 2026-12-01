import type { Metadata } from "next";
import type { ReactNode } from "react";
import { RootDocument } from "../_root/RootDocument";
import { SITE } from "../site";

export { viewport } from "../_root/RootDocument";

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: {
    default: "Roteiro SC: sua viagem por Santa Catarina pronta, do seu jeito",
    template: "%s | Roteiro SC",
  },
  description:
    "Diga quem vai, quantos dias e quanto quer gastar. O Roteiro SC monta a viagem inteira por Santa Catarina saindo de onde você está.",
  // Shared on WhatsApp: title and description must make sense on their own. OG image comes with the brand.
  openGraph: { type: "website", locale: "pt_BR", siteName: "Roteiro SC" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <RootDocument lang="pt">{children}</RootDocument>;
}
