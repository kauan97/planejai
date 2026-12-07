import type { Metadata } from "next";
import { toolRobots } from "@/app/site";
import { CreditsPage } from "@/app/(pt)/(app)/creditos/CreditsPage";

// noindex, follow (06/12/2026, tech lead): no search of its own and a description like the home's; out of the sitemap.
export const metadata: Metadata = { title: "Fuentes y créditos", alternates: { canonical: "/es/creditos" }, robots: toolRobots };

export default function CreditosEs() {
  return <CreditsPage lang="es" />;
}
