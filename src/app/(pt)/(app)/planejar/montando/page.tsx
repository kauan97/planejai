import { toolRobots } from "@/app/site";
import { Suspense } from "react";
import { BuildingFallback } from "@/app/(pt)/(app)/planejar/montando/BuildingFallback";
import { MontandoClient } from "./MontandoClient";

// Static shell: the steps are computed in the browser, which also downloads the destination data.
export const metadata = { title: "Montando sua viagem", robots: toolRobots };

export default function BuildingPage() {
  return (
    <Suspense fallback={<BuildingFallback lang="pt" />}>
      <MontandoClient />
    </Suspense>
  );
}
