import { describe, expect, it } from "vitest";
// @ts-ignore plain .mjs script, run by node without a build
import { finalsDue, isOpen, mayWake, missingSlots, nextDay, nextWait, parseTasks, parseInbox, parseRequests, radarSlot, requestLines, themesToSuggest, weeklyUsage } from "../../scripts/automation-watch.mjs";

const at = (h: number, m = 0) => new Date(2026, 11, 20, h, m);

describe("automation-watch", () => {
  it("reads the weekly usage, not the session one", () => {
    expect(weeklyUsage("Current session: 7% used · 15m\nCurrent week (all models): 87% used · day 6 of 7")).toBe(87);
    expect(weeklyUsage("outra coisa")).toBeNull();
  });

  it("asks for tomorrow's reel only for the 11h45 slot, and an evening post does not fill it", () => {
    expect(nextDay(new Date(2026, 11, 31, 9))).toBe("2027-01-01");
    expect(missingSlots([{ status: "aprovado", publishAt: "2026-12-25T12:30:00-03:00" }], "2026-12-25")).toEqual([]);
    const evening = [
      { status: "pendente", publishAt: "2026-12-25T17:45:00-03:00" },
      { status: "erro", publishAt: "2026-12-25T11:45:00-03:00" },
      { status: "pendente", publishAt: "2026-12-26T11:45:00-03:00" },
    ];
    expect(missingSlots(evening, "2026-12-25")).toEqual(["2026-12-25T11:45:00-03:00"]);
  });

  it("wakes for the final version once per approved script", () => {
    expect(finalsDue([{ id: "a", phase: "roteiro-ok", status: "pendente", revision: 2 }, { id: "b", phase: "roteiro", status: "pendente", revision: 1 }, { id: "c", status: "pendente" }])).toEqual([{ id: "a", key: "final:a:2" }]);
  });

  it("stops waking the Claude at 95% or when the usage is unreadable", () => {
    expect(mayWake(94)).toBe(true);
    expect(mayWake(95)).toBe(false);
    expect(mayWake(null)).toBe(false);
  });

  it("wakes right after an approved post falls due, not at the next 5-minute tick", () => {
    const now = Date.parse("2026-12-23T11:42:00-03:00");
    expect(nextWait(["2026-12-23T11:45:00-03:00"], now)).toBe(3.5 * 60_000);
    expect(nextWait(["2026-12-23T12:30:00-03:00"], now)).toBe(5 * 60_000);
    expect(nextWait(["2026-12-23T11:40:00-03:00"], now)).toBe(5 * 60_000);
    expect(nextWait([], now)).toBe(5 * 60_000);
  });

  it("wakes once per version of a request from /admin/pedidos", () => {
    const out = `{"pedidos":[{"id":3,"deploy":true,"body":"Espaço   grande","updated_at":"2026-12-23T15:00:00Z","messages":[]},{"id":4,"deploy":false,"body":"Outro","updated_at":"2026-12-23T15:20:00Z","messages":[{"author":"voce","body":"Pode publicar","at":"x"}]}]}`;
    expect(parseTasks(out)).toEqual([
      { key: "pedido:3:2026-12-23T15:00:00Z", id: 3, deploy: true, text: "Espaço grande" },
      { key: "pedido:4:2026-12-23T15:20:00Z", id: 4, deploy: false, text: "Pode publicar" },
    ]);
  });

  it("works from 9h to 22h", () => {
    expect([8, 9, 21, 22].map((h) => isOpen(at(h, 59)))).toEqual([false, true, true, false]);
  });

  it("stays open past 22h until a one-off extension", () => {
    const until = at(23).getTime();
    expect([at(22, 30), at(23, 1)].map((d) => isOpen(d, until))).toEqual([true, false]);
  });

  it("gives the latest radar slot of the day", () => {
    expect(radarSlot(at(13, 59))).toBeNull();
    expect(radarSlot(at(21))).toBe("2026-12-20 14");
  });

  it("splits requests, keeping multi-line bodies together", () => {
    const text = "video-a (revisão 2) · Vídeo · 2026-12-20T04:24\n  linha 1\n\nlinha 2\nvideo-b (revisão 1) · geral · 2026-12-20T05:00\n  oi\n";
    expect(parseRequests(text).map((r: { post: string }) => r.post)).toEqual(["video-a", "video-b"]);
    expect(parseRequests(text)[0].text).toContain("linha 2");
    expect(parseRequests("Nenhum pedido aberto.\n")).toEqual([]);
  });

  it("reads the inbox ids before the summary line", () => {
    const json = JSON.stringify({ respostas: [{ comment_id: "1", text: "a } b" }], comentarios: [{ media_id: "2" }] }, null, 2);
    expect(parseInbox(`${json}\n\nPara responder: 1. Para comentar: 1.`)).toEqual(["resposta:1"]);
  });
});

describe("requestLines", () => {
  const req = (post: string) => ({ post, text: `${post} (revisão 1) · Vídeo · 2026-12-26T18:29\n  ajuste` });

  it("wakes for a request on a recently touched post, with a note instead of a hold", () => {
    const lines = requestLines([req("video-23"), req("video-24")], (post: string) => post === "video-23");
    expect(lines[0]).toBe("## PAINEL: pedidos novos");
    expect(lines).toHaveLength(3);
    expect(lines[1]).toContain("confira se outra sessão");
    expect(lines[2]).not.toContain("confira");
  });

  it("says nothing without new requests", () => {
    expect(requestLines([], () => true)).toEqual([]);
  });
});

describe("themesToSuggest", () => {
  it("keeps 12 suggestions waiting for approval, refilling at 8 or fewer", () => {
    expect(themesToSuggest({ aprovados: 4, sugeridos: 0 })).toBe(12);
    expect(themesToSuggest({ aprovados: 0, sugeridos: 8 })).toBe(4);
    expect(themesToSuggest({ aprovados: 20, sugeridos: 3 })).toBe(9);
  });

  it("asks for nothing above 8 waiting; approved themes do not count", () => {
    expect(themesToSuggest({ aprovados: 0, sugeridos: 9 })).toBe(0);
    expect(themesToSuggest({ aprovados: 12, sugeridos: 12 })).toBe(0);
  });
});
