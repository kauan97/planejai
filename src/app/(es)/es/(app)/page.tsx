import type { Metadata } from "next";
import { langAlternates, publicRobots } from "@/app/site";
import { HomeScreen } from "@/app/(pt)/(app)/_ui/HomeScreen";

export const metadata: Metadata = {
  title: { absolute: "Roteiro SC: itinerario listo por Santa Catarina, de la costa a la sierra" },
  description: "Decinos quién va, cuántos días y cuánto querés gastar: Roteiro SC arma el itinerario día por día desde tu ciudad, con traslados, dónde dormir, qué hacer y cuánto cuesta.",
  alternates: { canonical: "/es", languages: langAlternates("home") },
  robots: publicRobots,
};

export default function PrototypeHomeEs() {
  return <HomeScreen lang="es" />;
}
