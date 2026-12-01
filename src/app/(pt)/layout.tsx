import type { Metadata } from "next";
import type { ReactNode } from "react";
import { RootDocument } from "../_root/RootDocument";

export { viewport } from "../_root/RootDocument";

export const metadata: Metadata = {
  metadataBase: new URL("https://planejai.com.br"),
  title: {
    default: "Planejaí: sua viagem pronta, do seu jeito",
    template: "%s | Planejaí",
  },
  description:
    "Diga quem vai, quantos dias e quanto quer gastar. O Planejaí monta a viagem inteira saindo de onde você está.",
  // Shared on WhatsApp: title and description must make sense on their own. OG image comes with the brand.
  openGraph: { type: "website", locale: "pt_BR", siteName: "Planejaí" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <RootDocument lang="pt">{children}</RootDocument>;
}
