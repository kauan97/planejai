import type { Viewport } from "next";
import { Inter } from "next/font/google";
import type { ReactNode } from "react";
import { HTML_LANG, type Lang } from "@/i18n/lang";
import "../globals.css";
import { ERROR_SCRIPT } from "./error-script";
import { VIA_SCRIPT } from "./via-script";
import { Vitals } from "./Vitals";

// Self-hosted at build time by next/font: no request to Google at runtime, no layout shift.
// "optional", not "swap": swapping to Inter after the first paint re-paints the text and moved the LCP from
// ~1 s to ~3 s on a slow phone (Lighthouse, 02/12/2026). A slow first visit keeps the system font; Inter is cached for the next.
const inter = Inter({ subsets: ["latin"], display: "optional", preload: false, variable: "--font-sans" });

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f4f7f9",
};

/** Applies the saved theme before first paint (light is the default), so dark mode never flashes. */
const THEME_SCRIPT = `try{if(localStorage.getItem("planejai-theme")==="dark")document.documentElement.dataset.theme="dark"}catch(e){}`;


/**
 * The tech lead's own devices (15/12/2026): `?interno=1` on any page marks this browser as internal and
 * `?interno=0` clears it, so tests stop counting in D1 (track.ts `isInternal`). Inline, before any beacon.
 */
/**
 * On an internal device the "Adicionar à Tela de Início" app starts at `/?interno=1` (24/12/2026): the Home Screen app
 * has its own storage on iOS, so without this its visits would count. The swap only changes which manifest the browser
 * reads when the icon is added; other visitors keep /manifest.webmanifest.
 */
const INTERNAL_SCRIPT = `try{var i=new URLSearchParams(location.search).get("interno");if(i==="1")localStorage.setItem("planejai:interno","1");else if(i==="0")localStorage.removeItem("planejai:interno");if(localStorage.getItem("planejai:interno")==="1"){var m=function(){var l=document.querySelector('link[rel="manifest"]');if(l)l.setAttribute("href","/manifest-interno.webmanifest")};m();document.addEventListener("DOMContentLoaded",m)}}catch(e){}`;

/**
 * The <html> of both root layouts ((pt) and (es)): two root layouts so each language gets its own
 * <html lang> from the server (screen readers and search engines read it). Moving between them is
 * a full page load, which only happens on the language switch.
 */
export function RootDocument({ lang, children }: { lang: Lang; children: ReactNode }) {
  return (
    // The theme script changes data-theme before hydration.
    // data-scroll-behavior: Next turns the content pages' smooth scroll off while it changes route (opening
    // a guide lands at the top at once; only in-page anchors glide).
    <html lang={HTML_LANG[lang]} className={inter.variable} data-scroll-behavior="smooth" suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT + INTERNAL_SCRIPT + ERROR_SCRIPT + VIA_SCRIPT }} />
        {children}
        <Vitals />
      </body>
    </html>
  );
}
