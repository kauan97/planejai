import { describe, expect, it } from "vitest";
import {
  cancelRequest,
  createRequest,
  heartbeatSql,
  listRequests,
  loadVigia,
  markRequestSeen,
  pruneSql,
  QUEUE_SQL,
  queueHint,
  readRequestForm,
  replyToRequest,
  ringing,
  statusSql,
} from "./claude-requests";
import { testD1 } from "./test-d1";

const NOW = new Date("2026-12-23T15:00:00.000Z"); // 12h in Brasília
const min = (m: number) => new Date(NOW.getTime() + m * 60_000);
const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};

describe("claude requests", () => {
  it("reads the form: new, reply and cancel; refuses empty or too long text", () => {
    expect(readRequestForm(form({ acao: "novo", texto: "  Espaço grande no guia  ", deploy: "1" }))).toEqual({ acao: "novo", body: "Espaço grande no guia", deploy: true });
    expect(readRequestForm(form({ acao: "novo", texto: "ok" }))).toBeNull();
    expect(readRequestForm(form({ acao: "novo", texto: "x".repeat(2001) }))).toBeNull();
    expect(readRequestForm(form({ acao: "responder", id: "4", texto: "Pode publicar" }))).toEqual({ acao: "responder", id: 4, body: "Pode publicar", deploy: false });
    expect(readRequestForm(form({ acao: "cancelar", id: "0" }))).toBeNull();
    expect(readRequestForm(form({ acao: "apagar", id: "3" }))).toBeNull();
  });

  it("goes through the queue, the Claude's answer, his reply and the bell", async () => {
    const db = testD1();
    const id = await createRequest(db, "Espaçamento grande no guia de Bombinhas", true, NOW);
    expect((await listRequests(db))[0]).toMatchObject({ id, status: "fila", deploy: 1, messages: [] });
    expect(await db.prepare(QUEUE_SQL).bind().all<{ id: number; messages: string }>()).toMatchObject({ results: [{ id, messages: "[]" }] });

    db.sql.exec(statusSql({ id, status: "lido" }, min(5)));
    expect(await ringing(db)).toEqual([]);
    db.sql.exec(statusSql({ id, status: "preciso", message: "Mexe no title: posso? (guardrail de SEO)" }, min(10)));
    expect((await ringing(db)).map((r) => r.status)).toEqual(["preciso"]);
    await markRequestSeen(db, id, min(11));
    expect(await ringing(db)).toEqual([]);

    expect(await replyToRequest(db, id, "Pode, mas só o espaçamento", true, min(12))).toBe(true);
    db.sql.exec(statusSql({ id, status: "publicado", commit: "26b0876", message: "No ar: margem de 24 px entre as fotos." }, min(30)));
    const [r] = await listRequests(db);
    expect(r).toMatchObject({ status: "publicado", commit_sha: "26b0876", read_at: min(5).toISOString(), done_at: min(30).toISOString() });
    expect(r!.messages.map((m) => m.author)).toEqual(["claude", "voce", "claude"]);
    expect((await ringing(db)).map((x) => x.status)).toEqual(["publicado"]);
    await markRequestSeen(db, null, min(31));
    expect(await ringing(db)).toEqual([]);
  });

  it("cancels only what is still in the queue, and a cancelled one takes no reply", async () => {
    const db = testD1();
    const a = await createRequest(db, "Pedido A", false, NOW);
    const b = await createRequest(db, "Pedido B", false, NOW);
    db.sql.exec(statusSql({ id: b, status: "andamento" }, min(1)));
    expect(await cancelRequest(db, a, min(2))).toBe(true);
    expect(await cancelRequest(db, b, min(2))).toBe(false);
    expect(await replyToRequest(db, a, "volta", false, min(3))).toBe(false);
    db.sql.exec(statusSql({ id: a, status: "feito", message: "não deveria" }, min(4)));
    expect((await listRequests(db)).find((r) => r.id === a)).toMatchObject({ status: "cancelado", messages: [] });
  });

  it("lists what waits for him first, then what is open, then the history", async () => {
    const db = testD1();
    const done = await createRequest(db, "Velho", false, NOW);
    db.sql.exec(statusSql({ id: done, status: "feito" }, min(1)));
    const open = await createRequest(db, "Aberto", false, min(2));
    const asks = await createRequest(db, "Pergunta", false, min(3));
    db.sql.exec(statusSql({ id: asks, status: "preciso", message: "?" }, min(4)));
    expect((await listRequests(db)).map((r) => r.id)).toEqual([asks, open, done]);
  });

  it("refuses a bad status update before it reaches D1", () => {
    expect(() => statusSql({ id: 1, status: "publicado" }, NOW)).toThrow(/commit/);
    expect(() => statusSql({ id: 1, status: "feito", commit: "nao-e-hash" }, NOW)).toThrow(/hash/);
    expect(() => statusSql({ id: 0, status: "lido" }, NOW)).toThrow(/id/);
    expect(statusSql({ id: 1, status: "feito", message: "it's done" }, NOW)).toContain("'it''s done'");
  });

  it("keeps the heartbeat and prunes closed requests after 90 days", async () => {
    const db = testD1();
    db.sql.exec(heartbeatSql(NOW, false));
    expect(await loadVigia(db)).toEqual({ at: NOW.toISOString(), paused: false });
    const old = await createRequest(db, "Antigo", false, new Date("2026-08-01T12:00:00Z"));
    db.sql.exec(statusSql({ id: old, status: "feito", message: "ok" }, new Date("2026-08-01T13:00:00Z")));
    const kept = await createRequest(db, "Aberto antigo", false, new Date("2026-08-01T12:00:00Z"));
    db.sql.exec(pruneSql(NOW));
    expect((await listRequests(db)).map((r) => r.id)).toEqual([kept]);
  });

  it("tells when the request will be read", () => {
    const at = (h: number, m = 0) => new Date(Date.UTC(2026, 11, 23, h + 3, m));
    const seen = (d: Date, ago: number, paused = false) => ({ at: new Date(d.getTime() - ago * 60_000).toISOString(), paused });
    expect(queueHint(at(8, 30), null, [])).toMatchObject({ tone: "espera", title: expect.stringMatching(/a partir das 9h/) });
    expect(queueHint(at(22, 5), seen(at(22, 5), 10), [])).toMatchObject({ tone: "espera", title: expect.stringMatching(/amanhã/) });
    expect(queueHint(at(12), seen(at(12), 4), [])).toMatchObject({ tone: "online", title: "Online · lê em até 10 min", detail: "Visto há 4 min." });
    expect(queueHint(at(12), seen(at(12), 90), [])).toMatchObject({ tone: "offline", title: "Offline desde 10h30 · lê quando voltar" });
    expect(queueHint(at(12), null, [])).toMatchObject({ tone: "offline", title: "Offline · lê quando voltar" });
    expect(queueHint(at(12), seen(at(12), 5, true), [])).toMatchObject({ tone: "espera", title: expect.stringMatching(/uso semanal/) });
    expect(queueHint(at(12), seen(at(12), 40), [{ status: "andamento", updated_at: at(11, 50).toISOString() }])).toMatchObject({ tone: "online", title: expect.stringMatching(/atendendo/) });
  });
});
