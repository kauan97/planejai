import type { Metadata } from "next";
import { publicRobots } from "@/app/site";
import { Suspense } from "react";
import { PlanejarClient } from "./PlanejarClient";

// The fallback holds the screen until the form hydrates: without it the footer jumped down (CLS 0,14).
// Static shell (no request-time work on the server); the form and the quiz run in the browser.
// Indexable since 04/12/2026 at its clean URL ("planejador de viagem SC"): every variant with the trip in
// the query string points its canonical here, so only /planejar is indexed.
export const metadata: Metadata = {
  title: { absolute: "Planejar viagem para Santa Catarina: roteiro grátis em 2 minutos | Roteiro SC" },
  description: "Diga de onde sai, quem vai, quantos dias e quanto quer gastar: o Roteiro SC monta a viagem para Florianópolis, Bombinhas, Balneário Camboriú, Urubici, Blumenau ou Garopaba, dia a dia e com PDF.",
  alternates: { canonical: "/planejar" },
  robots: publicRobots,
};

export default function PlanPage() {
  return (
    <Suspense fallback={<div style={{ minHeight: "100dvh" }} aria-hidden />}>
      <PlanejarClient />
    </Suspense>
  );
}
