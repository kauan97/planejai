"use client";

import { useEffect, useRef } from "react";
import { GUIDE_ORIGIN_KEY, isInternal } from "../../(app)/_ui/track";
import { isPlannerLink, readMarks } from "./guide-reads";

/** Once per page, kind and tab: a reload or a second scroll never counts twice. */
function send(path: string, read: "visita" | "meio" | "fim" | "cta") {
  try {
    const key = `planejai:lido:${read}:${path}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    navigator.sendBeacon?.("/api/guia", new Blob([JSON.stringify({ path, read })], { type: "text/plain" }));
  } catch {}
}

/**
 * Most-read guides (23/12/2026, migrations/0019_guide_reads.sql): a zero-size marker right after the text. It counts the
 * visit, the middle and the end of the text (a passive scroll listener, one check per frame, removed once both are in)
 * and a click on any link to the planner; and it keeps this guide as the tab's last one, sent with the next itinerary.
 * On a city hub (`hub`, 26/12/2026) only the visit and the click count: it has no text to read to the end, and it is not
 * the guide of a trip. Nothing about the person; nothing on a device marked internal. No layout: the marker has no size.
 */
export function GuideReads({ path, hub = false }: { path: string; hub?: boolean }) {
  const marker = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const end = marker.current;
    if (!end || isInternal()) return;
    send(path, "visita");
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]");
      if (a && isPlannerLink(a.getAttribute("href") ?? "", location.href)) send(path, "cta");
    };
    document.addEventListener("click", onClick);
    if (hub) return () => document.removeEventListener("click", onClick);
    try {
      sessionStorage.setItem(GUIDE_ORIGIN_KEY, path);
    } catch {}
    const text = end.closest("article") ?? document.body;
    const done = new Set<string>();
    let frame = 0;
    const check = () => {
      frame = 0;
      for (const m of readMarks(text.getBoundingClientRect().top, end.getBoundingClientRect().top, window.innerHeight)) {
        if (!done.has(m)) {
          done.add(m);
          send(path, m);
        }
      }
      if (done.size === 2) window.removeEventListener("scroll", onScroll);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(check);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    check();
    return () => {
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("click", onClick);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [path, hub]);
  return <span ref={marker} aria-hidden style={{ display: "block", height: 0 }} />;
}
