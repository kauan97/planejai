import { toolRobots } from "@/app/site";
import { Suspense } from "react";
import { PlanejarClient } from "@/app/(pt)/(app)/planejar/PlanejarClient";

export const metadata = { title: "Planear el viaje", robots: toolRobots };

export default function PlanPageEs() {
  return (
    <Suspense>
      <PlanejarClient />
    </Suspense>
  );
}
