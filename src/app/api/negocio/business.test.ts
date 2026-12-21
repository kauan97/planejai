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
    expect(v.slice(13)).toEqual(["88215000", "100", null, null, null, null]);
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
    const t = BusinessForm.parse({ ...ok, tipo: "transfer", rotas: "aeroporto de Florianópolis → toda a Ilha", oferece: ["cadeirinha", "aeroporto", "pet", "tambem_passeio"] });
    expect(t.rotas).toBe("aeroporto de Florianópolis → toda a Ilha");
    expect(t.oferece).toEqual(["cadeirinha", "aeroporto", "tambem_passeio"]);
    expect(insertValues(t, new Date()).at(-1)).toBe("aeroporto de Florianópolis → toda a Ilha");
    const h = BusinessForm.parse({ ...ok, rotas: "x a y", oferece: ["pet", "cadeirinha"] });
    expect(h.rotas).toBeNull();
    expect(h.oferece).toEqual(["pet"]);
  });
  it("a tour company that also does transfers keeps routes and transfer offers", () => {
    const p = BusinessForm.parse({ ...ok, tipo: "passeio", rotas: "Navegantes → Bombinhas", oferece: ["tambem_transfer", "cadeirinha"] });
    expect(p.rotas).toBe("Navegantes → Bombinhas");
    expect(p.oferece).toEqual(["tambem_transfer", "cadeirinha"]);
    expect(BusinessForm.parse({ ...ok, tipo: "passeio", rotas: "x", oferece: ["cadeirinha"] })).toMatchObject({ rotas: null, oferece: [] });
  });
  it("an unknown type is refused", () => {
    expect(BusinessForm.safeParse({ ...ok, tipo: "taxi" }).success).toBe(false);
  });
});
