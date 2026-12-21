import { describe, expect, it } from "vitest";
import { BusinessForm, insertValues, readBusiness } from "./business";

const ok = {
  tipo: "hospedagem",
  nome: "  Pousada  do Mar ",
  destino: "bombinhas",
  endereco: "Rua das Garoupas, Bombas",
  cep: "88215-000",
  numero: "100",
  whatsapp: "(47) 99999-0000",
  oferece: ["pet", "cafe", "pet"],
  contato_nome: "João",
  contato: "joao@exemplo.com",
  consentimento: true,
};
const site = (extra: Record<string, string> = {}) => new Headers({ origin: "https://roteirosc.com.br", "user-agent": "Mozilla/5.0", ...extra });

describe("Cadastre seu negócio: what the route accepts", () => {
  it("a complete form is cleaned and stored", () => {
    const f = readBusiness(ok, site(), "roteirosc.com.br")!;
    expect(f.nome).toBe("Pousada do Mar");
    expect(f.whatsapp).toBe("47999990000");
    expect(f.oferece).toEqual(["pet", "cafe"]);
    expect(f.site).toBeNull();
    const v = insertValues(f, new Date("2026-12-21T12:00:00Z"));
    expect(v[0]).toBe("2026-12-21T12:00:00.000Z");
    expect(v[9]).toBe("pet,cafe");
    expect(v.slice(13)).toEqual(["88215000", "100", null, null, null, null, null, null]);
  });
  it("no consent, no storage (LGPD)", () => {
    expect(BusinessForm.safeParse({ ...ok, consentimento: false }).success).toBe(false);
    expect(BusinessForm.safeParse({ ...ok, consentimento: undefined }).success).toBe(false);
  });
  it("the contact must be an e-mail or a phone with area code", () => {
    expect(BusinessForm.safeParse({ ...ok, contato: "47 99999-0000" }).success).toBe(true);
    expect(BusinessForm.safeParse({ ...ok, contato: "me liga" }).success).toBe(false);
  });
  it("CEP with 8 digits; number or s/n (rural inns)", () => {
    expect(BusinessForm.safeParse({ ...ok, cep: "8821500" }).success).toBe(false);
    expect(BusinessForm.parse({ ...ok, numero: "SN" }).numero).toBe("s/n");
    expect(BusinessForm.parse({ ...ok, numero: "sem número" }).numero).toBe("s/n");
    expect(BusinessForm.parse({ ...ok, numero: "120A" }).numero).toBe("120a");
    expect(BusinessForm.safeParse({ ...ok, numero: "perto da praia" }).success).toBe(false);
  });
  it("refuses robots (hidden field), other sites, unknown cities and extra fields", () => {
    expect(readBusiness({ ...ok, site_url: "x" }, site(), "roteirosc.com.br")).toBeNull();
    expect(readBusiness(ok, site({ origin: "https://outro.com" }), "roteirosc.com.br")).toBeNull();
    expect(readBusiness({ ...ok, destino: "gramado" }, site(), "roteirosc.com.br")).toBeNull();
    expect(readBusiness({ ...ok, cpf: "123" }, site(), "roteirosc.com.br")).toBeNull();
  });
  it("long text is cut to the column limits", () => {
    const f = BusinessForm.parse({ ...ok, descricao: "a".repeat(2000), horarios: "b".repeat(900) });
    expect(f.descricao!.length).toBe(600);
    expect(f.horarios!.length).toBe(300);
  });

  it("lodging listing links: own site only, query string dropped", () => {
    const f = BusinessForm.parse({
      ...ok,
      booking: "https://www.booking.com/hotel/br/pousada-do-mar.pt-br.html?aid=999&checkin=2027-01-02",
      airbnb: "airbnb.com.br/rooms/12345?adults=2",
    });
    expect(f.booking).toBe("https://www.booking.com/hotel/br/pousada-do-mar.pt-br.html");
    expect(f.airbnb).toBe("https://airbnb.com.br/rooms/12345");
    expect(BusinessForm.safeParse({ ...ok, booking: "https://booking.com.golpe.xyz/hotel" }).success).toBe(false);
    expect(BusinessForm.safeParse({ ...ok, airbnb: "https://www.booking.com/hotel/br/x.html" }).success).toBe(false);
    expect(BusinessForm.safeParse({ ...ok, booking: "javascript:alert(1)" }).success).toBe(false);
  });
  it("other types drop the listing links", () => {
    const f = BusinessForm.parse({ ...ok, tipo: "restaurante", booking: "https://www.booking.com/hotel/br/x.html" });
    expect(f.booking).toBeNull();
  });
  it("transfer: routes and transfer offers kept; a lodging drops them", () => {
    const t = BusinessForm.parse({ ...ok, tipo: "transfer", rotas: "aeroporto de Florianópolis → toda a Ilha", oferece: ["cadeirinha", "aeroporto", "pet", "tambem_passeio"], passeios_outros: "escuna" });
    expect(t.rotas).toBe("aeroporto de Florianópolis → toda a Ilha");
    expect(t.oferece).toEqual(["cadeirinha", "aeroporto", "pet", "tambem_passeio"]);
    expect(insertValues(t, new Date())[18]).toBe("aeroporto de Florianópolis → toda a Ilha");
    const h = BusinessForm.parse({ ...ok, rotas: "x a y", oferece: ["pet", "cadeirinha"] });
    expect(h.rotas).toBeNull();
    expect(h.oferece).toEqual(["pet"]);
  });
  it("a tour company that also does transfers keeps routes and transfer offers", () => {
    const p = BusinessForm.parse({ ...ok, tipo: "passeio", passeios_outros: "escuna", rotas: "Navegantes → Bombinhas", oferece: ["tambem_transfer", "cadeirinha"] });
    expect(p.rotas).toBe("Navegantes → Bombinhas");
    expect(p.oferece).toEqual(["tambem_transfer", "cadeirinha"]);
    expect(BusinessForm.parse({ ...ok, tipo: "passeio", passeios_outros: "escuna", rotas: "x", oferece: ["cadeirinha"] })).toMatchObject({ rotas: null, oferece: [] });
  });
  it("tours: only the city's curated ids are kept, plus the free-text queue; other types drop both", () => {
    const p = BusinessForm.parse({ ...ok, tipo: "passeio", destino: "florianopolis", passeios: ["barco-pirata-da-ponte-hercilio-luz", "inventado", "ilha-do-campeche"], passeios_outros: "catamarã na Beira-Mar" });
    expect(p.passeios).toEqual(["barco-pirata-da-ponte-hercilio-luz", "ilha-do-campeche"]);
    expect(p.passeios_outros).toBe("catamarã na Beira-Mar");
    const v = insertValues(p, new Date());
    expect(v.slice(-2)).toEqual(["barco-pirata-da-ponte-hercilio-luz,ilha-do-campeche", "catamarã na Beira-Mar"]);
    expect(BusinessForm.parse({ ...ok, tipo: "passeio", destino: "bombinhas", passeios: ["barco-pirata-da-ponte-hercilio-luz"] }).passeios).toEqual([]);
    expect(BusinessForm.parse({ ...ok, passeios: ["ilha-do-campeche"], passeios_outros: "x y" })).toMatchObject({ passeios: [], passeios_outros: null });
    const t = BusinessForm.parse({ ...ok, tipo: "transfer", destino: "florianopolis", rotas: "aeroporto → Ilha", oferece: ["tambem_passeio"], passeios: ["ilha-do-campeche"] });
    expect(t.passeios).toEqual(["ilha-do-campeche"]);
  });
  it("a transfer needs its routes and a tour company at least one tour", () => {
    expect(BusinessForm.safeParse({ ...ok, tipo: "transfer" }).success).toBe(false);
    expect(BusinessForm.safeParse({ ...ok, tipo: "passeio" }).success).toBe(false);
    expect(BusinessForm.safeParse({ ...ok, tipo: "passeio", passeios_outros: "escuna em Canasvieiras" }).success).toBe(true);
    expect(BusinessForm.safeParse({ ...ok, tipo: "passeio", oferece: ["tambem_transfer"], passeios_outros: "escuna" }).success).toBe(false);
  });
  it("each type keeps only the offers that fit it (no breakfast at a bar, no parking for a transfer)", () => {
    expect(BusinessForm.parse({ ...ok, tipo: "bar", oferece: ["cafe", "criancas", "pet", "reserva_online"] }).oferece).toEqual(["pet", "reserva_online"]);
    expect(BusinessForm.parse({ ...ok, tipo: "restaurante", oferece: ["cafe", "criancas"] }).oferece).toEqual(["criancas"]);
    expect(BusinessForm.parse({ ...ok, tipo: "transfer", rotas: "aeroporto → Ilha", oferece: ["estacionamento", "criancas", "cadeirinha"] }).oferece).toEqual(["cadeirinha"]);
    expect(BusinessForm.parse({ ...ok, oferece: ["cafe"] }).oferece).toEqual(["cafe"]);
  });
  it("an unknown type is refused", () => {
    expect(BusinessForm.safeParse({ ...ok, tipo: "taxi" }).success).toBe(false);
  });
});
