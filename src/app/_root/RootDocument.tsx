import type { Viewport } from "next";
import { Inter } from "next/font/google";
import type { ReactNode } from "react";
import { HTML_LANG, type Lang } from "@/i18n/lang";
import "../globals.css";

// Self-hosted at build time by next/font: no request to Google at runtime, no layout shift.
const inter = Inter({ subsets: ["latin"], display: "swap", variable: "--font-sans" });

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f4f7f9",
};

/** Applies the saved theme before first paint (light is the default), so dark mode never flashes. */
const THEME_SCRIPT = `try{if(localStorage.getItem("planejai-theme")==="dark")document.documentElement.dataset.theme="dark"}catch(e){}`;

/**
 * The <html> of both root layouts ((pt) and (es)): two root layouts so each language gets its own
 * <html lang> from the server (screen readers and search engines read it). Moving between them is
 * a full page load, which only happens on the language switch.
 */
export function RootDocument({ lang, children }: { lang: Lang; children: ReactNode }) {
  return (
    // The theme script changes data-theme before hydration.
    <html lang={HTML_LANG[lang]} className={inter.variable} suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        {children}
      </body>
    </html>
  );
}
