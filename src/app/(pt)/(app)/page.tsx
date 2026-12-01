import type { Metadata } from "next";
import { publicRobots } from "@/app/site";
import { HomeScreen } from "./_ui/HomeScreen";

export const metadata: Metadata = {
  title: { absolute: "Roteiro SC: roteiro de viagem pronto por Santa Catarina, do litoral à serra" },
  description:
    "Diga quem vai, quantos dias e quanto quer gastar: o Roteiro SC monta o roteiro dia a dia saindo da sua cidade, com transporte, onde ficar, o que fazer e quanto custa.",
  alternates: { canonical: "/" },
  robots: publicRobots,
};

export default function PrototypeHome() {
  return <HomeScreen lang="pt" />;
}
