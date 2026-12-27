import { describe, expect, it } from "vitest";
import { shareQuery } from "./share-query";

describe("shareQuery: one shape for every shared link", () => {
  it("makes Floripa's default destino explicit", () => {
    expect(shareQuery("versao=sossego")).toBe("destino=florianopolis&versao=sossego&ver=1");
  });
  it("orders trip keys like DEFAULTS, then the itinerary state, then ver and via", () => {
    expect(shareQuery("versao=mar-azul&dias=5&destino=bombinhas&fixo=a.b&adultos=3", "wa")).toBe("destino=bombinhas&adultos=3&dias=5&fixo=a.b&versao=mar-azul&ver=1&via=wa");
  });
  it("gives the same query whatever the order (same short-link code)", () => {
    expect(shareQuery("dias=5&destino=urubici&ver=1&via=pdf")).toBe(shareQuery("destino=urubici&dias=5"));
  });
  it("drops this device's and campaign keys", () => {
    expect(shareQuery("destino=bombinhas&salva=abc&passe=abcdef123456.lxk1a2b3.trip12345678&utm_source=x&lang=es")).toBe("destino=bombinhas&ver=1");
  });
});
