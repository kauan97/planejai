import { toolRobots } from "@/app/site";
import { Icon } from "@/app/(pt)/(app)/_ui/Icon";
import { ViagensClient } from "@/app/(pt)/(app)/viagens/ViagensClient";

export const metadata = { title: "Mis viajes", robots: toolRobots };

export default function TripsPageEs() {
  return <ViagensClient icons={{ open: <Icon name="chevronRight" size={18} />, device: <Icon name="info" size={14} />, plus: <Icon name="plus" size={18} /> }} />;
}
