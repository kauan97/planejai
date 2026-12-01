import { toolRobots } from "@/app/site";
import { Suspense } from "react";
import { SugestoesClient, SugestoesLoading } from "./SugestoesClient";

// Static shell: the versions and the budget check run in the browser.
export const metadata = { title: "3 versões da sua viagem", robots: toolRobots };

export default function SuggestionsPage() {
  return (
    <Suspense fallback={<SugestoesLoading />}>
      <SugestoesClient />
    </Suspense>
  );
}
