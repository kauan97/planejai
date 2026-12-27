import { describe, expect, it } from "vitest";
import { testD1 } from "./test-d1";
import { JOURNEY_INSERT } from "@/app/api/jornada/journey";
import { answerChanges, answers, firstAndLast, firstAnswers, journeyLines, listJourneyPeople, loadJourney, markLabel, sessions, type JourneyEventRow } from "./journey";

const row = (id: number, at: string, kind: string, extra: Partial<JourneyEventRow> = {}): JourneyEventRow => ({ id, tab: "t", rid: null, at, kind, page: null, detail: null, q: null, summary: null, ...extra });

describe("journey history (admin)", () => {
  it("reads the answers and what each step changed", () => {
    expect(answers("dias=5&criancas=3,7&pet=1&mes=1&orcamento=4000&passo=2")).toEqual([
      { key: "criancas", label: "Crianças (idades)", value: "3, 7 anos" },
      { key: "pet", label: "Pet", value: "sim" },
      { key: "dias", label: "Dias", value: "5" },
      { key: "mes", label: "Mês", value: expect.any(String) },
      { key: "orcamento", label: "Orçamento", value: "R$ 4.000" },
    ]);
    expect(answerChanges("dias=5&passo=1", "dias=5&passo=2&ritmo=calmo")).toEqual(["Ritmo: calmo"]);
    expect(answerChanges("dias=5&cozinha=frutos", "dias=5&fixo=a.b")).toEqual(["Cozinha que quer: removido", "Paradas travadas ou trocadas"]);
  });
  it("splits sessions after 30 minutes and finds the first and the last itinerary", () => {
    const rows = [
      row(1, "2026-12-24T10:00:00Z", "pagina", { page: "/planejar", q: "dias=4&passo=1" }),
      row(2, "2026-12-24T10:01:00Z", "pagina", { page: "/roteiro", q: "dias=4" }),
      row(3, "2026-12-24T10:01:01Z", "roteiro", { detail: "floripa · 4 dias", summary: "Dia 1: manha A" }),
      row(4, "2026-12-24T10:02:00Z", "troca", { detail: "Dia 1 · manha: A → B" }),
      row(5, "2026-12-24T10:02:01Z", "roteiro", { detail: "floripa · 4 dias", summary: "Dia 1: manha B" }),
      row(6, "2026-12-24T11:00:00Z", "marco", { detail: "reserva:hospedagem-booking" }),
    ];
    expect(sessions(rows).map((s) => s.length)).toEqual([5, 1]);
    const fl = firstAndLast(rows);
    expect(fl.first?.row.summary).toBe("Dia 1: manha A");
    expect(fl.last?.row.summary).toBe("Dia 1: manha B");
    expect(fl.first?.q).toBe("dias=4");
    expect(firstAnswers(rows)).toBe("dias=4");
    const lines = journeyLines(rows);
    expect(lines[0]!.text).toBe("Quiz · pergunta 1");
    expect(lines[3]!.text).toBe("Trocou Dia 1 · manha: A → B");
    expect(markLabel("escolha:versao-2")).toBe("Escolheu a 2ª sugestão");
    expect(markLabel("escolha:versao-1-barata")).toBe("Escolheu a 1ª sugestão (a mais barata)");
    expect(markLabel("pdf")).toBe("Baixou o PDF");
    // Inside Instagram the button cannot save the PDF: an attempt, not a download (26/12/2026).
    expect(markLabel("pdf-app")).toBe("Tentou o PDF dentro do app");
  });
  it("lists the people, the latest first, and loads one in order", async () => {
    const db = testD1();
    const at = (m: number) => new Date(Date.UTC(2026, 11, 24, 10, m)).toISOString();
    await db.prepare(JOURNEY_INSERT).bind("aaaaaaaaaaaa", "t1", "e1", null, at(1), "pagina", "/", null, null, null).run();
    await db.prepare(JOURNEY_INSERT).bind("bbbbbbbbbbbb", "t2", "e2", null, at(2), "roteiro", "/roteiro", "x", null, "Dia 1: A").run();
    await db.prepare(JOURNEY_INSERT).bind("bbbbbbbbbbbb", "t2", "e3", null, at(3), "marco", "/roteiro", "pdf", null, null).run();
    expect((await listJourneyPeople(db)).map((p) => [p.visitor, p.roteiros, p.pdf])).toEqual([["bbbbbbbbbbbb", 1, 1], ["aaaaaaaaaaaa", 0, 0]]);
    expect((await listJourneyPeople(db, { reached: true })).map((p) => p.visitor)).toEqual(["bbbbbbbbbbbb"]);
    expect((await loadJourney(db, "bbbbbbbbbbbb")).map((r) => r.kind)).toEqual(["roteiro", "marco"]);
  });
});
