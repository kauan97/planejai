import { describe, expect, it } from "vitest";
import { FACEBOOK_PAGE_ID, FacebookClient, reelUrl, type FacebookFetch } from "./facebook";
import { applyTargetOutcome, dueTargets, publishFacebook } from "./publish";
import { SocialPostSchema, targetOf, type SocialPost } from "./schema";
import type { HttpResponse } from "./youtube";

const REL = "https://github.com/kauan97/planejai/releases/download/social-media";
const ID = "1234567890";
const TEXT = { title: "3 trilhas fáceis em Floripa", description: "Roteiro grátis em roteirosc.com.br" };
const NOW = new Date("2026-12-28T12:00:00-03:00");

function reel(facebook: Record<string, unknown> = TEXT): SocialPost {
  return SocialPostSchema.parse({
    id: "video-30-teste",
    type: "reel",
    caption: "Legenda.",
    publishAt: "2026-12-28T11:45:00-03:00",
    aiLabel: true,
    video: "v.mp4",
    cover: "c.jpg",
    neutralVideo: "v-neutro.mp4",
    status: "aprovado",
    approvedAt: "2026-12-27T10:00:00-03:00",
    uploaded: { video: `${REL}/v.mp4`, cover: `${REL}/c.jpg`, neutral: `${REL}/n.mp4` },
    targets: { youtube: TEXT, facebook },
  });
}

const res = (status: number, body: unknown = {}): HttpResponse => ({ ok: status < 300, status, headers: { get: () => null }, json: async () => body });
const status = (publishing: object, over: object = {}) => res(200, { status: { video_status: "processing", publishing_phase: publishing, ...over } });

type Call = { url: string } & NonNullable<Parameters<FacebookFetch>[1]>;
/** Answers in order after the Page token; "drop" is a connection that fell. */
function client(answers: (HttpResponse | "drop")[]) {
  const calls: Call[] = [];
  const fetch: FacebookFetch = async (url, init) => {
    if (url.includes("access_token")) return res(200, { name: "Roteiro SC", access_token: "p4g3" });
    calls.push({ url, ...init });
    const next = answers.shift();
    if (!next) throw new Error(`chamada inesperada: ${url}`);
    if (next === "drop") throw new Error("socket hang up");
    return next;
  };
  return { fb: new FacebookClient({ token: "s1st3m4", fetch, sleep: async () => undefined }), calls };
}

describe("publicação no Facebook", () => {
  const download = async () => new Uint8Array(4);
  const fake = (over: Partial<Parameters<typeof publishFacebook>[0]> = {}) => {
    const log: string[] = [];
    const step = (name: string) => async () => void log.push(name);
    return {
      log,
      client: {
        recentReels: async () => [],
        state: async () => ({ kind: "published" as const }),
        start: async () => (log.push("início"), ID),
        upload: step("envio"),
        finish: step("publica"),
        waitPublished: step("espera"),
        setCover: step("capa"),
        ...over,
      },
    };
  };

  it("sai na mesma aprovação, depois do YouTube e sem depender dele", () => {
    expect(dueTargets(reel(), NOW)).toEqual(["youtube", "facebook"]);
    const failed = applyTargetOutcome(reel(), "youtube", { kind: "error", message: "x" }, NOW);
    expect(dueTargets(failed, NOW)).toEqual(["facebook"]);
  });

  it("envia, publica, espera, põe a capa e devolve o link", async () => {
    const f = fake();
    const outcome = await publishFacebook(f.client, download, reel());
    expect(outcome).toEqual({ kind: "published", mediaId: ID, permalink: reelUrl(ID) });
    expect(f.log).toEqual(["início", "envio", "publica", "espera", "capa"]);
    expect(SocialPostSchema.safeParse(applyTargetOutcome(reel(), "facebook", outcome, NOW)).success).toBe(true);
  });

  it("não publica de novo o que já está na Página", async () => {
    const f = fake({ recentReels: async () => [{ id: ID, description: `${TEXT.description} ` }] });
    expect(await publishFacebook(f.client, download, reel())).toMatchObject({ kind: "already", mediaId: ID });
    expect(f.log).toEqual([]);
  });

  it("sem conseguir listar os reels, não arrisca publicar", async () => {
    const f = fake({ recentReels: async () => Promise.reject(new Error("sem permissão")) });
    expect(await publishFacebook(f.client, download, reel())).toEqual({ kind: "error", message: "sem permissão" });
    expect(f.log).toEqual([]);
  });

  it("falha na espera guarda o id, e a nova tentativa só confere", async () => {
    const f = fake({ waitPublished: async () => Promise.reject(new Error("a tempo")) });
    const outcome = await publishFacebook(f.client, download, reel());
    expect(outcome).toMatchObject({ kind: "error", mediaId: ID });
    const again = fake({ state: async () => ({ kind: "running" as const }) });
    expect(await publishFacebook(again.client, download, reel({ ...TEXT, mediaId: ID }))).toMatchObject({ kind: "already" });
    expect(again.log).toEqual(["espera"]);
  });

  it("envio que nunca chegou a publicar recomeça", async () => {
    const f = fake({ state: async () => ({ kind: "missing" as const }) });
    expect(await publishFacebook(f.client, download, reel({ ...TEXT, mediaId: "99" }))).toMatchObject({ kind: "published", mediaId: ID });
  });

  it("capa recusada não derruba o reel", async () => {
    const f = fake({ setCover: async () => Promise.reject(new Error("capa recusada")) });
    expect(await publishFacebook(f.client, download, reel())).toMatchObject({ kind: "published", coverError: "capa recusada" });
  });

  it("id do Facebook é numérico", () => {
    expect(targetOf(reel({ ...TEXT, mediaId: ID }), "facebook")?.mediaId).toBe(ID);
    expect(() => reel({ ...TEXT, mediaId: "abcdefghijk" })).toThrow();
  });
});

describe("cliente do Facebook", () => {
  it("publica com o token da Página, o rótulo de IA e nada secreto na URL", async () => {
    const { fb, calls } = client([res(200, { video_id: ID }), res(200, { success: true }), res(200, { success: true })]);
    expect(await fb.start()).toBe(ID);
    await fb.upload(ID, new Uint8Array(10));
    await fb.finish(ID, { ...TEXT, aiLabel: true });
    expect(calls[1]!.headers).toMatchObject({ Authorization: "OAuth p4g3", offset: "0", file_size: "10" });
    expect(calls[2]!.url).toContain(`/${FACEBOOK_PAGE_ID}/video_reels`);
    expect(Object.fromEntries(new URLSearchParams(calls[2]!.body as string))).toEqual({ upload_phase: "finish", video_id: ID, video_state: "PUBLISHED", ...TEXT, is_ai_generated: "true" });
    expect(calls.map((c) => c.url).join()).not.toMatch(/p4g3|s1st3m4/);
  });

  it("conexão que cai continua do último byte", async () => {
    const { fb, calls } = client(["drop", res(200, { status: { uploading_phase: { bytes_transfered: 4 } } }), res(200, { success: true })]);
    await fb.upload(ID, new Uint8Array(10));
    expect(calls[2]!.headers).toMatchObject({ offset: "4", file_size: "10" });
    expect(calls[2]!.body).toHaveLength(6);
  });

  it("lê os estados do reel", async () => {
    const { fb } = client([
      status({ status: "completed", publish_status: "published" }),
      status({ status: "in_progress" }),
      status({ status: "not_started" }),
      status({ status: "not_started" }, { processing_phase: { status: "not_started", error: { message: "Resolution too low." } } }),
    ]);
    expect(await fb.state(ID)).toEqual({ kind: "published" });
    expect(await fb.state(ID)).toEqual({ kind: "running" });
    expect(await fb.state(ID)).toEqual({ kind: "missing" });
    expect(await fb.state(ID)).toEqual({ kind: "error", message: "Resolution too low." });
  });

  it("espera publicar e desiste no prazo", async () => {
    await client([status({ status: "not_started" }), status({ publish_status: "published" })]).fb.waitPublished(ID);
    await expect(client([status({ status: "in_progress" })]).fb.waitPublished(ID, { timeoutMs: 0 })).rejects.toThrow(/a tempo/);
  });

  it("recusa mostra o motivo, sem segredo", async () => {
    const e = await client([res(403, { error: { message: "(#200) Permissions error" } })]).fb.start().catch((x: Error) => x.message);
    expect(e).toBe("Facebook, início do envio: (#200) Permissions error");
  });

  it("token sem acesso à Página é erro claro", async () => {
    const fb = new FacebookClient({ token: "t", fetch: async () => res(200, { name: "Roteiro SC" }) });
    await expect(fb.page()).rejects.toThrow(/não tem acesso/);
  });
});
