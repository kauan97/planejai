import type { Metadata } from "next";
import { langAlternates, publicRobots } from "@/app/site";
import { CreditsPage } from "@/app/(pt)/(app)/creditos/CreditsPage";

export const metadata: Metadata = { title: "Fuentes y créditos", alternates: { canonical: "/es/creditos", languages: langAlternates("creditos") }, robots: publicRobots };

export default function CreditosEs() {
  return <CreditsPage lang="es" />;
}
