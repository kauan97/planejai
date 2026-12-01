import { toolRobots } from "@/app/site";
import { Suspense } from "react";
import { PlanejarClient } from "./PlanejarClient";

// Static shell (no request-time work on the server); the form and the quiz run in the browser.
export const metadata = { title: "Planejar viagem", robots: toolRobots };

export default function PlanPage() {
  return (
    <Suspense>
      <PlanejarClient />
    </Suspense>
  );
}
