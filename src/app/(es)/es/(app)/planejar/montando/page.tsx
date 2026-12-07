import { toolRobots } from "@/app/site";
import { Suspense } from "react";
import { BuildingFallback } from "@/app/(pt)/(app)/planejar/montando/BuildingFallback";
import { MontandoClient } from "@/app/(pt)/(app)/planejar/montando/MontandoClient";

export const metadata = { title: "Armando tu viaje", robots: toolRobots };

export default function BuildingPageEs() {
  return (
    <Suspense fallback={<BuildingFallback lang="es" />}>
      <MontandoClient />
    </Suspense>
  );
}
