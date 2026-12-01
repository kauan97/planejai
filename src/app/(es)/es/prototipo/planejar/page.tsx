import { Suspense } from "react";
import { PlanejarClient } from "@/app/(pt)/prototipo/planejar/PlanejarClient";

export const metadata = { title: "Planear el viaje" };

export default function PlanPageEs() {
  return (
    <Suspense>
      <PlanejarClient />
    </Suspense>
  );
}
