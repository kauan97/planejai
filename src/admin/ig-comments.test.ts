import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { draftsSql } from "@/social/drafts";
import { ingestSql, type RadarRow } from "@/social/radar";
import { dispatchReply, type Fetch } from "./github";
import { closeDraft, commentCounts, commentLink, commentItems, draftBlocker, draftById, ignoreComment, markSending, radarWithoutDraft, readDraftForm, readIgnoreForm, replyItems, sendingStale } from "./ig-comments";
import { loadBell, openBellItem } from "./notifications";
import { testD1 } from "./test-d1";

const NOW = new Date("2026-12-19T12:00:00.000Z");
const ago = (h: number) => new Date(NOW.getTime() - h * 3_600_000).toISOString();
const radar = (id: string, h = 5): RadarRow => ({ mediaId: id, source: "hashtag", tag: "floripa", permalink: `https://www.instagram.com/p/${id}/`, likes: 10, comments: 2, postedAt: ago(h) });

function seeded() {
  const db = testD1();
  db.sql.exec(
    ingestSql(
      {
        inbox: [
          { commentId: "c1", mediaId: "900", mediaPermalink: "https://www.instagram.com/p/AAA/", mediaCaption: "Vento sul", text: "Dá pra ir com bebê?", commentedAt: ago(3) },
          { commentId: "c2", mediaId: "900", text: "Sem rascunho ainda", commentedAt: ago(1) },
        ],
        scannedMedia: ["900"],
        radar: [radar("m1", 2), radar("m2", 10), radar("m3")],
      },
      NOW,
    ),
  );
  db.sql.exec(
    draftsSql(
      [
        { kind: "resposta", target: "c1", body: "Dá sim: a trilha é curta." },
        { kind: "comentario", target: "m1", body: "Com vento sul, prefira o norte da ilha.", note: "dica de vento" },
        { kind: "comentario", target: "m2", body: "Boa! Na serra, leve casaco mesmo no verão." },
      ],
      NOW,
    ),
  );
  return db;
}

const form = (fields: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
};

describe("comments panel: D1", () => {
  it("lists replies with and without a draft, comments with a draft, and what waits for the Claude", async () => {
    const db = seeded();
    const replies = await replyItems(db);
    expect(replies.map((r) => [r.comment_id, r.status])).toEqual([
      ["c1", "rascunho"],
      ["c2", null],
    ]);
    expect((await commentItems(db)).map((c) => c.media_id)).toEqual(["m1", "m2"]);
    expect(await radarWithoutDraft(db)).toBe(1);
    expect(await commentCounts(db)).toMatchObject({ replies: 1, comments: 2, waiting: 1 });
  });

  it("enviar → enviando; descartar a reply drops the comment too; feito closes a comment", async () => {
    const db = seeded();
    const reply = (await replyItems(db))[0]!;
    await markSending(db, reply.draft_id!, "Texto editado", NOW);
    expect((await replyItems(db))[0]).toMatchObject({ status: "enviando", body: "Texto editado" });
    expect((await commentCounts(db)).replies).toBe(0);

    const d = (await draftById(db, reply.draft_id!))!;
    await closeDraft(db, d, "descartar", NOW);
    expect((await replyItems(db)).map((r) => r.comment_id)).toEqual(["c2"]);

    const c = (await commentItems(db))[0]!;
    await closeDraft(db, (await draftById(db, c.draft_id))!, "feito", NOW);
    expect((await commentItems(db)).map((x) => x.media_id)).toEqual(["m2"]);
  });

  it("a reply answered by hand in the app closes and drops the comment", async () => {
    const db = seeded();
    const reply = (await replyItems(db))[0]!;
    await closeDraft(db, (await draftById(db, reply.draft_id!))!, "feito", NOW);
    expect((await replyItems(db)).map((r) => r.comment_id)).toEqual(["c2"]);
    expect((await draftById(db, reply.draft_id!))!.status).toBe("feito");
  });

  it("tirar da fila: a comment without a draft stops waiting, even after the radar reads it again", async () => {
    const db = seeded();
    await ignoreComment(db, "c2", NOW);
    expect((await replyItems(db)).map((r) => r.comment_id)).toEqual(["c1"]);
    expect((await commentCounts(db)).waiting).toBe(0);
    db.sql.exec(ingestSql({ inbox: [{ commentId: "c2", mediaId: "900", text: "Sem rascunho ainda", commentedAt: ago(1) }], scannedMedia: [], radar: [] }, NOW));
    expect((await replyItems(db)).map((r) => r.comment_id)).toEqual(["c1"]);
    expect((await commentCounts(db)).waiting).toBe(0);
  });

  it("tirar da fila never reopens or closes a draft already sent", async () => {
    const db = seeded();
    const reply = (await replyItems(db))[0]!;
    await markSending(db, reply.draft_id!, "Texto", NOW);
    await ignoreComment(db, "c1", NOW);
    expect((await draftById(db, reply.draft_id!))!.status).toBe("enviando");
    expect((await replyItems(db)).map((r) => r.comment_id)).toContain("c1");
  });

  it("links straight to the comment on our post", () => {
    expect(commentLink("https://www.instagram.com/reel/DhLL1A8zhdh/", "17919916113481737")).toBe("https://www.instagram.com/reel/DhLL1A8zhdh/c/17919916113481737/");
    expect(commentLink("https://www.instagram.com/p/abc?igsh=x", "123")).toBe("https://www.instagram.com/p/abc/c/123/");
    expect(commentLink("https://www.instagram.com/p/abc/", "x1")).toBe("https://www.instagram.com/p/abc/");
    expect(commentLink(null, "123")).toBeNull();
  });

  it("the bell shows a to-do while drafts wait and leads to the screen", async () => {
    const db = seeded();
    const item = (await loadBell(db, NOW)).find((i) => i.key === "ig");
    expect(item).toMatchObject({ kind: "comentario", title: "Instagram: 1 resposta para enviar, 2 comentários para postar" });
    expect(await openBellItem(db, "ig", NOW)).toBe("/admin/comentarios");
    const empty = testD1();
    expect((await loadBell(empty, NOW)).some((i) => i.key === "ig")).toBe(false);
  });
});

describe("comments panel: ignore form", () => {
  it("accepts only acao=ignorar with a numeric comment id", () => {
    expect(readIgnoreForm(form({ acao: "ignorar", comentario: "18668317789030576" }))).toBe("18668317789030576");
    expect(readIgnoreForm(form({ acao: "ignorar", comentario: "1 OR 1=1" }))).toBeNull();
    expect(readIgnoreForm(form({ acao: "descartar", comentario: "18668317789030576" }))).toBeNull();
  });
});

describe("comments panel: forms and rules", () => {
  it("reads the card form", () => {
    expect(readDraftForm(form({ id: "3", acao: "enviar", texto: "  Oi!  " }))).toEqual({ id: 3, acao: "enviar", body: "Oi!" });
    expect(readDraftForm(form({ id: "3", acao: "feito" }))).toEqual({ id: 3, acao: "feito" });
    expect(readDraftForm(form({ id: "3", acao: "enviar", texto: "x" }))).toBeNull();
    expect(readDraftForm(form({ id: "3", acao: "enviar", texto: "x".repeat(401) }))).toBeNull();
    expect(readDraftForm(form({ id: "0", acao: "feito" }))).toBeNull();
    expect(readDraftForm(form({ id: "3", acao: "apagar" }))).toBeNull();
  });

  it("blocks what does not fit the draft", () => {
    const d = (kind: "resposta" | "comentario", status: string, updated_at = NOW.toISOString()) => ({ id: 1, kind, target_id: "x", status: status as never, updated_at });
    expect(draftBlocker(null, "feito", NOW)).toMatch(/não encontrado/);
    expect(draftBlocker(d("comentario", "rascunho"), "enviar", NOW)).toMatch(/à mão/);
    // answered by hand in the app, to tag the person
    expect(draftBlocker(d("resposta", "rascunho"), "feito", NOW)).toBeNull();
    expect(draftBlocker(d("resposta", "enviando"), "feito", NOW)).toMatch(/fechado/);
    expect(draftBlocker(d("resposta", "rascunho"), "enviar", NOW)).toBeNull();
    expect(draftBlocker(d("resposta", "falhou"), "enviar", NOW)).toBeNull();
    expect(draftBlocker(d("resposta", "enviando"), "enviar", NOW)).toMatch(/saindo/);
    expect(draftBlocker(d("resposta", "enviando", ago(1)), "enviar", NOW)).toBeNull();
    expect(draftBlocker(d("resposta", "enviado"), "descartar", NOW)).toMatch(/fechado/);
    expect(sendingStale(ago(0.4), NOW)).toBe(false);
    expect(sendingStale(null, NOW)).toBe(false);
  });

  it("dispatches the reply workflow with the draft id only", async () => {
    let sent: { url: string; body: unknown } | undefined;
    const ok: Fetch = async (url, init) => {
      sent = { url, body: JSON.parse(String(init?.body)) };
      return new Response(null, { status: 204 });
    };
    await dispatchReply(ok, "tok", 7);
    expect(sent?.url).toBe("https://api.github.com/repos/kauan97/planejai/actions/workflows/responder-social.yml/dispatches");
    expect(sent?.body).toEqual({ ref: "main", inputs: { rascunho: "7" } });
    await expect(dispatchReply(async () => new Response("no", { status: 403 }), "tok", 7)).rejects.toThrow(/403/);
  });

  it("the public workflows never carry the text", () => {
    const reply = readFileSync(".github/workflows/responder-social.yml", "utf8");
    expect(reply).toMatch(/rascunho:\n\s+description/);
    expect(reply).not.toMatch(/texto|body|mensagem:/i);
    expect(reply).toContain('run-name: "responder d${{ inputs.rascunho }}"');
    expect(reply).toContain('^[1-9][0-9]{0,8}$');
    const radarYml = readFileSync(".github/workflows/radar-social.yml", "utf8");
    expect(radarYml).toContain("npm run -s social -- radar");
    expect(radarYml).not.toMatch(/GITHUB_STEP_SUMMARY|cat |inbox/);
  });
});
