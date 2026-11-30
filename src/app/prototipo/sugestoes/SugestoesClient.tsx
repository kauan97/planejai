"use client";

import { useSearchParams } from "next/navigation";
import { decodeTrip } from "@/prototype/trip";
import { destinoOf } from "@/prototype/recommend";
import { DestinationFailed, DestinationLoading, useDestinationReady } from "../_ui/useDestination";
import { SugestoesView } from "./SugestoesView";

/** Static shell + browser engine, like the itinerary (no server work per request). */
export function SugestoesClient() {
  const raw = Object.fromEntries(useSearchParams());
  const trip = decodeTrip(raw);
  const state = useDestinationReady(destinoOf(trip), trip.de);
  if (state === "failed") return <DestinationFailed />;
  if (state === "loading") return <SugestoesLoading />;
  return <SugestoesView raw={raw} />;
}

export function SugestoesLoading() {
  return <DestinationLoading text="Separando as versões da sua viagem…" shape="versions" />;
}
