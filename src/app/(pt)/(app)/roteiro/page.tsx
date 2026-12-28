import { toolRobots } from "@/app/site";
import { Suspense } from "react";
import { DataPreload } from "@/app/(pt)/(app)/_ui/DataPreload";
import { guideLinks } from "@/content/pages";
import { RoteiroClient, RoteiroLoading } from "./RoteiroClient";

// Static shell: no request-time work on the server (Workers free plan: 10 ms of CPU per request).
// Guide links come as props (small): the guides' text never enters the client bundle.
// The title with destination and days is set in the browser; the page is noindex anyway.
export const metadata = { title: "Seu roteiro", robots: toolRobots };

export default function ItineraryPage() {
  return (
    <>
      <DataPreload lang="pt" />
      <Suspense fallback={<RoteiroLoading />}>
        <RoteiroClient guides={guideLinks()} />
      </Suspense>
    </>
  );
}
