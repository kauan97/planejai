import { toolRobots } from "@/app/site";
import { Suspense } from "react";
import { RoteiroClient, RoteiroLoading } from "@/app/(pt)/(app)/roteiro/RoteiroClient";

export const metadata = { title: "Tu itinerario", robots: toolRobots };

export default function ItineraryPageEs() {
  return (
    <Suspense fallback={<RoteiroLoading />}>
      <RoteiroClient />
    </Suspense>
  );
}
