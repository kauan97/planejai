import { toolRobots } from "@/app/site";
import { AvaliarPage } from "@/app/(pt)/(app)/avaliar/AvaliarPage";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export const metadata = { title: "Opinar sobre el itinerario", robots: toolRobots };

export default function AvaliarEs({ searchParams }: Props) {
  return <AvaliarPage lang="es" searchParams={searchParams} />;
}
