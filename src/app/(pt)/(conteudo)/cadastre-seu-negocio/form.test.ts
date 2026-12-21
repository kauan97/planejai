import { describe, expect, it } from "vitest";
import { checkFields, contactOk, lookupCep, maskContact, maskPhone } from "./BusinessForm";

const ok = { nome: "Pousada do Mar", cep: "88215-000", destino: "bombinhas", endereco: "Rua A, Bombas", numero: "s/n", booking: "", airbnb: "", whatsapp: "", contato_nome: "Ana", contato: "ana@exemplo.com", consentimento: "on" };

describe("business form: the same rules as the server, field by field", () => {
  it("a complete form passes", () => expect(checkFields(ok)).toEqual([]));
  it("routes and tours are required only for those types", () => {
    expect(checkFields(ok, { rotas: true, passeios: true })).toEqual(["passeios", "rotas"]);
    expect(checkFields({ ...ok, passeios: "ilha-do-campeche", rotas: "aeroporto → Ilha" }, { rotas: true, passeios: true })).toEqual([]);
  });
  it("each missing field is named, in screen order", () =>
    expect(checkFields({ ...ok, nome: "", destino: "", consentimento: "" })).toEqual(["nome", "destino", "consentimento"]));
  it("the business WhatsApp is optional but must have the area code", () => {
    expect(checkFields({ ...ok, whatsapp: "9999-0000" })).toEqual(["whatsapp"]);
    expect(checkFields({ ...ok, whatsapp: "(47) 99999-0000" })).toEqual([]);
  });
  it("the contact is an e-mail or a phone with area code", () => {
    expect(contactOk("ana@exemplo.com")).toBe(true);
    expect(contactOk("(48) 98888-7777")).toBe(true);
    expect(contactOk("me chama no zap")).toBe(false);
  });

  it("listing links are optional, but must be of the right site", () => {
    expect(checkFields({ ...ok, booking: "booking.com/hotel/br/pousada.html", airbnb: "https://www.airbnb.com.br/rooms/1" })).toEqual([]);
    expect(checkFields({ ...ok, booking: "https://www.airbnb.com.br/rooms/1" })).toEqual(["booking"]);
  });
  it("CEP and number are required; s/n is a number", () => {
    expect(checkFields({ ...ok, cep: "8821", numero: "" })).toEqual(["cep", "numero"]);
    expect(checkFields({ ...ok, numero: "120" })).toEqual([]);
  });
});

describe("CEP lookup (ViaCEP)", () => {
  const cities = [
    { id: "bombinhas", name: "Bombinhas", ibge: ["4202453"] },
    { id: "florianopolis", name: "Florianópolis", ibge: ["4205407"] },
  ];
  const reply = (body: object, ok = true) => (async () => ({ ok, json: async () => body })) as unknown as typeof fetch;

  it("a town-wide CEP (Bombinhas) picks the city and asks for the street", async () => {
    const r = await lookupCep("88215000", cities, reply({ logradouro: "", bairro: "", localidade: "Bombinhas", ibge: "4202453" }));
    expect(r).toMatchObject({ street: "", city: "bombinhas", note: { kind: "street" } });
  });
  it("a street CEP fills street and neighborhood", async () => {
    const r = await lookupCep("88062000", cities, reply({ logradouro: "Rua X", bairro: "Lagoa", localidade: "Florianópolis", ibge: "4205407" }));
    expect(r).toMatchObject({ street: "Rua X, Lagoa", city: "florianopolis", note: { kind: "ok" } });
  });
  it("a town we do not cover keeps the street and says so", async () => {
    const r = await lookupCep("88300000", cities, reply({ logradouro: "", bairro: "", localidade: "Itajaí", ibge: "4208203" }));
    expect(r).toMatchObject({ city: null, note: { kind: "outside" } });
  });
  it("unknown CEP and no network never block the form", async () => {
    expect((await lookupCep("00000000", cities, reply({ erro: true }))).note.kind).toBe("unknown");
    const down = (async () => { throw new Error("offline"); }) as unknown as typeof fetch;
    expect((await lookupCep("88215000", cities, down)).note.kind).toBe("offline");
  });
});

describe("contact masks", () => {
  it("phones take the Brazilian mask as they are typed", () => {
    expect(maskPhone("4")).toBe("(4");
    expect(maskPhone("4899")).toBe("(48) 99");
    expect(maskPhone("4899999")).toBe("(48) 99999");
    expect(maskPhone("48999990000")).toBe("(48) 99999-0000");
    expect(maskPhone("4833334444")).toBe("(48) 3333-4444");
    expect(maskPhone("489999900001234")).toBe("(48) 99999-0000");
    expect(maskPhone("+5548999990000")).toBe("+55 (48) 99999-0000");
  });
  it("a letter or @ makes it an e-mail, never masked", () => {
    expect(maskContact("Ana@Exemplo.com ")).toEqual({ value: "ana@exemplo.com", kind: "email" });
    expect(maskContact("ana")).toEqual({ value: "ana", kind: "email" });
    expect(maskContact("48 99999 0000")).toEqual({ value: "(48) 99999-0000", kind: "phone" });
    expect(maskContact("  ")).toEqual({ value: "", kind: "empty" });
  });
  it("what the mask produces is what the server accepts", () => {
    expect(contactOk(maskContact("48999990000").value)).toBe(true);
    expect(contactOk(maskContact("+5548999990000").value)).toBe(true);
    expect(contactOk(maskContact("ana@exemplo.com").value)).toBe(true);
    expect(contactOk(maskContact("4899").value)).toBe(false);
  });
});
