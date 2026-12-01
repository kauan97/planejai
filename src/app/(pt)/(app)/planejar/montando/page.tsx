import { toolRobots } from "@/app/site";
import { Suspense } from "react";
import { MontandoClient } from "./MontandoClient";

// Static shell: the steps are computed in the browser, which also downloads the destination data.
export const metadata = { title: "Montando sua viagem", robots: toolRobots };

export default function BuildingPage() {
  return (
    <Suspense>
      <MontandoClient />
    </Suspense>
  );
}
