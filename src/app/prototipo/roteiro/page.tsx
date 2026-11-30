import { Suspense } from "react";
import { RoteiroClient, RoteiroLoading } from "./RoteiroClient";

// Static shell: no request-time work on the server (Workers free plan: 10 ms of CPU per request).
// The title with destination and days is set in the browser; the page is noindex anyway.
export const metadata = { title: "Seu roteiro" };

export default function ItineraryPage() {
  return (
    <Suspense fallback={<RoteiroLoading />}>
      <RoteiroClient />
    </Suspense>
  );
}
