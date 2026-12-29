"use client";

import { useSearchParams } from "next/navigation";
import { decodeTrip } from "@/prototype/trip";
import { withTuneMemory } from "@/prototype/tune-memory";
import { useI18n } from "@/i18n/context";
import { destinoOf } from "@/prototype/recommend";
import { DestinationFailed, DestinationLoading, useDestinationReady } from "../../_ui/useDestination";
import { SugestoesView } from "./SugestoesView";

/** Static shell + browser engine, like the itinerary (no server work per request). */
export function SugestoesClient() {
  // Every way into an itinerary passes here: what was marked in Personalizar comes back (tune-memory.ts).
  const raw = withTuneMemory(Object.fromEntries(useSearchParams()));
  const trip = decodeTrip(raw);
  const first = useDestinationReady(destinoOf(trip), trip.de);
  // A combined trip needs the second city too (combo.ts).
  const second = useDestinationReady(trip.com ?? destinoOf(trip), trip.de);
  const state = first !== "ready" ? first : second;
  if (state === "failed") return <DestinationFailed />;
  if (state === "loading") return <SugestoesLoading />;
  return <SugestoesView raw={raw} />;
}

export function SugestoesLoading() {
  const { t } = useI18n();
  return <DestinationLoading text={t.loading.versions} shape="versions" />;
}
