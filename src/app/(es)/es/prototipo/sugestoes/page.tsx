import { Suspense } from "react";
import { SugestoesClient, SugestoesLoading } from "@/app/(pt)/prototipo/sugestoes/SugestoesClient";

export const metadata = { title: "3 versiones de tu viaje" };

export default function SuggestionsPageEs() {
  return (
    <Suspense fallback={<SugestoesLoading />}>
      <SugestoesClient />
    </Suspense>
  );
}
