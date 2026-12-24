import { describe, expect, it } from "vitest";
import { checkFields, contactOk, fitSize, lookupCep, maskContact, maskPhone } from "./BusinessForm";

const ok = { nome: "Pousada do Mar", cep: "88215-000", destino: "bombinhas", endereco: "Rua A, Bombas", numero: "s/n", booking: "", airbnb: "", whatsapp: "(47) 99999-0000", contato_nome: "Ana", contato: "ana@exemplo.com", consentimento: "on" };

describe("business form: the same rules as the server, field by field", () => {
  it("a complete form passes", () => expect(checkFields(ok)).toEqual([]));
  it("routes and tours are required only for those types", () => {
    expect(checkFields(ok, { rotas: true, passeios: true })).toEqual(["passeios", "rotas"]);
    expect(checkFields({ ...ok, passeios: "ilha-do-campeche", rotas: "aeroporto → Ilha" }, { rotas: true, passeios: true })).toEqual([]);
  });
  it("each missing field is named, in screen order", () =>
    expect(checkFields({ ...ok, nome: "", destino: "", consentimento: "" })).toEqual(["nome", "destino", "consentimento"]));
  it("the business WhatsApp is required, with the area code", () => {
    expect(checkFields({ ...ok, whatsapp: "" })).toEqual(["whatsapp"]);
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
  it("site is a link or an @, hours are only hours (first real submission, 23/12/2026)", () => {
    expect(checkFields({ ...ok, site: "@refugio_chales", horarios: "check-in às 14h, check-out às 11h" })).toEqual([]);
    expect(checkFields({ ...ok, site: "pousada.com.br" })).toEqual([]);
    expect(checkFields({ ...ok, site: "felipereischales" })).toEqual(["site"]);
    expect(checkFields({ ...ok, site: "ana@exemplo.com" })).toEqual(["site"]);
    expect(checkFields({ ...ok, horarios: "ana@exemplo.com" })).toEqual(["horarios"]);
    expect(checkFields({ ...ok, horarios: "veja em www.pousada.com.br" })).toEqual(["horarios"]);
  });
  it("a holiday house needs guests, bedrooms (0 = studio) and bathrooms", () => {
    expect(checkFields(ok, { rental: true })).toEqual(["capacidade", "quartos", "banheiros"]);
    expect(checkFields({ ...ok, capacidade: "8", quartos: "0", banheiros: "2" }, { rental: true })).toEqual([]);
    expect(checkFields({ ...ok, capacidade: "41", quartos: "3", banheiros: "0" }, { rental: true })).toEqual(["capacidade", "banheiros"]);
  });
  it("photos need the rights box", () => {
    expect(checkFields(ok, { photos: true })).toEqual(["fotos_direitos"]);
    expect(checkFields({ ...ok, fotos_direitos: "on" }, { photos: true })).toEqual([]);
  });
  it("photos shrink to 1280 px on the longest side, never grow", () => {
    expect(fitSize(4032, 3024)).toEqual({ width: 1280, height: 960 });
    expect(fitSize(3024, 4032)).toEqual({ width: 960, height: 1280 });
    expect(fitSize(800, 600)).toEqual({ width: 800, height: 600 });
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
