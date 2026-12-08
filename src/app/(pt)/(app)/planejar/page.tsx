import type { Metadata } from "next";
import { publicRobots } from "@/app/site";
import { Suspense } from "react";
import { PlanejarClient } from "./PlanejarClient";
import s from "../prototipo.module.css";

// The fallback holds the screen until the form hydrates: without it the footer jumped down (CLS 0,14).
// Static shell (no request-time work on the server); the form and the quiz run in the browser.
// Indexable since 04/12/2026 at its clean URL ("planejador de viagem SC"): every variant with the trip in
// the query string points its canonical here, so only /planejar is indexed.
export const metadata: Metadata = {
  title: { absolute: "Planejar viagem para Santa Catarina: roteiro grátis | Roteiro SC" },
  description: "Diga de onde sai, quem vai, quantos dias e quanto quer gastar: o Roteiro SC monta a viagem para Florianópolis, Bombinhas, Balneário Camboriú, Urubici, Blumenau ou Garopaba, dia a dia e com PDF.",
  alternates: { canonical: "/planejar" },
  robots: publicRobots,
};

/**
 * What the server HTML says until the form takes over (seo-critic, 06/12/2026): the page is indexable, so it
 * carries its H1 and what the planner does, never an empty shell. Same height as before (no CLS).
 */
function PlanFallback() {
  return (
    <div className={`${s.narrow} ${s.stackLg}`} style={{ minHeight: "100dvh" }}>
      <h1 className={s.h2}>Planejar sua viagem por Santa Catarina</h1>
      <p className={s.muted}>
        Diga de onde você sai, quem vai, quantos dias tem e quanto quer gastar. O Roteiro SC monta a viagem dia a dia para Florianópolis, Bombinhas, Balneário Camboriú, Urubici,
        Blumenau ou Garopaba, com chegada, hospedagem, passeios, orçamento e PDF para levar.
      </p>
      {/* The form's shape while its code arrives (tech lead, 08/12/2026: the first visit looked stuck). */}
      <div className={s.stack} aria-hidden>
        {[56, 112, 148].map((h, i) => (
          <div key={i} className={`${s.card} ${s.planSkeleton}`} style={{ height: h + 40 }}>
            <span className={s.buildSkeleton} style={{ width: 120 }} />
            <span className={s.planSkeletonField} style={{ height: h - 12 }} />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function PlanPage() {
  return (
    <Suspense fallback={<PlanFallback />}>
      <PlanejarClient />
    </Suspense>
  );
}
