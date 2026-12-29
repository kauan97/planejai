"use client";

import { useSearchParams } from "next/navigation";
import {
  addTransitionType,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { decodeTrip as parseTrip } from "@/prototype/trip";
import { useI18n } from "@/i18n/context";
import { FREE_SLOT, GAP_SLOT, parsePins } from "@/prototype/engine";
import { loadExtrasClient } from "@/prototype/load-client";
import { extrasLoaded, knowsPlace } from "@/prototype/registry";
import { destinoOf } from "@/prototype/recommend";
import { DestinationFailed, useDestinationReady } from "../_ui/useDestination";
import { skeletonTripOf, TripSkeleton } from "../_ui/TripSkeleton";
import s from "../toolStyles";
import { itineraryTitle, ItineraryView } from "./ItineraryView";
import { PendingContext, ReplaceContext } from "./replace";
import { GuidesContext } from "./guides";
import type { GuideLinks } from "@/content/pages";

/** The trip's query without the pass from "Abrir no Chrome" (track.ts): no link built from it carries the visitor code. */
function withoutPass(params: { toString(): string }): string {
  const q = params.toString();
  if (!q.includes("passe=")) return q;
  const p = new URLSearchParams(q);
  p.delete("passe");
  return p.toString();
}

/**
 * The itinerary runs in the browser (decision of 09/11/2026): the server only sends a static shell,
 * the destination data comes from a cached static file and the engine computes the trip here.
 * The URL is still the state: swaps rewrite it in place (no history entry, no server request), so
 * the share link always shows exactly what is on screen.
 */
export function RoteiroClient({ guides = {} }: { guides?: GuideLinks }) {
  const params = useSearchParams();
  const { t } = useI18n();
  const [query, setQuery] = useState(() => withoutPass(params));
  // Navigations from outside (back/forward, a link from another screen) bring a new query.
  useEffect(() => setQuery(withoutPass(params)), [params]);

  const raw = useMemo(
    () => Object.fromEntries(new URLSearchParams(query)),
    [query],
  );
  const trip = parseTrip(raw);
  const destino = destinoOf(trip);
  const first = useDestinationReady(destino, trip.de);
  // A combined trip (combo.ts) needs the second city's data too; same hook, same city when there is none.
  const second = useDestinationReady(trip.com ?? destino, trip.de);
  const base = first !== "ready" ? first : second;
  // A link may point to a search-only place (added restaurant, booked hotel, idea): fetch those first.
  const referenced = [
    ...(raw.fixo
      ? parsePins(String(raw.fixo)).flatMap((d) => [...d.stops, d.rain])
      : []),
    trip.hosp ?? null,
    ...String(raw.ideias ?? "").split(","),
  ].filter((id): id is string => Boolean(id) && id !== FREE_SLOT && id !== GAP_SLOT && id !== "_");
  const needsExtras =
    base === "ready" &&
    !extrasLoaded(destino) &&
    referenced.some((id) => !knowsPlace(destino, id));
  const [extras, setExtras] = useState<"idle" | "loading" | "failed">("idle");
  useEffect(() => {
    if (!needsExtras) return;
    setExtras("loading");
    loadExtrasClient(destino)
      .then(() => setExtras("idle"))
      .catch(() => setExtras("failed"));
  }, [needsExtras, destino]);
  const state =
    base !== "ready"
      ? base
      : extras === "failed"
        ? "failed"
        : needsExtras
          ? "loading"
          : "ready";

  // The itinerary always opens at the top (tech lead, 29/12/2026): a reload, a Back or a long screen before it left the
  // page down at the footer. Once per opening, so a swap never moves the page; a link to a stop (#parada-…) still jumps to it.
  useLayoutEffect(() => {
    window.history.scrollRestoration = "manual";
    return () => {
      window.history.scrollRestoration = "auto";
    };
  }, []);
  const opened = useRef(false);
  useLayoutEffect(() => {
    if (state !== "ready" || opened.current) return;
    opened.current = true;
    if (!window.location.hash) window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [state]);

  useEffect(() => {
    document.title = `${itineraryTitle(raw, t)} | Roteiro SC`;
  }, [raw, t]);

  // Pending while the engine rebuilds the itinerary (tech lead, 08/12/2026: undo, swaps and edits show a spinner).
  const [pending, startTransition] = useTransition();
  const replace = useCallback((href: string) => {
    const url = new URL(href, window.location.href);
    // Only the swapped stop animates (ViewTransition "swap" in ItineraryView); the page stays still.
    startTransition(() => {
      addTransitionType("swap");
      setQuery(url.search.slice(1));
    });
    window.history.replaceState(null, "", `${url.pathname}${url.search}`);
  }, [startTransition]);

  if (state === "failed") return <DestinationFailed />;
  if (state === "loading") return <RoteiroLoading query={query} />;
  return (
    <ReplaceContext value={replace}>
      <PendingContext value={pending}>
        <GuidesContext value={guides}>
          {pending && <div className={s.pendingBar} role="progressbar" aria-label={t.itinerary.updating} />}
          <ItineraryView raw={raw} />
        </GuidesContext>
      </PendingContext>
    </ReplaceContext>
  );
}

/** Slow download: the skeleton stops moving and says so (ux-critic, 06/12/2026). */
const SLOW_MS = 8000;

/**
 * The itinerary's shape while the destination data downloads (TripSkeleton). `query`: null in the static
 * shell (Suspense fallback, the server does not know the query), then the real one in the browser.
 */
export function RoteiroLoading({ query = null }: { query?: string | null }) {
  const { t } = useI18n();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(timer);
  }, []);
  const trip = skeletonTripOf(query);
  const status = slow
    ? t.loading.slowShort
    : trip?.shared && trip.place
      ? t.loading.openingIn(trip.places)
      : t.loading.itinerary;
  return (
    <TripSkeleton
      t={t}
      trip={trip}
      status={status}
      slow={slow}
      after={
        slow ? (
          <button
            type="button"
            className={`${s.btnSoft} ${s.tapTarget}`}
            onClick={() => window.location.reload()}
          >
            {t.common.retry}
          </button>
        ) : null
      }
    />
  );
}
