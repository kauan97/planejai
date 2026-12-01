import { toolRobots } from "@/app/site";
import { Suspense } from "react";
import { MontandoClient } from "@/app/(pt)/(app)/planejar/montando/MontandoClient";

export const metadata = { title: "Armando tu viaje", robots: toolRobots };

export default function BuildingPageEs() {
  return (
    <Suspense>
      <MontandoClient />
    </Suspense>
  );
}
