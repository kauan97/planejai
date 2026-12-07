import type { Metadata } from "next";
import { toolRobots } from "@/app/site";
import { CreditsPage } from "./CreditsPage";

// noindex, follow (06/12/2026, tech lead): no search of its own and a description like the home's; out of the sitemap.
export const metadata: Metadata = { title: "Fontes e créditos", alternates: { canonical: "/creditos" }, robots: toolRobots };

export default function Creditos() {
  return <CreditsPage lang="pt" />;
}
