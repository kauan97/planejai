import { Icon } from "../_ui/Icon";
import { Mascot } from "../_ui/Mascot";
import { ViagensClient } from "./ViagensClient";

// Static shell: the list lives on this device (localStorage), read in the browser.
export const metadata = { title: "Minhas viagens" };

export default function TripsPage() {
  return (
    <ViagensClient
      empty={<Mascot size={44}>Nenhuma viagem salva ainda. Monte a primeira em dois minutos e toque em “Salvar em Minhas viagens”.</Mascot>}
      icons={{ open: <Icon name="chevronRight" size={18} />, device: <Icon name="info" size={14} />, plus: <Icon name="plus" size={18} /> }}
    />
  );
}
