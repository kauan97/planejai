import { describe, expect, it } from "vitest";
import { ui as pt } from "@/i18n/ui/pt";
import { ui as es } from "@/i18n/ui/es";
import { WHATSAPP_NUMBER } from "@/app/site";
import { contactMessage, contactPlace, pageTitle, showsFloating, validNumber, whatsappLink } from "./whatsapp";

describe("WhatsApp contact", () => {
  it("accepts only digits with the country code", () => {
    expect(validNumber("5548999990000")).toBe(true);
    expect(validNumber("+55 48 99999-0000")).toBe(false);
    expect(validNumber("48999")).toBe(false);
    expect(validNumber(null)).toBe(false);
  });

  it("the configured number, when set, is valid (an invalid one would hide the button silently)", () => {
    if (WHATSAPP_NUMBER !== null) expect(validNumber(WHATSAPP_NUMBER)).toBe(true);
  });

  it("builds a wa.me link with the message encoded", () => {
    expect(whatsappLink("5548999990000", "Olá! Vim & tal")).toBe("https://wa.me/5548999990000?text=Ol%C3%A1!%20Vim%20%26%20tal");
  });

  it("no floating button on tool screens, in both languages", () => {
    for (const p of ["/planejar", "/roteiro", "/r/abc", "/viagens", "/avaliar", "/cadastre-seu-negocio", "/es/planejar", "/es/roteiro", "/es/r/abc"]) expect(showsFloating(p)).toBe(false);
    for (const p of ["/", "/es", "/destinos/florianopolis", "/destinos/bombinhas/praias", "/sobre", "/ig", "/roteiros-x"]) expect(showsFloating(p)).toBe(true);
  });

  it("tells where the tap came from", () => {
    expect(contactPlace("/")).toBe("inicio");
    expect(contactPlace("/es")).toBe("inicio");
    expect(contactPlace("/destinos/bombinhas/praias")).toBe("guia");
    expect(contactPlace("/cadastre-seu-negocio")).toBe("negocio");
    expect(contactPlace("/sobre")).toBe("pagina");
  });

  it("strips the brand suffix from the tab title", () => {
    expect(pageTitle("Praias de Bombinhas: qual escolher | Roteiro SC")).toBe("Praias de Bombinhas: qual escolher");
    expect(pageTitle("Sem sufixo")).toBe("Sem sufixo");
  });

  it("the ready message carries the guide's title, the business intent, or a plain greeting", () => {
    const t = pt.contact;
    expect(contactMessage(t, "/destinos/bombinhas/praias", "Praias de Bombinhas | Roteiro SC")).toBe("Olá! Vim pelo guia “Praias de Bombinhas” do Roteiro SC e queria tirar uma dúvida.");
    expect(contactMessage(t, "/destinos/bombinhas/praias", null)).toBe(t.hello);
    expect(contactMessage(t, "/cadastre-seu-negocio", "Cadastre seu negócio | Roteiro SC")).toBe(t.business);
    expect(contactMessage(t, "/sobre", "Sobre | Roteiro SC")).toBe(t.hello);
    expect(contactMessage(es.contact, "/es", null)).toBe(es.contact.hello);
  });

  it("both dictionaries keep the page placeholder", () => {
    expect(pt.contact.fromPage).toContain("{pagina}");
    expect(es.contact.fromPage).toContain("{pagina}");
  });
});
