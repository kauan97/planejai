import { toolRobots } from "@/app/site";
import { AvaliarPage } from "./AvaliarPage";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export const metadata = { title: "Avaliar o roteiro", robots: toolRobots };

export default function Avaliar({ searchParams }: Props) {
  return <AvaliarPage lang="pt" searchParams={searchParams} />;
}
