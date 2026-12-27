import { describe, expect, it } from "vitest";
import { BufferClient } from "./buffer";
import { publishTiktok } from "./publish";
import { SocialPostSchema, TIKTOK_TEXT_MAX_CHARS, type SocialPost } from "./schema";
import type { HttpFetch, HttpResponse } from "./youtube";

const REL = "https://github.com/kauan97/planejai/releases/download/social-media";
const TEXT = { title: "3 trilhas fáceis em Floripa", description: "Roteiro grátis em roteirosc.com.br" };
const LINK = "https://www.tiktok.com/@roteiro_sc/video/7";
const raw = (tiktok: Record<string, unknown> = TEXT) => ({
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
  targets: { tiktok },
});
const reel = (tiktok?: Record<string, unknown>): SocialPost => SocialPostSchema.parse(raw(tiktok));

const res = (status: number, body: unknown = {}): HttpResponse => ({ ok: status < 300, status, headers: { get: () => null }, json: async () => body });
const data = (d: unknown) => res(200, { data: d });
const ACCOUNT = data({ account: { organizations: [{ id: "org1" }] } });
const TIKTOK = { id: "ch1", name: "roteiro_sc", service: "tiktok", externalLink: null, isDisconnected: false, isLocked: false };
const channels = (...list: object[]) => data({ channels: list });
const post = (over: object) => data({ post: { status: "sending", externalLink: null, error: null, ...over } });

type Call = { url: string } & NonNullable<Parameters<HttpFetch>[1]>;
function client(answers: HttpResponse[]) {
  const calls: Call[] = [];
  const fetch: HttpFetch = async (url, init) => {
    calls.push({ url, ...init });
    const next = answers.shift();
    if (!next) throw new Error(`chamada inesperada: ${url}`);
    return next;
  };
  return { buffer: new BufferClient({ key: "ch4v3", fetch, sleep: async () => undefined }), calls };
}

describe("cliente do Buffer", () => {
  it("envia o vídeo, publica na hora com o rótulo de IA e espera sair", async () => {
    const { buffer, calls } = client([
      ACCOUNT,
      channels({ ...TIKTOK, id: "yt", service: "youtube" }, TIKTOK),
      res(201, { id: "asset1", status: "ready" }),
      data({ createPost: { post: { id: "p1" } } }),
      post({}),
      post({ status: "sent", externalLink: LINK }),
    ]);
    const asset = await buffer.upload(new Uint8Array(4), "reel.mp4");
    const id = await buffer.create(asset, { text: "Oi", aiLabel: true });
    expect(await buffer.waitSent(id)).toBe(LINK);

    expect(calls[2]!.headers).toMatchObject({ "Upload-Length": "4", "Upload-Metadata": `filename ${btoa("reel.mp4")},organizationId ${btoa("org1")}` });
    expect(JSON.parse(String(calls[3]!.body)).variables.input).toEqual({
      channelId: "ch1",
      text: "Oi",
      schedulingType: "automatic",
      mode: "shareNow",
      assets: [{ video: { id: "asset1" } }],
      metadata: { tiktok: { isAiGenerated: true } },
    });
    expect(calls.every((c) => !c.url.includes("ch4v3"))).toBe(true);
  });

  it.each([
    ["sem canal", channels(), /achei 0/],
    ["dois canais", channels(TIKTOK, { ...TIKTOK, id: "ch2" }), /achei 2/],
    ["desconectado", channels({ ...TIKTOK, isDisconnected: true }), /desconectado/],
    ["bloqueado", channels({ ...TIKTOK, isLocked: true }), /bloqueado/],
  ])("canal que não serve: %s", async (_name, answer, message) => {
    await expect(client([ACCOUNT, answer]).buffer.channel()).rejects.toThrow(message);
  });

  it("mostra o motivo dos erros que vêm com HTTP 200", async () => {
    await expect(client([res(200, { data: null, errors: [{ message: "Not authorized" }] })]).buffer.channel()).rejects.toThrow("Not authorized");
    const refused = client([ACCOUNT, channels(TIKTOK), data({ createPost: { message: "Limite atingido" } })]);
    await expect(refused.buffer.create("a", { text: "Oi", aiLabel: true })).rejects.toThrow("Limite atingido");
    await expect(client([post({ status: "error", error: { message: "vídeo curto" } })]).buffer.waitSent("p1")).rejects.toThrow("vídeo curto");
  });

  it("sem o link do vídeo, usa o do perfil", async () => {
    const { buffer } = client([post({ status: "sent" }), ACCOUNT, channels(TIKTOK)]);
    expect(await buffer.waitSent("p1")).toBe("https://www.tiktok.com/@roteiro_sc");
  });
});

describe("publicação no TikTok", () => {
  const download = async () => new Uint8Array(4);
  const fake = (over: Partial<Parameters<typeof publishTiktok>[0]> = {}) => {
    const log: string[] = [];
    return {
      log,
      client: {
        recentPosts: async () => [],
        state: async () => ({ kind: "sent" as const }),
        upload: async () => (log.push("envio"), "asset1"),
        create: async (_asset: string, meta: { text: string }) => (log.push(meta.text), "p1"),
        waitSent: async () => LINK,
        ...over,
      },
    };
  };

  it("publica com a descrição como legenda", async () => {
    const f = fake();
    expect(await publishTiktok(f.client, download, reel())).toEqual({ kind: "published", mediaId: "p1", permalink: LINK });
    expect(f.log).toEqual(["envio", TEXT.description]);
  });

  it("não repete o que já saiu ou está saindo", async () => {
    const seen = fake({ recentPosts: async () => [{ id: "p0", text: TEXT.description }] });
    expect(await publishTiktok(seen.client, download, reel())).toMatchObject({ kind: "already", mediaId: "p0" });
    const running = fake({ state: async () => ({ kind: "running" as const }) });
    expect(await publishTiktok(running.client, download, reel({ ...TEXT, mediaId: "p9" }))).toMatchObject({ kind: "already", mediaId: "p9" });
    expect([...seen.log, ...running.log]).toEqual([]);
  });

  it("cria de novo o que o Buffer não conseguiu enviar", async () => {
    const f = fake({ state: async () => ({ kind: "error" as const, message: "x" }) });
    expect(await publishTiktok(f.client, download, reel({ ...TEXT, mediaId: "p9" }))).toMatchObject({ kind: "published", mediaId: "p1" });
  });

  it("guarda o id quando falha depois de criar", async () => {
    const f = fake({ waitSent: async () => Promise.reject(new Error("não saiu a tempo")) });
    expect(await publishTiktok(f.client, download, reel())).toEqual({ kind: "error", message: "não saiu a tempo", mediaId: "p1" });
  });

  it("barra legenda acima do limite do TikTok", () => {
    expect(SocialPostSchema.safeParse(raw({ ...TEXT, description: "a".repeat(TIKTOK_TEXT_MAX_CHARS + 1) })).success).toBe(false);
  });
});
