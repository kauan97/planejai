import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

// Self-hosted at build time by next/font: no request to Google at runtime, no layout shift.
const inter = Inter({ subsets: ["latin"], display: "swap", variable: "--font-sans" });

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

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f5f7f8",
};

/** Applies the saved theme before first paint (light is the default), so dark mode never flashes. */
const THEME_SCRIPT = `try{if(localStorage.getItem("planejai-theme")==="dark")document.documentElement.dataset.theme="dark"}catch(e){}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The theme script changes data-theme before hydration.
    <html lang="pt-BR" className={inter.variable} suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        {children}
      </body>
    </html>
  );
}
