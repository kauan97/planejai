import { toolRobots } from "@/app/site";
import { Suspense } from "react";
import { DataPreload } from "@/app/(pt)/(app)/_ui/DataPreload";
import { SugestoesClient, SugestoesLoading } from "@/app/(pt)/(app)/planejar/sugestoes/SugestoesClient";

export const metadata = { title: "3 versiones de tu viaje", robots: toolRobots };

export default function SuggestionsPageEs() {
  return (
    <>
      <DataPreload lang="es" />
      <Suspense fallback={<SugestoesLoading />}>
        <SugestoesClient />
      </Suspense>
    </>
  );
}
