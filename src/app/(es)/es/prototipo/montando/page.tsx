import { Suspense } from "react";
import { MontandoClient } from "@/app/(pt)/prototipo/montando/MontandoClient";

export const metadata = { title: "Armando tu viaje" };

export default function BuildingPageEs() {
  return (
    <Suspense>
      <MontandoClient />
    </Suspense>
  );
}
