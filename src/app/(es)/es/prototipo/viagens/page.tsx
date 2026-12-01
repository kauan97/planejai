import { Icon } from "@/app/(pt)/prototipo/_ui/Icon";
import { ViagensClient } from "@/app/(pt)/prototipo/viagens/ViagensClient";

export const metadata = { title: "Mis viajes" };

export default function TripsPageEs() {
  return <ViagensClient icons={{ open: <Icon name="chevronRight" size={18} />, device: <Icon name="info" size={14} />, plus: <Icon name="plus" size={18} /> }} />;
}
