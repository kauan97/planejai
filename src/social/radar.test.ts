import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { testD1 } from "@/admin/test-d1";
import { DraftSchema, DraftsFileSchema, draftsSql } from "./drafts";
import { GraphClient, type FetchLike, type OtherMedia, type PostComment } from "./graph";
import {
  collect,
  hashtagPicks,
  ingestSql,
  median,
  pendingComments,
  profileOutliers,
  RADAR_CONFIG,
  RadarConfigSchema,
  sql,
  taggedPicks,
  type InboxRow,
  type RadarRow,
} from "./radar";

const NOW = new Date("2026-12-19T12:00:00.000Z");
const ME = { id: "17841438914195150", username: "roteiro_sc" };
const hoursAgo = (h: number) => new Date(NOW.getTime() - h * 3_600_000).toISOString();
const POST = { id: "900", caption: "Vento sul em Floripa", permalink: "https://www.instagram.com/p/AAA/", timestamp: hoursAgo(48) };

const media = (id: string, likes: number | undefined, comments: number, ageH: number, extra: Partial<OtherMedia> = {}): OtherMedia => ({
  id,
  ...(likes === undefined ? {} : { like_count: likes }),
  comments_count: comments,
  permalink: `https://www.instagram.com/p/${id}/`,
  timestamp: hoursAgo(ageH),
  media_type: "VIDEO",
  ...extra,
});

describe("pendingComments", () => {
  it("keeps recent comments of others without a reply of ours, text only", () => {
    const comments: PostComment[] = [
      { id: "1", text: "Dá pra ir com criança?", timestamp: hoursAgo(5), from: { id: "a", username: "maria" } },
      { id: "2", text: "Valeu!", timestamp: hoursAgo(5), from: { id: "b", username: "joao" }, replies: { data: [{ from: { id: ME.id, username: "roteiro_sc" } }] } },
      { id: "3", text: "Nosso próprio comentário", timestamp: hoursAgo(5), from: { id: ME.id, username: "roteiro_sc" } },
      { id: "4", text: "Antigo demais", timestamp: hoursAgo(15 * 24), from: { id: "c" } },
      { id: "5", text: "   ", timestamp: hoursAgo(1), from: { id: "d" } },
      { id: "6", text: "Resposta de outro não conta", timestamp: hoursAgo(2), from: { id: "e" }, replies: { data: [{ from: { id: "f", username: "outra" } }] } },
      { id: "7", text: "Nome igual em maiúscula", timestamp: hoursAgo(2), from: { username: "Roteiro_SC" } },
    ];
    const rows = pendingComments(POST, comments, ME, NOW);
    expect(rows.map((r) => r.commentId)).toEqual(["1", "6"]);
    expect(rows[0]).toEqual({ commentId: "1", mediaId: "900", mediaPermalink: POST.permalink, mediaCaption: POST.caption, text: "Dá pra ir com criança?", commentedAt: hoursAgo(5) });
    expect(JSON.stringify(rows)).not.toMatch(/maria|joao/);
  });
});

describe("outliers", () => {
  it("median", () => {
    expect(median([])).toBe(0);
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });

  it("flags recent posts at 2× the profile median or more", () => {
    const list = [media("a", 900, 100, 10), media("b", 90, 10, 200), media("c", 100, 0, 300), media("d", 95, 5, 400), media("e", 110, 10, 500), media("f", 80, 20, 600), media("g", 400, 0, 100)];
    // median of 1000,100,100,100,120,100,400 = 100 → a is 10×; g is 4× but older than 72 h.
    expect(profileOutliers("guia", list, NOW)).toEqual([
      { mediaId: "a", source: "perfil", owner: "guia", score: 10, permalink: "https://www.instagram.com/p/a/", mediaType: "VIDEO", likes: 900, comments: 100, postedAt: hoursAgo(10) },
    ]);
  });

  it("compares by comments when some posts hide likes", () => {
    const list = [media("a", undefined, 50, 5), media("b", 5000, 5, 200), media("c", 10, 5, 300), media("d", 10, 5, 400), media("e", 10, 5, 500), media("f", 10, 5, 600)];
    expect(profileOutliers("x", list, NOW).map((r) => [r.mediaId, r.score])).toEqual([["a", 10]]);
  });

  it("ignores small numbers: a post needs 30 interactions", () => {
    const list = [media("a", 20, 5, 5), ...["b", "c", "d", "e", "f"].map((id) => media(id, 3, 0, 200))];
    expect(profileOutliers("x", list, NOW)).toEqual([]);
  });

  it("compares reels with reels when there are enough of each", () => {
    const reel = (id: string, likes: number, ageH: number) => media(id, likes, 0, ageH, { media_product_type: "REELS" });
    const feed = (id: string, likes: number, ageH: number) => media(id, likes, 0, ageH, { media_product_type: "FEED" });
    const list = [reel("r1", 1500, 5), ...["r2", "r3", "r4", "r5", "r6"].map((id) => reel(id, 1000, 300)), feed("f1", 300, 5), ...["f2", "f3", "f4", "f5", "f6"].map((id) => feed(id, 100, 300))];
    // r1 is 1.5× the reels (not an outlier, though 3× the overall median); f1 is 3× the feed posts.
    expect(profileOutliers("x", list, NOW).map((r) => r.mediaId)).toEqual(["f1"]);
  });

  it("needs enough posts and a non-zero median", () => {
    expect(profileOutliers("x", [media("a", 100, 1, 1)], NOW)).toEqual([]);
    expect(profileOutliers("x", Array.from({ length: 6 }, (_, i) => media(String(i), 0, 0, 1)), NOW)).toEqual([]);
  });

  it("hashtag: fresh, best first, ours out, at most 3", () => {
    const list = [media("1", 10, 0, 5), media("2", 50, 0, 5), media("3", 999, 0, 100), media("4", 30, 0, 5), media("5", 40, 0, 5), media("ours", 900, 0, 5), media("6", 1, 0, 5, { permalink: undefined })];
    expect(hashtagPicks("floripa", list, NOW, new Set(["ours"])).map((r) => r.mediaId)).toEqual(["2", "5", "4"]);
    expect(hashtagPicks("floripa", list, NOW, new Set())[0]).toMatchObject({ source: "hashtag", tag: "floripa" });
  });

  it("tags: last 14 days, no owner", () => {
    const rows = taggedPicks([media("t1", 3, 1, 24, { media_product_type: "REELS" }), media("t2", 3, 1, 20 * 24)], NOW);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ mediaId: "t1", source: "marcacao", mediaType: "REELS" });
    expect(rows[0]!.owner).toBeUndefined();
  });
});

describe("radar config", () => {
  it("data/social/radar.json is valid and within the hashtag quota", () => {
    const cfg = RadarConfigSchema.parse(JSON.parse(readFileSync(RADAR_CONFIG, "utf8")));
    expect(cfg.hashtags.length).toBeLessThanOrEqual(10);
    expect(new Set(cfg.profiles).size).toBe(cfg.profiles.length);
  });
});

describe("collect", () => {
  it("reads our comments, the profiles, the hashtags and the tags; a failing source becomes a public-safe problem", async () => {
    const fetchImpl: FetchLike = async (url) => {
      const u = new URL(url);
      const path = u.pathname.replace(/^\/v[\d.]+\//, "");
      const fields = u.searchParams.get("fields") ?? "";
      const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
      if (path === ME.id && fields === "id,username") return ok(ME);
      if (path === `${ME.id}/media`) return ok({ data: [POST, { id: "old", timestamp: hoursAgo(40 * 24) }] });
      if (path === "900/comments") return ok({ data: [{ id: "c1", text: "Tem estacionamento?", timestamp: hoursAgo(3), from: { id: "z", username: "fulana" } }] });
      if (path === ME.id && fields.includes("username(guia)")) {
        return ok({ business_discovery: { username: "guia", media: { data: [media("a", 900, 100, 10), ...["b", "c", "d", "e", "f"].map((id) => media(id, 100, 0, 200))] } } });
      }
      if (path === ME.id && fields.includes("username(pessoal)")) return { ok: false, status: 400, json: async () => ({ error: { message: "Invalid user id", code: 110 } }) };
      if (path === "ig_hashtag_search") return ok({ data: [{ id: "h1" }] });
      if (path === "h1/top_media") return ok({ data: [media("h", 50, 2, 5)] });
      if (path === `${ME.id}/tags`) return { ok: false, status: 403, json: async () => ({ error: { message: "no", code: 10 } }) };
      throw new Error(`inesperado: ${path} ${fields}`);
    };
    const client = new GraphClient({ token: "t", igUserId: ME.id, fetch: fetchImpl });
    const got = await collect(client, { profiles: ["guia", "pessoal"], hashtags: ["floripa"] }, NOW);
    expect(got.inbox.map((i) => i.commentId)).toEqual(["c1"]);
    expect(got.scannedMedia).toEqual(["900"]);
    expect(got.radar.map((r) => `${r.source}:${r.mediaId}`)).toEqual(["perfil:a", "hashtag:h"]);
    expect(got.problems).toEqual(["@pessoal: erro 110 (conta pessoal, inexistente ou renomeada?)", "marcações: erro 10"]);
    expect(JSON.stringify(got.problems)).not.toMatch(/estacionamento|fulana/);
  });
});

describe("sql", () => {
  it("escapes the one escape SQLite has", () => {
    expect(sql("d'água")).toBe("'d''água'");
    expect(sql("a\0b")).toBe("'ab'");
    expect(sql(null)).toBe("NULL");
    expect(sql(undefined)).toBe("NULL");
    expect(sql(2.5)).toBe("2.5");
    expect(() => sql(Number.NaN)).toThrow();
  });

  it("a hostile comment stays a value in a real SQLite", () => {
    const db = testD1();
    const evil = "x'); DROP TABLE ig_drafts; --";
    db.sql.exec(ingestSql({ inbox: [inboxRow("1", evil)], scannedMedia: ["900"], radar: [] }, NOW));
    expect(db.sql.prepare("SELECT text FROM ig_inbox").get()).toEqual({ text: evil });
    expect(db.sql.prepare("SELECT COUNT(*) AS n FROM ig_drafts").get()).toEqual({ n: 0 });
  });
});

function inboxRow(id: string, text = "Oi?", commentedAt = hoursAgo(2)): InboxRow {
  return { commentId: id, mediaId: "900", text, commentedAt };
}
const radarRow = (id: string): RadarRow => ({ mediaId: id, source: "perfil", owner: "guia", permalink: `https://www.instagram.com/p/${id}/`, likes: 10, comments: 1, score: 3, postedAt: hoursAgo(5) });

describe("ingestSql", () => {
  it("refreshes the inbox, drops answered comments and their drafts, purges expired rows", () => {
    const db = testD1();
    db.sql.exec(ingestSql({ inbox: [inboxRow("1"), inboxRow("2")], scannedMedia: ["900"], radar: [radarRow("r1")] }, NOW));
    db.sql.exec(
      draftsSql(
        [
          { kind: "resposta", target: "2", body: "Tem sim!" },
          { kind: "comentario", target: "r1", body: "Boa dica." },
        ],
        NOW,
      ),
    );
    const later = new Date(NOW.getTime() + 3_600_000);
    // Comment 2 was answered in the app: it leaves the inbox and its draft is discarded.
    db.sql.exec(ingestSql({ inbox: [inboxRow("1")], scannedMedia: ["900"], radar: [{ ...radarRow("r1"), likes: 99 }] }, later));
    expect(db.sql.prepare("SELECT comment_id FROM ig_inbox").all()).toEqual([{ comment_id: "1" }]);
    expect(db.sql.prepare("SELECT kind, status FROM ig_drafts ORDER BY kind").all()).toEqual([
      { kind: "comentario", status: "rascunho" },
      { kind: "resposta", status: "descartado" },
    ]);
    expect(db.sql.prepare("SELECT likes FROM ig_radar").get()).toEqual({ likes: 99 });
    // 15 days later everything expired.
    db.sql.exec(ingestSql({ inbox: [], scannedMedia: [], radar: [] }, new Date(NOW.getTime() + 31 * 86_400_000)));
    for (const t of ["ig_inbox", "ig_radar", "ig_drafts"]) expect(db.sql.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get()).toEqual({ n: 0 });
  });

  it("keeps the inbox of posts it did not read", () => {
    const db = testD1();
    db.sql.exec(ingestSql({ inbox: [inboxRow("1")], scannedMedia: ["900"], radar: [] }, NOW));
    db.sql.exec(ingestSql({ inbox: [], scannedMedia: [], radar: [] }, NOW));
    expect(db.sql.prepare("SELECT COUNT(*) AS n FROM ig_inbox").get()).toEqual({ n: 1 });
    db.sql.exec(ingestSql({ inbox: [], scannedMedia: ["900"], radar: [] }, NOW));
    expect(db.sql.prepare("SELECT COUNT(*) AS n FROM ig_inbox").get()).toEqual({ n: 0 });
  });
});

describe("drafts", () => {
  const ok = (body: string) => DraftSchema.safeParse({ kind: "comentario", target: "17900000000", body }).success;

  it("voice rules", () => {
    expect(ok("Com vento sul, a Lagoinha do Leste fica bem mais calma que a Joaquina.")).toBe(true);
    expect(ok("Siga pela SC-401 até o trevo de Canasvieiras.")).toBe(true);
    expect(ok("Veja em roteirosc.com.br")).toBe(false);
    expect(ok("https://x.co")).toBe(false);
    expect(ok("Segue a gente pra mais dicas")).toBe(false);
    expect(ok("Tem mais no link na bio")).toBe(false);
    expect(ok("Fala com o @roteiro_sc")).toBe(false);
    expect(ok("Que vista! Com mar calmo dá até para ver tartaruga 😍🌊")).toBe(false);
    expect(ok("Que vista! Com mar calmo dá até para ver tartaruga 🌊")).toBe(true);
    expect(ok("Lindo 🌊")).toBe(false);
    expect(ok("Que linda!")).toBe(false);
    expect(ok("Dica boa #floripa")).toBe(false);
    expect(ok("Lá custa R$ 50 por pessoa")).toBe(false);
    expect(ok("O mirante abre às 8h")).toBe(false);
    expect(ok("São umas 2h de estrada desde a Ilha, vale parar em Rancho Queimado.")).toBe(true);
    expect(ok("MELHOR PRAIA DO SUL")).toBe(false);
    expect(ok("A SC-401 enche no fim da tarde.")).toBe(true);
    expect(ok("x ".repeat(141))).toBe(false);
    expect(DraftSchema.safeParse({ kind: "resposta", target: "17900000000", body: "Boa pergunta. ".repeat(20) }).success).toBe(true);
    expect(DraftSchema.safeParse({ kind: "resposta", target: "17900000000", body: "Boa pergunta. ".repeat(30) }).success).toBe(false);
    expect(DraftSchema.safeParse({ kind: "resposta", target: "abc", body: "Oi" }).success).toBe(false);
    expect(DraftsFileSchema.safeParse([{ kind: "resposta", target: "123456", body: "Oi!", extra: 1 }]).success).toBe(false);
  });

  it("batch rules: at most 5 comments, no repeated opening", () => {
    const c = (i: number, body = `Dica ${i}: com vento sul, o norte da ilha fica mais calmo.`) => ({ kind: "comentario", target: `1790000000${i}`, body });
    expect(DraftsFileSchema.safeParse([1, 2, 3, 4, 5].map((i) => c(i))).success).toBe(true);
    expect(DraftsFileSchema.safeParse([1, 2, 3, 4, 5, 6].map((i) => c(i))).success).toBe(false);
    expect(DraftsFileSchema.safeParse([c(1, "Boa demais essa lista, faltou a Lagoinha."), c(2, "Boa demais essa lista, faltou o Matadeiro.")]).success).toBe(false);
  });

  it("a repeated push rewrites only drafts still open", () => {
    const db = testD1();
    const d = { kind: "resposta" as const, target: "123456", body: "Primeira" };
    db.sql.exec(draftsSql([d], NOW));
    db.sql.exec(draftsSql([{ ...d, body: "Segunda" }], NOW));
    expect(db.sql.prepare("SELECT body, status FROM ig_drafts").get()).toEqual({ body: "Segunda", status: "rascunho" });
    db.sql.exec("UPDATE ig_drafts SET status = 'enviado'");
    db.sql.exec(draftsSql([{ ...d, body: "Terceira" }], NOW));
    expect(db.sql.prepare("SELECT body, status FROM ig_drafts").get()).toEqual({ body: "Segunda", status: "enviado" });
  });
});

describe("graph: radar calls", () => {
  const recorder = (body: unknown) => {
    const calls: { url: string; method?: string; body?: string }[] = [];
    const fetchImpl: FetchLike = async (url, init) => {
      calls.push({ url, method: init?.method, ...(init?.body ? { body: init.body } : {}) });
      return { ok: true, status: 200, json: async () => body };
    };
    return { calls, client: new GraphClient({ token: "t", igUserId: ME.id, fetch: fetchImpl }) };
  };

  it("reply posts to the comment's replies", async () => {
    const { calls, client } = recorder({ id: "r1" });
    expect(await client.reply("555", "Tem sim!")).toBe("r1");
    expect(calls[0]).toMatchObject({ method: "POST", body: "message=Tem+sim%21" });
    expect(calls[0]!.url).toMatch(/\/555\/replies$/);
  });

  it("business discovery refuses a malformed handle before calling", async () => {
    const { calls, client } = recorder({});
    await expect(client.businessDiscovery("a b")).rejects.toThrow(/inválido/);
    expect(calls).toHaveLength(0);
  });

  it("repliedByUs", async () => {
    const yes = recorder({ id: ME.id, username: "roteiro_sc", replies: { data: [{ from: { username: "roteiro_sc" } }] } });
    expect(await yes.client.repliedByUs("1")).toBe(true);
    const no = recorder({ id: ME.id, username: "roteiro_sc", replies: { data: [{ from: { username: "outra" } }] } });
    expect(await no.client.repliedByUs("1")).toBe(false);
  });
});
