import { describe, expect, it } from "vitest";
import { hoursProblem, siteLink } from "./fields";

describe("site and hours of the business form", () => {
  it("an @ or an Instagram link becomes the profile; a site gets https and loses the query", () => {
    expect(siteLink("@Refugio_Chales")).toBe("https://www.instagram.com/refugio_chales/");
    expect(siteLink("instagram.com/felipe_reischales?igsh=abc")).toBe("https://www.instagram.com/felipe_reischales/");
    expect(siteLink("www.pousada.com.br/quartos?utm=x")).toBe("https://www.pousada.com.br/quartos");
    expect(siteLink("https://pousada.com.br/")).toBe("https://pousada.com.br");
    expect(siteLink("")).toBeNull();
  });
  it("a bare word, an e-mail or an Instagram without a profile is refused", () => {
    expect(siteLink("felipereischales")).toBe(false);
    expect(siteLink("felipe@gmail.com")).toBe(false);
    expect(siteLink("instagram.com")).toBe(false);
    expect(siteLink("@nome com espaço")).toBe(false);
  });
  it("hours with an e-mail or a link are refused; plain hours pass", () => {
    expect(hoursProblem("felipe@gmail.com")).toBe(true);
    expect(hoursProblem("http://x.com")).toBe(true);
    expect(hoursProblem("pousada.com.br")).toBe(true);
    expect(hoursProblem("Check-in 14h, check-out 11h; aberto o ano todo")).toBe(false);
    expect(hoursProblem(undefined)).toBe(false);
  });
});
