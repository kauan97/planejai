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
  it("the WhatsApp message is rich: where they found it, dates and nights, who, how they come, pet and access, the price asked", () => {
    const base = { city: "Bombinhas", adultos: 2, idosos: 0, criancas: [], dates: { from: "2027-01-10", to: "2027-01-13" }, month: "janeiro", days: 4, travel: null, pet: false, accessible: false };
    expect(stayMessage(S, base)).toBe(
      "Oi! Encontrei vocês no Roteiro SC (roteirosc.com.br) e gostaria de saber sobre a hospedagem em Bombinhas.\n\n" +
        "📅 De 10/01 a 13/01, 3 noites\n👥 Somos 2 adultos\n\n" +
        "Tem disponibilidade? Qual seria o valor para essas datas?",
    );
    expect(
      stayMessage(S, { ...base, criancas: [6], dates: null, travel: { mode: "car", from: "Curitiba, PR" }, pet: true, accessible: true }),
    ).toBe(
      "Oi! Encontrei vocês no Roteiro SC (roteirosc.com.br) e gostaria de saber sobre a hospedagem em Bombinhas.\n\n" +
        "📅 Em janeiro, 3 noites (ainda sem data fechada)\n👥 Somos 2 adultos e 1 criança de 6 anos\n🚗 Vamos de carro, saindo de Curitiba, PR\n🐾 Vamos levar um pet\n♿ Precisamos de quarto acessível\n\n" +
        "Tem disponibilidade? Qual seria o valor para essas datas?",
    );
    expect(stayMessage(S, { ...base, days: 2 })).toContain("1 noite\n");
    // The engine's pick of bus or plane is not their plan: only where they leave from. Seniors count apart.
    expect(stayMessage(S, { ...base, idosos: 1, criancas: [3], travel: { mode: null, from: "Lages, SC" } })).toContain(
      "👥 Somos 2 adultos, 1 idoso e 1 criança de 3 anos\n📍 Saindo de Lages, SC\n",
    );
    expect(stayMessage(es.itinerary.stay, { ...base, adultos: 1, criancas: [4, 9], dates: null, month: "enero", travel: { mode: "bus", from: "Buenos Aires, Argentina" } })).toBe(
      "¡Hola! Los encontré en Roteiro SC (roteirosc.com.br) y quería consultar por el alojamiento en Bombinhas.\n\n" +
        "📅 En enero, 3 noches (todavía sin fecha cerrada)\n👥 Somos 1 adulto y 2 chicos (4, 9 años)\n🚌 Vamos en micro desde Buenos Aires, Argentina\n\n" +
        "¿Tienen disponibilidad? ¿Cuál sería el precio para esas fechas?",
    );
    expect(stayWhatsappLink("5548999999999", "Oi!\nTem?")).toBe("https://wa.me/5548999999999?text=Oi!%0ATem%3F");
  });

  it("'Por que esta?' is made only of the trip's needs and what the owner ticked", () => {
    expect(stayReasons(S, card(4), { pet: false, mobilidade: false, kids: false })).toBe("Cabe o grupo (até 2 pessoas), a 4 km da base do roteiro.");
    expect(stayReasons(S, card(null, ["pet", "estacionamento", "acessivel"]), { pet: true, mobilidade: false, kids: false })).toBe(
      "Cabe o grupo (até 2 pessoas), na mesma região da base do roteiro, aceita pet, vaga de carro.",
    );
  });
});
