import { describe, expect, it } from "vitest";
import type { JourneyEventRow } from "./journey";
import { actions, activeMs, channelLabel, chosenSuggestion, durationLabel, moments, outcome, quizAnswers, reading, readingSentence, stagesSeen, tripFacts } from "./journey-view";

let id = 0;
const row = (at: string, kind: string, page: string | null, detail: string | null = null, q: string | null = null): JourneyEventRow => ({ id: ++id, tab: "t", rid: null, at: `2026-12-29T${at}Z`, kind, page, detail, q, summary: null });
const Q = "destino=garopaba&adultos=2&criancas=6&dias=5&inicio=2027-01-08&orcamento=7000";
const SHOWN = "garopaba · 5 dias · versão 2 · saindo de Porto Alegre, RS";
const visit = [
  row("10:00:00", "pagina", "/", null, "via=ig-reel"),
  row("10:01:00", "pagina", "/planejar", null, "via=ig-reel&passo=0"),
  row("10:01:30", "pagina", "/planejar", null, `${Q}&passo=1`),
  row("10:03:00", "pagina", "/planejar/sugestoes", null, `${Q}&lugares=beach_quiet,nature&ritmo=calmo&noite=unknown`),
  row("10:04:00", "marco", "/planejar/sugestoes", "escolha:versao-2"),
  row("10:04:01", "roteiro", "/roteiro", SHOWN),
  row("10:04:30", "dia", "/roteiro", "1 de 5"),
  row("10:05:00", "leu", "/roteiro", "1 de 5"),
  row("10:05:30", "dia", "/roteiro", "2 de 5"),
  row("10:06:00", "troca", "/roteiro", "Dia 2 · morning: Praia do Rosa → Praia da Ferrugem"),
  row("10:06:01", "roteiro", "/roteiro", SHOWN),
  row("10:07:00", "marco", "/roteiro", "pdf"),
  row("10:07:30", "marco", "/roteiro", "reserva:hospedagem-booking"),
  row("10:07:40", "marco", "/roteiro", "reserva:hospedagem-booking"),
  row("10:08:00", "marco", "/roteiro", "reserva:passeio-parksnet"),
  row("10:08:00", "ingresso", "/roteiro", "Beto Carrero World"),
];

describe("one person's journey", () => {
  it("tells the trip and where the person came from", () => {
    expect(tripFacts(visit)).toMatchObject({ destino: "garopaba", from: "Porto Alegre, RS", who: "2 adultos, criança de 6", party: "Família", when: "08/01, 5 dias" });
    expect(tripFacts(visit).budget).toContain("7.000");
    expect(channelLabel(visit)).toBe("veio do Instagram");
    expect(channelLabel([row("10:00:00", "marco", "/x", "guia:guia-onde-ficar")])).toBe("veio de um guia");
    expect(channelLabel([row("10:00:00", "pagina", "/")])).toBeNull();
    expect(channelLabel([row("10:00:00", "pagina", "/")], "direto")).toBe("entrou direto");
  });
  it("fills the defaults the URL leaves out only after the form", () => {
    expect(tripFacts([row("10:00:00", "pagina", "/planejar", null, "passo=0")])).toMatchObject({ place: null, who: null });
    expect(tripFacts([row("10:00:00", "pagina", "/planejar", null, "passo=1")])).toMatchObject({ place: "Florianópolis", who: "2 adultos", budget: "Não informou" });
    expect(tripFacts([row("10:00:00", "pagina", "/planejar", null, "destino=auto&passo=1")]).place).toBeNull();
  });
  it("tells how much of each day was read", () => {
    const r = reading(visit)!;
    expect(r.days.map((d) => d.state)).toEqual(["leu", "comeco", "nao", "nao", "nao"]);
    expect(readingSentence(r)).toBe("Desceu até o dia 2 e não chegou ao fim da página.");
    expect(readingSentence(reading([...visit, row("10:09:00", "fim", "/roteiro")])!)).toBe("Chegou ao fim da página, passando direto por 3 dias.");
    expect(reading(visit.slice(0, 4))).toBeNull();
  });
  it("does not claim that a visit from before the new records did not reach the end", () => {
    const r = reading([row("10:00:00", "roteiro", "/roteiro", SHOWN), row("10:00:10", "dia", "/roteiro", "1"), row("10:00:20", "dia", "/roteiro", "2")])!;
    expect(r.end).toBe("sem-registro");
    expect(r.days.map((d) => d.state)).toEqual(["apareceu", "apareceu", "nao", "nao", "nao"]);
    expect(readingSentence(r)).toBe("Desceu até o dia 2.");
  });
  it("lists the swaps and the clicks once, the ticket by its name", () => {
    expect(actions(visit).map((a) => [a.label, a.from, a.text])).toEqual([
      ["Trocou no dia 2, manhã", "Praia do Rosa", "Praia da Ferrugem"],
      ["Baixou", undefined, "PDF do roteiro"],
      ["Clicou em reserva, 2 vezes", undefined, expect.stringMatching(/ospedagem/)],
      ["Clicou no ingresso", undefined, "Beto Carrero World"],
    ]);
  });
  it("marks the quiz answers and the suggestion", () => {
    const quiz = quizAnswers(visit);
    expect(quiz.map((a) => a.key).sort()).toEqual(["lugares", "noite", "ocasiao", "ritmo"]);
    expect(quiz.find((a) => a.key === "noite")!.note).toBe("Respondeu “não sei”");
    expect(quiz.find((a) => a.key === "ocasiao")!.note).toBe("Tanto faz, ou pulou");
    expect(chosenSuggestion(visit)).toBe(2);
    expect(quizAnswers(visit.slice(0, 2))).toEqual([]);
  });
  it("splits the time in 4 moments that add up to the whole visit", () => {
    const m = moments(visit);
    expect(m.map((x) => x.ms / 1000)).toEqual([60, 120, 61, 239]);
    expect(m.reduce((a, x) => a + x.ms, 0)).toBe(activeMs(visit));
    expect(m[2]!.text).toBe("Abriu a 2ª das três sugestões.");
    expect(m[3]!.text).toBe("Mudou uma parada, baixou o PDF e clicou em reserva ou ingresso.");
    expect(m.flatMap((x) => x.rows)).toHaveLength(visit.length);
  });
  it("shows the skipped steps of a shared itinerary", () => {
    const shared = [row("10:00:00", "pagina", "/r/abc123"), row("10:00:01", "roteiro", "/r/abc123", SHOWN)];
    expect([...stagesSeen(shared)].sort()).toEqual([0, 4]);
    expect(moments(shared).map((x) => x.text)).toEqual(["Entrou direto por um link.", "Não passou pelo formulário.", "Não viu as sugestões.", "Só olhou, sem mudar nem clicar."]);
    expect(outcome(shared, 4).text).toBe("Abriu o roteiro");
  });
  it("writes durations", () => {
    expect([0, 40_000, 90_000, 720_000, 3_900_000].map(durationLabel)).toEqual(["menos de 1 s", "40 s", "1 min 30 s", "12 min", "1 h 5 min"]);
  });
});
