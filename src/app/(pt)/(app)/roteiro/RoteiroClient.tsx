"use client";

import { useSearchParams } from "next/navigation";
import { addTransitionType, startTransition, useCallback, useEffect, useMemo, useState } from "react";
import { decodeTrip as parseTrip } from "@/prototype/trip";
import { useI18n } from "@/i18n/context";
import { FREE_SLOT, parsePins } from "@/prototype/engine";
import { loadExtrasClient } from "@/prototype/load-client";
import { extrasLoaded, knowsPlace } from "@/prototype/registry";
import { destinoOf } from "@/prototype/recommend";
import { DestinationFailed, DestinationLoading, useDestinationReady } from "../_ui/useDestination";
import { itineraryTitle, ItineraryView } from "./ItineraryView";
import { ReplaceContext } from "./replace";
import { GuidesContext } from "./guides";
import type { GuideLinks } from "@/content/pages";

/**
 * The itinerary runs in the browser (decision of 09/11/2026): the server only sends a static shell,
 * the destination data comes from a cached static file and the engine computes the trip here.
 * The URL is still the state: swaps rewrite it in place (no history entry, no server request), so
 * the share link always shows exactly what is on screen.
 */
export function RoteiroClient({ guides = {} }: { guides?: GuideLinks }) {
  const params = useSearchParams();
  const { t } = useI18n();
  const [query, setQuery] = useState(() => params.toString());
  // Navigations from outside (back/forward, a link from another screen) bring a new query.
  useEffect(() => setQuery(params.toString()), [params]);

  const raw = useMemo(() => Object.fromEntries(new URLSearchParams(query)), [query]);
  const trip = parseTrip(raw);
  const destino = destinoOf(trip);
  const first = useDestinationReady(destino, trip.de);
  // A combined trip (combo.ts) needs the second city's data too; same hook, same city when there is none.
  const second = useDestinationReady(trip.com ?? destino, trip.de);
  const base = first !== "ready" ? first : second;
  // A link may point to a search-only place (added restaurant, booked hotel, idea): fetch those first.
  const referenced = [
    ...(raw.fixo ? parsePins(String(raw.fixo)).flatMap((d) => [...d.stops, d.rain]) : []),
    trip.hosp ?? null,
    ...String(raw.ideias ?? "").split(","),
  ].filter((id): id is string => Boolean(id) && id !== FREE_SLOT && id !== "_");
  const needsExtras = base === "ready" && !extrasLoaded(destino) && referenced.some((id) => !knowsPlace(destino, id));
  const [extras, setExtras] = useState<"idle" | "loading" | "failed">("idle");
  useEffect(() => {
    if (!needsExtras) return;
    setExtras("loading");
    loadExtrasClient(destino)
      .then(() => setExtras("idle"))
      .catch(() => setExtras("failed"));
  }, [needsExtras, destino]);
  const state = base !== "ready" ? base : extras === "failed" ? "failed" : needsExtras ? "loading" : "ready";

  useEffect(() => {
    document.title = `${itineraryTitle(raw, t)} | Roteiro SC`;
  }, [raw, t]);

  const replace = useCallback((href: string) => {
    const url = new URL(href, window.location.href);
    // Only the swapped stop animates (ViewTransition "swap" in ItineraryView); the page stays still.
    startTransition(() => {
      addTransitionType("swap");
      setQuery(url.search.slice(1));
    });
    window.history.replaceState(null, "", `${url.pathname}${url.search}`);
  }, []);

  if (state === "failed") return <DestinationFailed />;
  if (state === "loading") return <RoteiroLoading />;
  return (
    <ReplaceContext value={replace}>
      <GuidesContext value={guides}>
        <ItineraryView raw={raw} />
      </GuidesContext>
    </ReplaceContext>
  );
}

export function RoteiroLoading() {
  const { t } = useI18n();
  return <DestinationLoading text={t.loading.itinerary} shape="itinerary" />;
}
