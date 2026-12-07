"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** False until the first page of this visit rendered: a full page load keeps the browser's own jump. */
let navigated = false;

/**
 * Smooth landing on a section of another page (tech lead, 06/12/2026: "Ver todos os guias de X" on /destinos
 * → the hub at #todos-os-guias). Next lands on the anchor at once when it changes route (data-scroll-behavior
 * keeps route changes instant); after a client navigation with a hash, the new page starts at the top and
 * glides to the section, like the in-page anchors. A page opened from outside (a shared link, the search
 * results) keeps the instant jump; with prefers-reduced-motion too.
 */
export function HashGlide() {
  const pathname = usePathname();
  useEffect(() => {
    if (!navigated) {
      navigated = true;
      return;
    }
    const id = decodeURIComponent(window.location.hash.slice(1));
    const el = id ? document.getElementById(id) : null;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    window.scrollTo({ top: 0, behavior: "instant" });
    requestAnimationFrame(() => el.scrollIntoView({ behavior: "smooth", block: "start" }));
  }, [pathname]);
  return null;
}
