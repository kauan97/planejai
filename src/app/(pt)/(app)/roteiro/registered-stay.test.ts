import { describe, expect, it } from "vitest";
import { ui as pt } from "@/i18n/ui/pt";
import { ui as es } from "@/i18n/ui/es";
import type { Itinerary } from "@/prototype/engine";
import { stayMessage, stayReasons, stayWhatsappLink } from "./registered-stay";

const S = pt.itinerary.stay;
const card = (km: number | null, offers: Itinerary["registered"][number]["stay"]["offers"] = []): Itinerary["registered"][number] => ({
  place: { id: "x", kind: "lodging", name: "Casa X", geo: { lat: 0, lng: 0 }, neighborhood: null, region: "zimbros", tags: { tourism: "guest_house", capacity: "2" }, wikidata: null, source: "owner" },
  stay: { id: "x", kind: "inn", offers },
  km,
});

describe("registered lodging card", () => {
  it("the WhatsApp message says where they found it, when and how many, and leaves out what we do not know", () => {
    expect(stayMessage(S, { city: "Bombinhas", adultos: 2, criancas: [], dates: { from: "2027-01-10", to: "2027-01-13" }, month: "janeiro" })).toBe(
      "Oi! Encontrei vocês no Roteiro SC. Vou para Bombinhas de 10/01 a 13/01. Somos 2 adultos. Tem disponibilidade?",
    );
    expect(stayMessage(S, { city: "Bombinhas", adultos: 2, criancas: [6], dates: null, month: "janeiro" })).toBe(
      "Oi! Encontrei vocês no Roteiro SC. Vou para Bombinhas em janeiro. Somos 2 adultos e 1 criança de 6 anos. Tem disponibilidade?",
    );
    expect(stayMessage(es.itinerary.stay, { city: "Bombinhas", adultos: 1, criancas: [4, 9], dates: null, month: "enero" })).toBe(
      "¡Hola! Los encontré en Roteiro SC. Voy a Bombinhas en enero. Somos 1 adulto y 2 chicos (4, 9 años). ¿Tienen disponibilidad?",
    );
    expect(stayWhatsappLink("5548999999999", "Oi! Tem?")).toBe("https://wa.me/5548999999999?text=Oi!%20Tem%3F");
  });

  it("'Por que esta?' is made only of the trip's needs and what the owner ticked", () => {
    expect(stayReasons(S, card(4), { pet: false, mobilidade: false, kids: false })).toBe("Cabe o grupo (até 2 pessoas), a 4 km da base do roteiro.");
    expect(stayReasons(S, card(null, ["pet", "estacionamento", "acessivel"]), { pet: true, mobilidade: false, kids: false })).toBe(
      "Cabe o grupo (até 2 pessoas), na mesma região da base do roteiro, aceita pet, vaga de carro.",
    );
  });
});
