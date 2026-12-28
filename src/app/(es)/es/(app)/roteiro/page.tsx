import { toolRobots } from "@/app/site";
import { Suspense } from "react";
import { DataPreload } from "@/app/(pt)/(app)/_ui/DataPreload";
import { RoteiroClient, RoteiroLoading } from "@/app/(pt)/(app)/roteiro/RoteiroClient";

export const metadata = { title: "Tu itinerario", robots: toolRobots };

export default function ItineraryPageEs() {
  return (
    <>
      <DataPreload lang="es" />
      <Suspense fallback={<RoteiroLoading />}>
        <RoteiroClient />
      </Suspense>
    </>
  );
}
