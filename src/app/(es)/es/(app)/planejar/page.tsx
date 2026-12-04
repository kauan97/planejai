import { toolRobots } from "@/app/site";
import { Suspense } from "react";
import { PlanejarClient } from "@/app/(pt)/(app)/planejar/PlanejarClient";

export const metadata = { title: "Planear el viaje", robots: toolRobots };

export default function PlanPageEs() {
  return (
    <Suspense fallback={<div style={{ minHeight: "100dvh" }} aria-hidden />}>
      <PlanejarClient />
    </Suspense>
  );
}
