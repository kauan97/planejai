import { describe, expect, it } from "vitest";
import { SocialPostSchema, mediaDone, reviewHash, type SocialPost } from "@/social/schema";
import { readFileSync } from "node:fs";
import { changedParts, diffPost, isAssetOf, lineDiff } from "@/social/revision";
import { approvalBlocker, deletionBlocker, scriptApprovalBlocker, readPostForm, readRequest, readSchedule, requestTargets, unapprovalBlocker } from "./actions";
import { fromBrtInput, toBrtInput } from "./format";
import { displayStatus, nextPublishRun, PUBLISH_RUNS_UTC } from "./status";
import { buildTimeline } from "./timeline";
import { playableUrl, previewOf, RELEASE_BASE, releaseAsset } from "./preview";
import type { Activity } from "./store";
import { ADMIN_USER, checkLogin, deviceTag, fromB64url, hashPassword, loginPageSkips, sameOrigin, signSession, verifyPassword, verifySession } from "./auth";
import { dispatchDecision, parseDecisionRun, postPaths, readQueueFromGitHub, type Fetch } from "./github";
import { LOGIN_MAX_FAILURES, LOGIN_MAX_FAILURES_ALL, loginBucket, loginLocked, recordLoginFailure, type D1Db, type D1Stmt } from "./store";

const PASSWORD = "uma-senha-bem-comprida-2026";
const KEY = "k".repeat(43);
const REL = "https://github.com/kauan97/planejai/releases/download/social-media";

function carousel(over: Record<string, unknown> = {}): SocialPost {
  return SocialPostSchema.parse({
    id: "balneabilidade",
    type: "carousel",
    caption: "Como conferir a balneabilidade.\n\n#santacatarina",
    publishAt: "2026-12-21T12:00:00-03:00",
    aiLabel: false,
    images: ["01.jpg", "02.jpg"],
    status: "pendente",
    uploaded: { images: [`${REL}/a.jpg`, `${REL}/b.jpg`] },
    ...over,
  });
}

describe("admin password", () => {
  it("verifies the right password and refuses a wrong one", async () => {
    const stored = await hashPassword(PASSWORD, 1_000);
    expect(stored).toMatch(/^pbkdf2-sha256\$1000\$[\w-]+\$[\w-]{43}$/);
    expect(await verifyPassword(PASSWORD, stored)).toBe(true);
    expect(await verifyPassword(`${PASSWORD}x`, stored)).toBe(false);
  });

  it("salts every hash", async () => {
    expect(await hashPassword(PASSWORD, 1_000)).not.toBe(await hashPassword(PASSWORD, 1_000));
  });

  it("refuses short passwords and malformed stored hashes", async () => {
    await expect(hashPassword("curta")).rejects.toThrow(/12/);
    for (const bad of ["", "plain", "md5$1000$abc$def", "pbkdf2-sha256$10$AAAA$" + "A".repeat(43), "pbkdf2-sha256$1000$$" + "A".repeat(43)]) {
      expect(await verifyPassword(PASSWORD, bad)).toBe(false);
    }
  });

  it("needs both the user and the password", async () => {
    const stored = await hashPassword(PASSWORD, 1_000);
    expect(await checkLogin(ADMIN_USER, PASSWORD, { hash: stored })).toBe(true);
    expect(await checkLogin(` ${ADMIN_USER} `, PASSWORD, { hash: stored })).toBe(true);
    expect(await checkLogin("admin", PASSWORD, { hash: stored })).toBe(false);
    expect(await checkLogin(ADMIN_USER, PASSWORD, {})).toBe(false);
  });

  it("takes the fixed password of .dev.vars when there is no hash, and the hash first", async () => {
    expect(await checkLogin(ADMIN_USER, PASSWORD, { plain: PASSWORD })).toBe(true);
    expect(await checkLogin(ADMIN_USER, "outra-senha-comprida", { plain: PASSWORD })).toBe(false);
    expect(await checkLogin(ADMIN_USER, "curta", { plain: "curta" })).toBe(false);
    const stored = await hashPassword("a-do-hash-comprida", 1_000);
    expect(await checkLogin(ADMIN_USER, PASSWORD, { hash: stored, plain: PASSWORD })).toBe(false);
  });

  it("decodes only base64url", () => {
    expect(fromB64url("a+b/")).toBeNull();
    expect(fromB64url("AQID")).toEqual(new Uint8Array([1, 2, 3]));
  });
});

describe("admin session", () => {
  const now = Date.parse("2026-12-17T12:00:00Z");

  it("keeps a ticked session 24 h and an unticked one 2 h, as a browser-session cookie", async () => {
    const kept = await signSession(KEY, now, true);
    expect(kept.maxAge).toBe(24 * 3600);
    expect(await verifySession(KEY, kept.value, now + 23 * 3600_000)).toBe(true);
    expect(await verifySession(KEY, kept.value, now + 24 * 3600_000 + 1)).toBe(false);
    const plain = await signSession(KEY, now);
    expect(plain.maxAge).toBeUndefined();
    expect(await verifySession(KEY, plain.value, now + 3600_000)).toBe(true);
    expect(await verifySession(KEY, plain.value, now + 2 * 3600_000 + 1)).toBe(false);
  });

  it("refuses another key, a changed expiry, garbage and a short key", async () => {
    const { value } = await signSession(KEY, now);
    expect(await verifySession("x".repeat(43), value, now)).toBe(false);
    const [exp, sig] = value.split(".");
    expect(await verifySession(KEY, `${Number(exp) + 1000}.${sig}`, now)).toBe(false);
    expect(await verifySession(KEY, "abc", now)).toBe(false);
    expect(await verifySession(KEY, undefined, now)).toBe(false);
    expect(await verifySession("curta", value, now)).toBe(false);
  });

  it("takes form posts only from its own origin", () => {
    const req = (origin?: string) => new Request("https://roteirosc.com.br/admin/acoes/entrar", { method: "POST", headers: origin ? { origin } : {} });
    expect(sameOrigin(req("https://roteirosc.com.br"))).toBe(true);
    expect(sameOrigin(req("https://evil.example"))).toBe(false);
    expect(sameOrigin(req())).toBe(false);
  });

  it("shows the login error even with a live session, so a wrong password never looks accepted", () => {
    expect(loginPageSkips(true, undefined)).toBe(true);
    expect(loginPageSkips(true, "1")).toBe(false);
    expect(loginPageSkips(false, undefined)).toBe(false);
  });

  it("the login route ends the session on a wrong password", () => {
    const route = readFileSync("src/app/admin/acoes/entrar/route.ts", "utf8");
    const failure = route.slice(route.indexOf("recordLoginFailure(env.DB"), route.indexOf("signSession(env.ADMIN_SESSION_KEY"));
    expect(failure).toMatch(/cookies\.set\(cookie\.name, "", \{[^}]*maxAge: 0/);
  });
});

/** Just enough D1 for admin_login_fail. */
function fakeDb(): D1Db {
  const rows = new Map<string, number>();
  const stmt = (sql: string, args: unknown[] = []): D1Stmt => ({
    bind: (...values) => stmt(sql, values),
    run: async () => {
      if (sql.startsWith("INSERT")) rows.set(String(args[0]), (rows.get(String(args[0])) ?? 0) + 1);
      if (sql.startsWith("DELETE")) for (const k of [...rows.keys()]) if (k < String(args[0])) rows.delete(k);
      return {};
    },
    first: async <T,>() => (rows.has(String(args[0])) ? ({ n: rows.get(String(args[0])) } as T) : null),
    all: async <T,>() => ({ results: [] as T[] }),
  });
  return { prepare: (sql) => stmt(sql) };
}

describe("login lock", () => {
  it("buckets by 15 minutes", () => {
    expect(loginBucket(new Date("2026-12-17T14:29:59Z"))).toBe("2026-12-17T14:15");
    expect(loginBucket(new Date("2026-12-17T14:30:00Z"))).toBe("2026-12-17T14:30");
  });

  it("locks a device after the maximum failures, until the next window, without locking the others", async () => {
    const db = fakeDb();
    const t = new Date("2026-12-17T14:16:00Z");
    for (let i = 0; i < LOGIN_MAX_FAILURES - 1; i++) await recordLoginFailure(db, t, "atacante");
    expect(await loginLocked(db, t, "atacante")).toBe(false);
    await recordLoginFailure(db, t, "atacante");
    expect(await loginLocked(db, t, "atacante")).toBe(true);
    expect(await loginLocked(db, t, "iphone")).toBe(false);
    expect(await loginLocked(db, new Date("2026-12-17T14:31:00Z"), "atacante")).toBe(false);
  });

  it("locks everyone past the global ceiling", async () => {
    const db = fakeDb();
    const t = new Date("2026-12-17T14:16:00Z");
    for (let i = 0; i < LOGIN_MAX_FAILURES_ALL; i++) await recordLoginFailure(db, t, `d${i}`);
    expect(await loginLocked(db, t, "iphone")).toBe(true);
  });

  it("tags a device by an HMAC of its IP, never the IP", async () => {
    const a = await deviceTag(KEY, "203.0.113.7");
    expect(a).toHaveLength(16);
    expect(a).not.toContain("203");
    expect(await deviceTag(KEY, "203.0.113.7")).toBe(a);
    expect(await deviceTag(KEY, "203.0.113.8")).not.toBe(a);
  });
});

describe("queue from GitHub", () => {
  const tree = [
    { name: "carrosseis", object: { entries: [{ name: "balneabilidade", object: { entries: [{ name: "01.jpg" }, { name: "post.json" }] } }, { name: "rascunho", object: { entries: [{ name: "kit.md" }] } }] } },
    { name: "reels", object: { entries: [{ name: "video-03", object: { entries: [{ name: "post.json" }] } }] } },
    { name: "2026-12-semana-0.md", object: null },
  ];

  it("finds only folders with a post.json", () => {
    expect(postPaths(tree)).toEqual(["docs/marketing/posts/carrosseis/balneabilidade/post.json", "docs/marketing/posts/reels/video-03/post.json"]);
  });

  it("reads every post in two requests and reports the broken ones", async () => {
    const calls: string[] = [];
    const fetchImpl: Fetch = async (_url, init) => {
      const { query } = JSON.parse(String(init?.body)) as { query: string };
      calls.push(query);
      expect((init?.headers as Record<string, string>).authorization).toBe("Bearer tok");
      if (calls.length === 1) return Response.json({ data: { repository: { object: { entries: tree } } } });
      return Response.json({ data: { repository: { p0: { text: JSON.stringify(carousel()) }, p1: { text: "{" } } } });
    };
    const items = await readQueueFromGitHub(fetchImpl, "tok");
    expect(calls).toHaveLength(2);
    expect(calls[1]).toContain('p0: object(expression: "main:docs/marketing/posts/carrosseis/balneabilidade/post.json")');
    expect(items[0]?.post?.revision).toBe(1);
    expect(items[1]).toMatchObject({ id: "video-03", post: null, problem: "post.json não é JSON válido" });
  });

  it("flags a post whose id is not its folder", async () => {
    let n = 0;
    const fetchImpl: Fetch = async () =>
      Response.json(
        n++ === 0
          ? { data: { repository: { object: { entries: [tree[0]] } } } }
          : { data: { repository: { p0: { text: JSON.stringify(carousel({ id: "outro" })) } } } },
      );
    expect((await readQueueFromGitHub(fetchImpl, "tok"))[0]?.problem).toMatch(/diferente da pasta/);
  });

  it("raises GitHub errors", async () => {
    const fetchImpl: Fetch = async () => Response.json({ errors: [{ message: "Bad credentials" }] }, { status: 401 });
    await expect(readQueueFromGitHub(fetchImpl, "tok")).rejects.toThrow(/401: Bad credentials/);
  });

  it("dispatches the decision with the id, the revision and the action", async () => {
    let sent: { url: string; body: unknown } | undefined;
    const ok: Fetch = async (url, init) => {
      sent = { url, body: JSON.parse(String(init?.body)) };
      return new Response(null, { status: 204 });
    };
    await dispatchDecision(ok, "tok", "balneabilidade", 2, "voltar");
    expect(sent?.url).toBe("https://api.github.com/repos/kauan97/planejai/actions/workflows/aprovar-social.yml/dispatches");
    expect(sent?.body).toEqual({ ref: "main", inputs: { id: "balneabilidade", revision: "2", acao: "voltar" } });
    await expect(dispatchDecision(async () => new Response("no", { status: 403 }), "tok", "x", 1, "aprovar")).rejects.toThrow(/403/);
    await dispatchDecision(ok, "tok", "balneabilidade", 2, "aprovar", "2026-12-21T19:30:00-03:00");
    expect(sent?.body).toEqual({ ref: "main", inputs: { id: "balneabilidade", revision: "2", acao: "aprovar", quando: "2026-12-21T19:30:00-03:00" } });
  });
});

describe("panel actions", () => {
  const form = (fields: Record<string, string>) => {
    const f = new FormData();
    for (const [k, v] of Object.entries(fields)) f.set(k, v);
    return f;
  };

  it("reads the post reference and refuses anything else", () => {
    expect(readPostForm(form({ id: "balneabilidade", revision: "2" }))).toEqual({ id: "balneabilidade", revision: 2 });
    expect(readPostForm(form({ id: "../x", revision: "1" }))).toBeNull();
    expect(readPostForm(form({ id: "a", revision: "0" }))).toBeNull();
    expect(readPostForm(form({ id: "a", revision: "1.5" }))).toBeNull();
  });

  it("lists what a request can point at", () => {
    expect(requestTargets(carousel({ firstComment: "Responde 👇" }))).toEqual(["Geral", "Slide 1", "Slide 2", "Legenda", "1º comentário", "Horário"]);
  });

  it("validates the request text and target", () => {
    const post = carousel();
    expect(readRequest(form({ alvo: "Slide 2", pedido: " trocar a cor do título " }), post)).toEqual({ target: "Slide 2", body: "trocar a cor do título" });
    expect(readRequest(form({ alvo: "Slide 9", pedido: "trocar" }), post)).toBeNull();
    expect(readRequest(form({ alvo: "Geral", pedido: "ok" }), post)).toBeNull();
  });

  it("approves only the current staged revision of a pending post", () => {
    expect(approvalBlocker(carousel(), 1)).toBeNull();
    const script = { lines: [{ id: "a", text: "Fala." }], images: [], sources: [{ label: "Fonte oficial", url: "https://x.gov.br", date: "2026-12-24" }] };
    expect(approvalBlocker(carousel({ phase: "roteiro", script }), 1)).toMatch(/roteiro/);
    expect(scriptApprovalBlocker(carousel({ phase: "roteiro", script }), 1)).toBeNull();
    expect(scriptApprovalBlocker(carousel({ phase: "roteiro", script }), 2)).toMatch(/revisão 1/);
    expect(scriptApprovalBlocker(carousel(), 1)).toMatch(/roteiro/);
    expect(approvalBlocker(carousel({ revision: 2 }), 1)).toMatch(/revisão 2/);
    expect(approvalBlocker(carousel({ uploaded: undefined }), 1)).toMatch(/não subiu/);
    expect(approvalBlocker(carousel({ status: "aprovado", approvedAt: "2026-12-17T10:00:00-03:00" }), 1)).toMatch(/aprovado/);
  });
});

describe("publishing time picked in the panel", () => {
  const now = new Date("2026-12-18T15:00:00Z"); // 12:00 in Brasília
  const form = (fields: Record<string, string>) => {
    const f = new FormData();
    for (const [k, v] of Object.entries(fields)) f.set(k, v);
    return f;
  };

  it("reads the field in Brasília time and rejects dates that do not exist", () => {
    expect(fromBrtInput("2026-12-21T19:30")).toBe("2026-12-21T19:30:00-03:00");
    expect(toBrtInput("2026-12-21T19:30:00-03:00")).toBe("2026-12-21T19:30");
    expect(toBrtInput(now)).toBe("2026-12-18T12:00");
    for (const bad of ["2026-02-30T10:00", "2026-12-21T25:00", "2026-12-21 19:30", "2026-12-21T19:30:00", ""]) expect(fromBrtInput(bad)).toBeNull();
  });

  it("keeps the post's time, takes a new one, or now; refuses the past and too far ahead", () => {
    const post = carousel(); // publishAt 21/12 12:00
    expect(readSchedule(form({ quando: "2026-12-21T12:00" }), post, now)).toEqual({});
    expect(readSchedule(form({}), post, now)).toEqual({});
    expect(readSchedule(form({ quando: "2026-12-19T18:45" }), post, now)).toEqual({ publishAt: "2026-12-19T18:45:00-03:00" });
    expect(readSchedule(form({ quando: "2026-12-19T18:45", agora: "1" }), post, now)).toEqual({ publishAt: "2026-12-18T12:00:00-03:00" });
    expect(readSchedule(form({ quando: "2026-12-18T11:55" }), post, now)).toEqual({ publishAt: "2026-12-18T11:55:00-03:00" }); // a few minutes ago: now
    expect(readSchedule(form({ quando: "2026-12-18T11:00" }), post, now)).toBeNull();
    expect(readSchedule(form({ quando: "2027-03-01T12:00" }), post, now)).toBeNull();
    expect(readSchedule(form({ quando: "amanhã" }), post, now)).toBeNull();
  });

  it("the approve workflow takes the time, checks it as the CLI does and starts the publisher when it is due", () => {
    const yml = readFileSync(".github/workflows/aprovar-social.yml", "utf8");
    expect(yml).toMatch(/quando:\n\s+description/);
    expect(yml).toContain("--at \"$QUANDO\"");
    expect(yml).toContain("gh workflow run publicar-social.yml");
    expect(yml).toMatch(/actions: write/);
    // The run-name the panel parses (parseDecisionRun) does not change with the new input.
    expect(yml).toContain('run-name: "${{ inputs.acao }} ${{ inputs.id }} r${{ inputs.revision }}"');
  });
});

describe("revision of what was reviewed", () => {
  it("changes with the caption, the schedule or the media, not with the status", () => {
    const base = reviewHash(carousel());
    expect(base).toMatch(/^[0-9a-f]{16}$/);
    expect(reviewHash(carousel({ caption: "Outra legenda" }))).not.toBe(base);
    expect(reviewHash(carousel({ publishAt: "2026-12-22T12:00:00-03:00" }))).not.toBe(base);
    expect(reviewHash(carousel({ uploaded: { images: [`${REL}/a.jpg`, `${REL}/c.jpg`] } }))).not.toBe(base);
    expect(reviewHash(carousel({ status: "aprovado", approvedAt: "2026-12-17T10:00:00-03:00" }))).toBe(base);
  });

  it("blocks approving a post edited after its last stage", () => {
    const staged = carousel();
    const hash = reviewHash(staged);
    expect(approvalBlocker(carousel({ contentHash: hash }), 1)).toBeNull();
    expect(approvalBlocker(carousel({ contentHash: hash, caption: "Mudou sem stage" }), 1)).toMatch(/stage/);
  });
});

describe("release cleanup", () => {
  const published = { status: "publicado", approvedAt: "2026-12-17T10:00:00-03:00", publishedAt: "2026-12-17T14:04:15-03:00", mediaId: "1" };

  it("waits for every story to be resolved", () => {
    expect(mediaDone(carousel(published))).toBe(true);
    expect(mediaDone(carousel())).toBe(false);
    const story = { file: "s.jpg", url: `${REL}/s.jpg` };
    expect(mediaDone(carousel({ ...published, stories: [story] }))).toBe(false);
    expect(mediaDone(carousel({ ...published, stories: [{ ...story, status: "erro", error: "x" }] }))).toBe(true);
  });

  it("only a published post loses its release copies", () => {
    expect(() => carousel({ mediaRemovedAt: "2026-12-17T15:00:00-03:00" })).toThrow(/publicado/);
  });
});

const approvedAt = "2026-12-17T10:00:00-03:00";
const act = (over: Partial<Activity>): Activity => ({
  id: 1, post_id: "balneabilidade", revision: 1, actor: "tech_lead", kind: "alteracao", target: null, body: null,
  created_at: "2026-12-17T12:00:00.000Z", resolved_at: null, resolved_revision: null, seen_at: null, ...over,
});

describe("status and publish estimate", () => {
  it("runs the estimate on the publisher's cron runs", () => {
    const yml = readFileSync(".github/workflows/publicar-social.yml", "utf8");
    const pad = (n: number) => String(n).padStart(2, "0");
    const runs = [...yml.matchAll(/- cron: "(\S+) (\S+) \* \* \*"/g)].flatMap(([, min, hours]) => {
      const minutes = min!.startsWith("*/") ? Array.from({ length: 60 }, (_, m) => m).filter((m) => m % Number(min!.slice(2)) === 0) : min!.split(",").map(Number);
      return hours!.split(",").flatMap((h) => minutes.map((m) => `${pad(Number(h))}:${pad(m)}`));
    });
    expect(yml.match(/- cron:/g)).toHaveLength(2);
    expect(runs.sort()).toEqual([...PUBLISH_RUNS_UTC]);
  });

  it("is the first run of a posting window at or after the scheduled time, or after now when it has passed", () => {
    const now = new Date("2026-12-17T11:00:00Z");
    const run = (at: string, from = now) => nextPublishRun(at, from).toISOString();
    expect(run("2026-12-22T11:45:00-03:00")).toBe("2026-12-22T14:45:00.000Z");
    expect(run("2026-12-22T18:16:00-03:00")).toBe("2026-12-22T21:30:00.000Z");
    // Outside the windows it waits for the next one, the same day or the day after.
    expect(run("2026-12-22T08:00:00-03:00")).toBe("2026-12-22T14:45:00.000Z");
    expect(run("2026-12-22T13:00:00-03:00")).toBe("2026-12-22T20:45:00.000Z");
    expect(run("2026-12-22T19:00:00-03:00")).toBe("2026-12-23T14:45:00.000Z");
    expect(run("2026-12-01T10:00:00-03:00", new Date("2026-12-17T21:50:00Z"))).toBe("2026-12-18T14:45:00.000Z");
  });

  it("says where the post is, including a decision on its way", () => {
    expect(displayStatus(carousel(), null, 0).label).toBe("Aguardando sua revisão");
    expect(displayStatus(carousel(), null, 2).label).toBe("Em ajuste pelo Claude");
    expect(displayStatus(carousel(), act({ kind: "aprovacao" }), 0).label).toBe("Aprovando…");
    const approved = carousel({ status: "aprovado", approvedAt });
    expect(displayStatus(approved, null, 0)).toMatchObject({ label: "Aguardando publicação", step: 1 });
    expect(displayStatus(approved, act({ kind: "desaprovacao" }), 0).label).toBe("Voltando para revisão…");
  });

  it("lets an approved post go back only while it has not gone out", () => {
    expect(unapprovalBlocker(carousel({ status: "aprovado", approvedAt }), 1)).toBeNull();
    expect(unapprovalBlocker(carousel(), 1)).toMatch(/fila/);
    expect(unapprovalBlocker(carousel({ status: "publicado", approvedAt, publishedAt: "2026-12-17T14:04:15-03:00", mediaId: "1" }), 1)).toMatch(/publicado/);
  });

  it("deletes any post that has not gone out, only at the revision on screen", () => {
    expect(deletionBlocker(carousel(), 1)).toBeNull();
    expect(deletionBlocker(carousel({ status: "aprovado", approvedAt }), 1)).toBeNull();
    expect(deletionBlocker(carousel(), 2)).toMatch(/revisão/);
    expect(deletionBlocker(carousel({ status: "publicado", approvedAt, publishedAt: "2026-12-17T14:04:15-03:00", mediaId: "1" }), 1)).toMatch(/publicado/);
    expect(parseDecisionRun({ display_title: "excluir video-17-floripa-chuva r3", status: "in_progress" })).toMatchObject({ acao: "excluir", id: "video-17-floripa-chuva", state: "andamento" });
    const yml = readFileSync(".github/workflows/aprovar-social.yml", "utf8");
    expect(yml).toContain("excluir) cmd=delete");
    expect(yml).toContain(':(glob)docs/marketing/posts/*/$ID/**');
  });
});

describe("history", () => {
  it("merges the panel, the Claude and the publisher, newest first, and ties requests to the revision that answered them", () => {
    const post = carousel({ status: "publicado", revision: 2, approvedAt: "2026-12-17T13:00:00-03:00", publishedAt: "2026-12-17T14:04:15-03:00", mediaId: "1", permalink: "https://www.instagram.com/p/x/" });
    const entries = buildTimeline(post, [
      act({ id: 1, actor: "claude", kind: "criado", created_at: "2026-12-17T12:00:00.000Z" }),
      act({ id: 2, target: "Slide 2", body: "mais contraste", created_at: "2026-12-17T12:30:00.000Z", resolved_at: "2026-12-17T15:00:00.000Z", resolved_revision: 2 }),
      act({ id: 3, actor: "claude", kind: "revisao", revision: 2, target: "Slide 2, Legenda", body: "Título em branco", created_at: "2026-12-17T15:00:00.000Z" }),
      act({ id: 4, kind: "aprovacao", revision: 2, created_at: "2026-12-17T15:50:00.000Z" }),
    ]);
    expect(entries.map((e) => e.title)).toEqual([
      "Publicado no Instagram",
      "Marcado como aprovado, na fila de publicação",
      "Você aprovou a revisão 2",
      "Claude enviou a revisão 2",
      "Você pediu uma alteração",
      "Claude enviou o post para revisão (revisão 1)",
    ]);
    expect(entries[3]).toMatchObject({ chips: ["Slide 2", "Legenda"], quote: "Título em branco", note: "Atende: Slide 2 (pedido de 17/12, 09:30)" });
    expect(entries[4]?.status).toEqual({ label: "Atendido na revisão 2", tone: "ok" });
    expect(entries[2]?.note).toBeUndefined();
  });

  it("a time change on an approved post reads as such, and shows as on its way until the workflow commits it", () => {
    const approved = carousel({ status: "aprovado", approvedAt: "2026-12-18T11:00:00-03:00" });
    const change = act({ id: 2, kind: "aprovacao", target: "Horário", body: "2026-12-22T09:00:00-03:00", created_at: "2026-12-18T15:00:00.000Z" });
    expect(buildTimeline(approved, [change])[0]).toMatchObject({ title: "Você mudou o horário", note: "Para sair ter., 22/12, 09:00" });
    expect(displayStatus(approved, change, 0).label).toBe("Mudando o horário…");
    expect(displayStatus(carousel({ status: "aprovado", approvedAt: "2026-12-18T11:00:00-03:00", publishAt: "2026-12-22T09:00:00-03:00" }), change, 0).label).toBe("Aguardando publicação");
    expect(parseDecisionRun({ display_title: "reagendar balneabilidade r2", status: "completed", conclusion: "success" })).toMatchObject({ acao: "reagendar", revision: 2, state: "ok" });
    const yml = readFileSync(".github/workflows/aprovar-social.yml", "utf8");
    expect(yml).toMatch(/options: \[aprovar, voltar, reagendar, roteiro, excluir\]/);
    expect(yml).toContain("reagendar) cmd=reschedule");
  });

  it("the first review of an automatic reel reads as such in the status, the history and the workflow", () => {
    const script = { lines: [{ id: "a", text: "Fala." }], images: [], sources: [{ label: "Fonte oficial", url: "https://x.gov.br", date: "2026-12-24" }] };
    const draft = carousel({ phase: "roteiro", script });
    expect(displayStatus(draft, null, 0).label).toMatch(/^Roteiro e imagens/);
    const tap = act({ id: 3, kind: "aprovacao", target: "Roteiro", revision: 1, created_at: "2026-12-24T13:00:00.000Z" });
    expect(displayStatus(draft, tap, 0).label).toBe("Aprovando o roteiro…");
    expect(buildTimeline(draft, [tap])[0]?.title).toMatch(/aprovou o roteiro/);
    const ok = carousel({ phase: "roteiro-ok", script, scriptApproved: { hash: "0123456789abcdef", revision: 1, at: "2026-12-24T10:00:00-03:00" } });
    expect(displayStatus(ok, null, 0).label).toMatch(/Gemini/);
    expect(parseDecisionRun({ display_title: "roteiro balneabilidade r1", status: "in_progress" })).toMatchObject({ acao: "roteiro", state: "andamento" });
    expect(readFileSync(".github/workflows/aprovar-social.yml", "utf8")).toContain("roteiro) cmd=roteiro-ok");
  });

  it("an approval shows the time it was scheduled for", () => {
    const [entry] = buildTimeline(carousel(), [act({ id: 1, kind: "aprovacao", body: "2026-12-19T18:45:00-03:00", created_at: "2026-12-18T15:00:00.000Z" })]);
    expect(entry).toMatchObject({ title: "Você aprovou a revisão 1", note: "Para sair sáb., 19/12, 18:45" });
  });

  it("names what changed between two versions", () => {
    const a = carousel();
    const b = carousel({ caption: "Outra", uploaded: { images: [`${REL}/a.jpg`, `${REL}/x.jpg`] }, publishAt: "2026-12-22T12:00:00-03:00" });
    expect(changedParts(a, b)).toEqual(["Slide 2", "Legenda", "Horário"]);
    expect(changedParts(a, a)).toEqual([]);
    expect(diffPost(a, b)[0]).toEqual({ part: "Slide 2", kind: "midia", before: a.uploaded?.images?.[1] ?? null, after: `${REL}/x.jpg` });
  });

  it("diffs captions line by line", () => {
    expect(lineDiff("Praia\nVento sul\n#sc", "Praia\nVento norte\n#sc")).toEqual([
      { op: "same", text: "Praia" },
      { op: "del", text: "Vento sul" },
      { op: "add", text: "Vento norte" },
      { op: "same", text: "#sc" },
    ]);
  });

  it("only removes this post's release assets, not another post with the same prefix", () => {
    expect(isAssetOf("video-01-1a2b3c4d-reel.mp4", "video-01")).toBe(true);
    expect(isAssetOf("video-01-praia-1a2b3c4d-reel.mp4", "video-01")).toBe(false);
  });
});

describe("other networks in the panel", () => {
  const youtube = { title: "3 trilhas fáceis em Floripa", description: "Roteiro grátis em roteirosc.com.br" };
  const reel = (over: Record<string, unknown> = {}) =>
    SocialPostSchema.parse({
      id: "video-30-teste",
      type: "reel",
      caption: "Legenda.",
      publishAt: "2026-12-28T11:45:00-03:00",
      aiLabel: true,
      video: "v.mp4",
      neutralVideo: "n.mp4",
      status: "publicado",
      approvedAt: "2026-12-27T10:00:00-03:00",
      publishedAt: "2026-12-28T11:46:00-03:00",
      mediaId: "1",
      uploaded: { video: `${REL}/v.mp4`, neutral: `${REL}/n.mp4` },
      targets: { youtube },
      ...over,
    });

  it("plays the neutral video and takes a change request on that network", () => {
    expect(previewOf(reel(), false).neutral).toBe(playableUrl(`${REL}/n.mp4`));
    expect(previewOf(reel({ uploaded: undefined, status: "pendente" }), true).neutral).toBe("/admin/midia/video-30-teste/n.mp4");
    expect(requestTargets(reel())).toContain("YouTube Shorts");
  });

  it("tells in the history when the network went out or failed", () => {
    const out = reel({ targets: { youtube: { ...youtube, status: "publicado", mediaId: "abcdefghijk", permalink: "https://www.youtube.com/shorts/abcdefghijk", publishedAt: "2026-12-28T11:50:00-03:00" } } });
    expect(buildTimeline(out, [])).toContainEqual(expect.objectContaining({ title: "Publicado no YouTube Shorts", link: { href: "https://www.youtube.com/shorts/abcdefghijk", label: "Ver no YouTube Shorts" } }));
    const failed = reel({ targets: { youtube: { ...youtube, status: "erro", error: "quotaExceeded" } } });
    expect(buildTimeline(failed, [])).toContainEqual(expect.objectContaining({ title: "YouTube Shorts falhou", status: { label: "quotaExceeded", tone: "erro" } }));
  });
});

describe("release videos in the panel", () => {
  it("plays our release videos through /admin/release and leaves images on GitHub", () => {
    const video = `${RELEASE_BASE}video-03-beto-carrero-ae1ddfa9-video-03-beto-carrero.mp4`;
    const cover = `${RELEASE_BASE}video-03-beto-carrero-b1807809-video-03-beto-carrero-capa.jpg`;
    expect(playableUrl(video)).toBe("/admin/release/video-03-beto-carrero-ae1ddfa9-video-03-beto-carrero.mp4");
    expect(playableUrl(cover)).toBe(cover);
    expect(playableUrl(undefined)).toBeUndefined();
    const post = SocialPostSchema.parse({ id: "x", caption: "c", publishAt: "2026-12-18T12:15:00-03:00", aiLabel: true, status: "pendente", type: "reel", video: "x.mp4", uploaded: { video, cover } });
    expect(previewOf(post, false)).toMatchObject({ video: playableUrl(video), cover });
  });
  it("never proxies another host or a path out of the release", () => {
    expect(releaseAsset("https://example.com/a.mp4")).toBeNull();
    expect(releaseAsset(`${RELEASE_BASE}../../evil.mp4`)).toBeNull();
    expect(releaseAsset(`${RELEASE_BASE}a/b.mp4`)).toBeNull();
    expect(releaseAsset(`https://github.com/outro/repo/releases/download/social-media/a.mp4`)).toBeNull();
    expect(playableUrl("https://example.com/a.mp4")).toBe("https://example.com/a.mp4");
  });
});
