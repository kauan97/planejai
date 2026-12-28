import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { applyTargetOutcome, dueTargets, publishYoutube, retryTarget, youtubeCoverOf } from "./publish";
import { mediaDone, networkVideoUrl, reviewHash, SocialPostSchema, targetOf, targetProblem, type SocialPost } from "./schema";
import { shortsUrl, YoutubeClient, YoutubeError, type HttpFetch, type HttpResponse } from "./youtube";
import { authUrl, newPkce, parseClientFile, readCallback, readRefreshToken, YOUTUBE_SCOPES } from "./youtube-oauth";

const REL = "https://github.com/kauan97/planejai/releases/download/social-media";
const ID = "abcdefghijk";
const TEXT = { title: "3 trilhas fáceis em Floripa", description: "Roteiro grátis em roteirosc.com.br" };
const PUBLISHED = { status: "publicado", publishedAt: "2026-12-28T11:46:00-03:00", mediaId: "1", permalink: "https://www.instagram.com/reel/x/" };
const NOW = new Date("2026-12-28T12:00:00-03:00");

function reel(over: Record<string, unknown> = {}): SocialPost {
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
    targets: { youtube: TEXT },
    ...over,
  });
}

const res = (status: number, body: unknown = {}, headers: Record<string, string> = {}): HttpResponse => ({
  ok: status >= 200 && status < 300,
  status,
  headers: { get: (n) => headers[n.toLowerCase()] ?? null },
  json: async () => body,
});

type Call = { url: string; method: string; headers: Record<string, string>; body?: string | Uint8Array };
/** Answers in order after the login; "drop" is a connection that fell. */
function client(answers: (HttpResponse | "drop")[]) {
  const calls: Call[] = [];
  const fetchFn: HttpFetch = async (url, init) => {
    if (url.includes("oauth2.googleapis.com")) return res(200, { access_token: "tok" });
    calls.push({ url, method: init?.method ?? "GET", headers: init?.headers ?? {}, body: init?.body });
    const next = answers.shift();
    if (!next) throw new Error(`chamada inesperada: ${url}`);
    if (next === "drop") throw new Error("socket hang up");
    return next;
  };
  return { yt: new YoutubeClient({ clientId: "c", clientSecret: "s3gr3do", refreshToken: "r3fr3sh" }, fetchFn, async () => undefined), calls };
}

describe("post com outras redes", () => {
  it("sem versão própria, as outras redes recebem o mesmo vídeo do Instagram", () => {
    const base = reel();
    const same = SocialPostSchema.parse({ ...base, neutralVideo: undefined, uploaded: { video: `${REL}/v.mp4`, cover: `${REL}/c.jpg` } });
    expect(networkVideoUrl(same)).toBe(`${REL}/v.mp4`);
    expect(networkVideoUrl(base)).toBe(`${REL}/n.mp4`);
    // A version of its own that was not uploaded never falls back to the one with the Instagram logo.
    const missing = { ...base, uploaded: { video: `${REL}/v.mp4` } };
    expect(networkVideoUrl(missing)).toBeUndefined();
    expect(dueTargets(same, NOW)).toEqual(["youtube"]);
    expect(dueTargets(missing, NOW)).toEqual([]);
  });

  it("barra título longo, < e >, publicado sem id e erro sem mensagem", () => {
    for (const youtube of [{ ...TEXT, title: "x".repeat(101) }, { ...TEXT, description: "a <b>" }, { ...TEXT, status: "publicado" }, { ...TEXT, status: "erro" }]) {
      expect(SocialPostSchema.safeParse({ ...reel(), targets: { youtube } }).success).toBe(false);
    }
  });

  it("o texto da rede entra na revisão, o resultado não, e post sem rede mantém o hash", () => {
    const post = reel();
    expect(reviewHash(reel({ targets: { youtube: { ...TEXT, title: "Outro" } } }))).not.toBe(reviewHash(post));
    expect(reviewHash(applyTargetOutcome(post, "youtube", { kind: "published", mediaId: ID, permalink: shortsUrl(ID) }, NOW))).toBe(reviewHash(post));
  });

  it("barra endereço que só vale no Instagram", () => {
    expect(targetProblem(reel())).toBeUndefined();
    expect(targetProblem(reel({ targets: { youtube: { ...TEXT, description: "roteirosc.com.br/ig" } } }))).toMatch(/Instagram/);
    expect(targetProblem(reel({ targets: { youtube: { ...TEXT, description: "Siga @roteiro_sc" } } }))).toMatch(/Instagram/);
  });
});

describe("fila das outras redes", () => {
  it("sai só aprovado e no horário, mesmo com o Instagram em erro", () => {
    expect(dueTargets(reel(), NOW)).toEqual(["youtube"]);
    expect(dueTargets(reel(), new Date("2026-12-28T11:00:00-03:00"))).toEqual([]);
    expect(dueTargets(reel({ status: "pendente", approvedAt: undefined }), NOW)).toEqual([]);
    expect(dueTargets(reel({ status: "erro", error: "x" }), NOW)).toEqual(["youtube"]);
    expect(dueTargets(reel({ targets: { youtube: { ...TEXT, status: "erro", error: "x" } } }), NOW)).toEqual([]);
  });

  it("a mídia espera a rede sair, e uma rede com erro a segura por 7 dias", () => {
    expect(mediaDone(reel(PUBLISHED), NOW)).toBe(false);
    expect(mediaDone(reel({ ...PUBLISHED, targets: { youtube: { ...TEXT, status: "publicado", mediaId: ID, publishedAt: PUBLISHED.publishedAt } } }), NOW)).toBe(true);
    const failed = reel({ ...PUBLISHED, targets: { youtube: { ...TEXT, status: "erro", error: "x" } } });
    expect(mediaDone(failed, NOW)).toBe(false);
    expect(mediaDone(failed, new Date("2027-01-04T12:00:00-03:00"))).toBe(true);
  });

  it("retry reabre só o erro e guarda o id do vídeo", () => {
    const failed = applyTargetOutcome(reel(), "youtube", { kind: "error", message: "caiu", mediaId: ID }, NOW);
    expect(failed.status).toBe("aprovado");
    expect(targetOf(retryTarget(failed, "youtube"), "youtube")).toEqual({ ...TEXT, mediaId: ID });
    expect(() => retryTarget(reel(), "youtube")).toThrow(/não está com erro/);
  });

  it("social-due.mjs decide igual", () => {
    const dir = mkdtempSync(join(tmpdir(), "due-"));
    const run = (post: SocialPost) => {
      const at = join(dir, "docs/marketing/posts/reels", post.id);
      mkdirSync(at, { recursive: true });
      writeFileSync(join(at, "post.json"), JSON.stringify(post));
      return execFileSync("node", [resolve("scripts/social-due.mjs")], { cwd: dir, encoding: "utf8" }).trim().split("\n").filter(Boolean);
    };
    const past = { publishAt: "2020-01-01T11:45:00-03:00" };
    const live = { ...past, ...PUBLISHED, publishedAt: new Date(Date.now() - 3600_000).toISOString() };
    try {
      expect(run(reel(past))).toEqual(["video-30-teste", "video-30-teste youtube"]);
      expect(run(reel(live))).toEqual(["video-30-teste youtube"]);
      expect(run(reel({ ...live, targets: { youtube: { ...TEXT, status: "erro", error: "x" } } }))).toEqual([]);
      expect(run(reel({ ...live, targets: { youtube: { ...TEXT, status: "publicado", mediaId: ID, publishedAt: PUBLISHED.publishedAt } } }))).toEqual(["video-30-teste limpar"]);
      expect(run(reel({ publishAt: "2100-01-01T11:45:00-03:00" }))).toEqual([]);
      const later = { youtube: { ...TEXT, publishAt: "2100-01-01T11:45:00-03:00" } };
      expect(run(reel({ ...past, targets: later }))).toEqual(["video-30-teste"]);
      expect(run(reel({ ...live, targets: later }))).toEqual([]);
      const resent = { ...TEXT, status: "erro", error: "x", publishAt: new Date(Date.now() - 3600_000).toISOString() };
      expect(run(reel({ ...live, publishedAt: "2020-01-02T11:45:00-03:00", targets: { youtube: resent } }))).toEqual([]);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });
});

describe("publicação no YouTube", () => {
  const download = async () => new Uint8Array(4);
  const fake = (over: Partial<Parameters<typeof publishYoutube>[0]> = {}) => {
    const log: string[] = [];
    return {
      log,
      client: {
        recentUploads: async () => [],
        upload: async () => (log.push("upload"), ID),
        privacy: async () => "public" as const,
        setThumbnail: async () => void log.push("capa"),
        ...over,
      },
    };
  };

  it("envia o vídeo, a capa e devolve o link", async () => {
    const f = fake();
    expect(await publishYoutube(f.client, download, reel())).toEqual({ kind: "published", mediaId: ID, permalink: shortsUrl(ID) });
    expect(f.log).toEqual(["upload", "capa"]);
  });

  it("não envia de novo o que já está no canal", async () => {
    const f = fake({ recentUploads: async () => [{ id: ID, title: TEXT.title }] });
    expect(await publishYoutube(f.client, download, reel())).toMatchObject({ kind: "already", mediaId: ID });
    expect(f.log).toEqual([]);
  });

  it("vídeo preso como privado vira erro com o id guardado", async () => {
    const f = fake({ privacy: async () => "private" as const });
    expect(await publishYoutube(f.client, download, reel())).toMatchObject({ kind: "error", mediaId: ID, message: expect.stringMatching(/private/) });
  });

  it("capa recusada não derruba o Short", async () => {
    const f = fake({ setThumbnail: async () => Promise.reject(new Error("capa recusada")) });
    expect(await publishYoutube(f.client, download, reel())).toMatchObject({ kind: "published", coverError: "capa recusada" });
  });

  it("reenvio da capa pede o Short no ar e a capa do post", () => {
    const live = { youtube: { ...TEXT, status: "publicado", publishedAt: PUBLISHED.publishedAt, mediaId: ID, permalink: shortsUrl(ID) } };
    expect(youtubeCoverOf(reel({ ...PUBLISHED, targets: live }))).toEqual({ mediaId: ID, file: "c.jpg" });
    expect(() => youtubeCoverOf(reel())).toThrow(/não está no YouTube/);
    expect(() => youtubeCoverOf(reel({ ...PUBLISHED, targets: live, cover: undefined }))).toThrow(/sem capa/);
  });
});

describe("cliente do YouTube", () => {
  const session = res(200, {}, { location: "https://upload.example/s1" });
  const meta = { ...TEXT, aiLabel: true };

  it("envia público, com o rótulo de conteúdo sintético", async () => {
    const { yt, calls } = client([session, res(200, { id: ID })]);
    expect(await yt.upload(new Uint8Array(10), meta)).toBe(ID);
    expect(JSON.parse(calls[0]!.body as string)).toMatchObject({ snippet: { title: TEXT.title }, status: { privacyStatus: "public", containsSyntheticMedia: true, selfDeclaredMadeForKids: false } });
  });

  it("conexão que cai continua do último byte, na mesma sessão", async () => {
    const { yt, calls } = client([session, "drop", res(308, {}, { range: "bytes=0-3" }), res(200, { id: ID })]);
    expect(await yt.upload(new Uint8Array(10), meta)).toBe(ID);
    expect(calls.filter((c) => c.method === "POST")).toHaveLength(1);
    expect(calls[3]!.headers["Content-Range"]).toBe("bytes 4-9/10");
    expect(calls[3]!.body).toHaveLength(6);
  });

  it("queda depois do último byte não envia outra vez", async () => {
    const { yt, calls } = client([session, "drop", res(200, { id: ID })]);
    expect(await yt.upload(new Uint8Array(10), meta)).toBe(ID);
    expect(calls).toHaveLength(3);
  });

  it("recusa da API para na hora, com o motivo e sem segredo", async () => {
    const { yt } = client([res(403, { error: { message: "Quota", errors: [{ reason: "quotaExceeded" }] } })]);
    const e = await yt.upload(new Uint8Array(1), meta).catch((x: unknown) => x as YoutubeError);
    expect(e).toBeInstanceOf(YoutubeError);
    expect((e as YoutubeError).message).toMatch(/quotaExceeded/);
    expect((e as YoutubeError).message).not.toMatch(/s3gr3do|r3fr3sh|tok/);
  });

  it("canal sem vídeo não é erro, e a capa espera o processamento", async () => {
    const channel = res(200, { items: [{ id: "UC1", snippet: { title: "Roteiro SC" }, contentDetails: { relatedPlaylists: { uploads: "UU1" } } }] });
    expect(await client([channel, res(404)]).yt.recentUploads()).toEqual([]);
    const { yt, calls } = client([res(200, { items: [{ status: { uploadStatus: "uploaded" } }] }), res(200, { items: [{ status: { uploadStatus: "processed" } }] }), res(200)]);
    await yt.setThumbnail(ID, new Uint8Array(2));
    expect(calls.at(-1)!.url).toContain("/thumbnails/set?videoId=");
  });
});

describe("autorização do canal", () => {
  it("lê o cliente de computador e não repete o conteúdo no erro", () => {
    expect(parseClientFile(JSON.stringify({ installed: { client_id: "id", client_secret: "sec" } }))).toEqual({ clientId: "id", clientSecret: "sec" });
    expect(() => parseClientFile(JSON.stringify({ web: { client_id: "id", client_secret: "sec" } }))).toThrow(/^o arquivo não é de um cliente/);
    expect(() => parseClientFile("sec{")).toThrow(/^o arquivo do cliente não é um JSON$/);
  });

  it("pede o acesso com PKCE, state e as duas permissões", () => {
    const { verifier, challenge } = newPkce();
    expect(challenge).toBe(createHash("sha256").update(verifier).digest("base64url"));
    const q = new URL(authUrl({ clientId: "id", redirectUri: "http://127.0.0.1:5000", state: "st", challenge })).searchParams;
    expect(Object.fromEntries(q)).toMatchObject({ state: "st", code_challenge: challenge, code_challenge_method: "S256", access_type: "offline", prompt: "consent", scope: YOUTUBE_SCOPES.join(" ") });
  });

  it("só aceita a volta com o state certo", () => {
    expect(readCallback("/?state=st&code=c", "st")).toEqual({ kind: "code", code: "c" });
    expect(readCallback("/?state=x&code=c", "st")).toEqual({ kind: "ignore" });
    expect(readCallback("/favicon.ico", "st")).toEqual({ kind: "ignore" });
    expect(readCallback("/?state=st&error=access_denied", "st")).toEqual({ kind: "error", message: "autorização recusada" });
  });

  it("recusa permissão desmarcada na tela do Google", () => {
    expect(readRefreshToken({ refresh_token: "r", scope: YOUTUBE_SCOPES.join(" ") })).toBe("r");
    expect(() => readRefreshToken({ refresh_token: "r", scope: YOUTUBE_SCOPES[0] })).toThrow(/permissões/);
    expect(() => readRefreshToken({ scope: YOUTUBE_SCOPES.join(" ") })).toThrow(/refresh token/);
  });
});
