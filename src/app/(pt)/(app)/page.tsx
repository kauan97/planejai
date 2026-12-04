import type { Metadata } from "next";
import { langAlternates, publicRobots } from "@/app/site";
import { HomeScreen } from "./_ui/HomeScreen";

export const metadata: Metadata = {
  title: { absolute: "Roteiro de viagem grátis por Santa Catarina | Roteiro SC" },
  description:
    "Planejador de viagem gratuito para Santa Catarina: diga quem vai, quantos dias e quanto quer gastar e receba o roteiro dia a dia, sem cadastro.",
  alternates: { canonical: "/", languages: langAlternates("home") },
  robots: publicRobots,
};

/**
 * Travelpayouts site verification (03/12/2026, tech lead's account). Only on the home (the page they check),
 * async, so the guides and the itinerary carry no third-party script (Core Web Vitals, LGPD). React hoists an
 * async <script src> into <head>. Keep the "Drive"/auto-link tools off in their panel: links are ours
 * (rel="sponsored", fixed order) — see docs/plano-monetizacao.md.
 */
const TRAVELPAYOUTS_VERIFY = "https://tpembars.com/NjExMTky.js?t=611192";

export default function PrototypeHome() {
  return (
    <>
      <script async src={TRAVELPAYOUTS_VERIFY} data-cmp-ab="2" />
      <HomeScreen lang="pt" />
    </>
  );
}
