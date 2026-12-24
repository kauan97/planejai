import { describe, expect, it } from "vitest";
import { internalLink, isTestName, needSql, queueItems, readySql, siteLink } from "./business-queue";

describe("approved businesses queue", () => {
  it("a 'Teste' name is a test, never a business", () => {
    expect(isTestName("Teste 3")).toBe(true);
    expect(isTestName(" teste não aprovar")).toBe(true);
    expect(isTestName("Testemunho Café")).toBe(false);
    expect(isTestName("Refúgio Chalés")).toBe(false);
  });

  it("one wake key per approval", () => {
    const [a] = queueItems([{ id: 7, nome: "Teste 3", tipo: "hospedagem", destino: "florianopolis", decided_at: "2026-12-24T15:54:02.259Z" }]);
    expect(a).toMatchObject({ key: "negocio:7:2026-12-24T15:54:02.259Z", test: true });
  });

  it("only our itinerary link is saved", () => {
    expect(siteLink("https://roteirosc.com.br/roteiro?destino=bombinhas&via=negocio#stay-x")).toContain("#stay-x");
    expect(siteLink("https://example.com/roteiro")).toBeNull();
    expect(siteLink("http://roteirosc.com.br/roteiro")).toBeNull();
    expect(siteLink("nope")).toBeNull();
  });

  it("the admin's link turns the test device on and keeps the card's anchor", () => {
    expect(internalLink("https://roteirosc.com.br/roteiro?destino=bombinhas&via=negocio#stay-refugio-chales")).toBe(
      "https://roteirosc.com.br/roteiro?destino=bombinhas&via=negocio&interno=1#stay-refugio-chales",
    );
    expect(internalLink("https://roteirosc.com.br/roteiro?interno=1")).toBe("https://roteirosc.com.br/roteiro?interno=1");
  });

  it("the SQL escapes names and only fills an empty link of an approved row", () => {
    const now = new Date("2026-12-24T18:00:00.000Z");
    const sql = readySql(9, "Pousada D'Ilha", "https://roteirosc.com.br/roteiro?a=1", now);
    expect(sql).toContain("Pousada D''Ilha já está no app");
    expect(sql).toContain("WHERE id = 9 AND status = 'aprovado' AND roteiro_link IS NULL");
    expect(sql).toContain("'negocio:pronto:9'");
    expect(needSql(9, "X", "rua sem ponto", now)).toContain("'negocio:preciso:9'");
  });
});
