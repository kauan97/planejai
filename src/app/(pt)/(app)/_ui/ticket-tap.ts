"use client";

import { useCallback, useEffect, useState } from "react";
import type { TicketOffer, TicketSource } from "@/prototype/tickets";
import { isInternal } from "./track";

/** Taps on the same sight within this time, on the same page load, are one: the seller's page is slow and people insist. */
export const SAME_TAP_MS = 30 * 60_000;
/** How long "Abrindo…" stays when the browser gives no sign that the seller opened. */
export const OPENING_MS = 6_000;

/** True when this tap counts; remembers it. Exported for the test. */
export function isNewTap(seen: Map<string, number>, place: string, now: number): boolean {
  const last = seen.get(place);
  if (last !== undefined && now - last < SAME_TAP_MS) return false;
  seen.set(place, now);
  return true;
}

const seen = new Map<string, number>();

/**
 * A tap on a ticket link (02/01/2027): "Abrindo…" at once and one count per sight in ticket_clicks, however many taps.
 * The link itself is never blocked: a second tap still opens the seller.
 */
export function useTicketTap(source: TicketSource): { opening: string | null; tap: (place: string, seller: TicketOffer["seller"]) => boolean } {
  const [opening, setOpening] = useState<string | null>(null);
  useEffect(() => {
    if (!opening) return;
    const clear = () => setOpening(null);
    const timer = setTimeout(clear, OPENING_MS);
    // The seller opened over this page, or the person came back to it (an in-app browser opens in the same view).
    document.addEventListener("visibilitychange", clear);
    window.addEventListener("pageshow", clear);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", clear);
      window.removeEventListener("pageshow", clear);
    };
  }, [opening]);
  const tap = useCallback(
    (place: string, seller: TicketOffer["seller"]) => {
      setOpening(place);
      if (!isNewTap(seen, place, Date.now())) return false;
      if (!isInternal()) {
        try {
          navigator.sendBeacon?.("/api/ingresso", new Blob([JSON.stringify({ place, seller, source })], { type: "text/plain" }));
        } catch {}
      }
      return true;
    },
    [source],
  );
  return { opening, tap };
}
