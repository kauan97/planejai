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

export default function PrototypeHome() {
  return <HomeScreen lang="pt" />;
}
