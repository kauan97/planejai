"use client";

import { useEffect } from "react";
import s from "../prototipo.module.css";

/** Sends the browser on to the itinerary (replace: Back does not return to this hop). The link is the fallback. */
export function OpenItinerary({ href, opening, openNow }: { href: string; opening: string; openNow: string }) {
  useEffect(() => window.location.replace(href), [href]);
  return (
    <div className={`${s.card} ${s.stackSm}`} role="status">
      <span>{opening}</span>
      <a className={`${s.btn} ${s.tapTarget}`} href={href}>
        {openNow}
      </a>
    </div>
  );
}
