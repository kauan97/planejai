import type { Metadata } from "next";
import { publicRobots } from "@/app/site";
import { CreditsPage } from "./CreditsPage";

export const metadata: Metadata = { title: "Fontes e créditos", alternates: { canonical: "/creditos" }, robots: publicRobots };

export default function Creditos() {
  return <CreditsPage lang="pt" />;
}
