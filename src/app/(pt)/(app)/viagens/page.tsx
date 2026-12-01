import { toolRobots } from "@/app/site";
import { Icon } from "../_ui/Icon";
import { ViagensClient } from "./ViagensClient";

// Static shell: the list lives on this device (localStorage), read in the browser.
export const metadata = { title: "Minhas viagens", robots: toolRobots };

export default function TripsPage() {
  return <ViagensClient icons={{ open: <Icon name="chevronRight" size={18} />, device: <Icon name="info" size={14} />, plus: <Icon name="plus" size={18} /> }} />;
}
