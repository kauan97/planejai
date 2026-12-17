import { describe, expect, it } from "vitest";
import { GraphClient, GraphError, type FetchLike } from "./graph";
import { checkImage, checkReel, parseProbe } from "./media";
import { applyOutcome, isDue, publishPost, sameCaption, toIsoOffset } from "./publish";
import { parsePostFile } from "./queue";
import { SocialPostSchema, type SocialPost } from "./schema";

const REEL_PROBE = `Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'video-02.mp4':
  Duration: 00:01:01.44, start: 0.000000, bitrate: 9421 kb/s
  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], 9251 kb/s, 30 fps, 30 tbr, 15360 tbn (default)
  Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 96000 Hz, stereo, fltp, 162 kb/s (default)`;
const JPEG_34 = `  Duration: 00:00:00.04, start: 0.000000, bitrate: 32076 kb/s
  Stream #0:0: Video: mjpeg (Baseline), yuvj420p(pc, bt470bg/unknown/unknown), 1080x1440 [SAR 1:1 DAR 3:4], 25 fps, 25 tbr, 25 tbn`;

const REL = "https://github.com/kauan97/planejai/releases/download/social-media";

function reel(over: Partial<SocialPost> = {}): SocialPost {
  return SocialPostSchema.parse({
    id: "video-02-floripa-janeiro",
    type: "reel",
    caption: "Floripa em janeiro: 3 coisas que quase ninguém avisa.\n\n#floripa #santacatarina",
    publishAt: "2026-12-20T18:00:00-03:00",
    aiLabel: true,
    video: "video-02-floripa-janeiro.mp4",
    cover: "video-02-floripa-janeiro-capa.jpg",
    status: "aprovado",
    approvedAt: "2026-12-18T10:00:00-03:00",
    uploaded: { video: `${REL}/v.mp4`, cover: `${REL}/c.jpg` },
    ...over,
  });
}

function carousel(): SocialPost {
  return SocialPostSchema.parse({
    id: "balneabilidade",
    type: "carousel",
    caption: "Balneabilidade em SC: como conferir antes de entrar no mar.",
    publishAt: "2026-12-21T12:00:00-03:00",
    aiLabel: false,
    images: ["01-capa.jpg", "02-como-conferir.jpg"],
    status: "aprovado",
    approvedAt: "2026-12-18T10:00:00-03:00",
    uploaded: { images: [`${REL}/1.jpg`, `${REL}/2.jpg`] },
  });
}

describe("schema", () => {
  it("aceita um pendente sem URLs e barra aprovado sem mídia enviada", () => {
    const { uploaded: _u, approvedAt: _a, ...base } = reel();
    expect(SocialPostSchema.safeParse({ ...base, status: "pendente" }).success).toBe(true);
    expect(SocialPostSchema.safeParse({ ...base, status: "aprovado" }).success).toBe(false);
  });

  it("barra capa declarada e não enviada, carrossel incompleto e publicado sem mediaId", () => {
    expect(SocialPostSchema.safeParse({ ...reel(), uploaded: { video: `${REL}/v.mp4` } }).success).toBe(false);
    expect(SocialPostSchema.safeParse({ ...carousel(), uploaded: { images: [`${REL}/1.jpg`] } }).success).toBe(false);
    expect(SocialPostSchema.safeParse({ ...reel(), status: "publicado" }).success).toBe(false);
  });

  it("barra mais de 30 hashtags, caminho com '..', data sem fuso e URL http", () => {
    const tags = Array.from({ length: 31 }, (_, i) => `#t${i}`).join(" ");
    expect(SocialPostSchema.safeParse({ ...reel(), caption: tags }).success).toBe(false);
    expect(SocialPostSchema.safeParse({ ...reel(), video: "../x.mp4" }).success).toBe(false);
    expect(SocialPostSchema.safeParse({ ...reel(), publishAt: "2026-12-20T18:00:00" }).success).toBe(false);
    expect(SocialPostSchema.safeParse({ ...reel(), uploaded: { video: "http://x/v.mp4", cover: `${REL}/c.jpg` } }).success).toBe(false);
  });

  it("exige que o id seja o nome da pasta", () => {
    const raw = JSON.stringify(reel());
    expect(() => parsePostFile("docs/marketing/posts/reels/video-02-floripa-janeiro/post.json", raw)).not.toThrow();
    expect(() => parsePostFile("docs/marketing/posts/reels/outro/post.json", raw)).toThrow(/difere da pasta/);
  });
});

describe("media", () => {
  it("lê a saída do ffmpeg de um reel e de um JPEG", () => {
    expect(parseProbe(REEL_PROBE)).toEqual({
      durationS: 61.44,
      video: { codec: "h264", width: 1080, height: 1920, fps: 30 },
      audio: { codec: "aac", sampleRate: 96000, channels: 2 },
    });
    expect(parseProbe(JPEG_34).video).toMatchObject({ codec: "mjpeg", width: 1080, height: 1440 });
  });

  it("acusa o áudio a 96 kHz dos nossos renders e passa depois de convertido", () => {
    const p = parseProbe(REEL_PROBE);
    expect(checkReel(p, 72e6).errors).toEqual(["áudio a 96000 Hz (máximo 48 kHz)"]);
    expect(checkReel({ ...p, audio: { codec: "aac", sampleRate: 48000, channels: 2 } }, 72e6)).toEqual({ errors: [], warnings: [] });
  });

  it("barra reel curto, codec errado e arquivo grande demais", () => {
    const p = parseProbe(REEL_PROBE);
    const bad = checkReel({ ...p, durationS: 2, video: { ...p.video!, codec: "vp9" }, audio: undefined }, 400 * 1024 * 1024);
    expect(bad.errors).toHaveLength(3);
  });

  it("deixa 3:4 como aviso, barra PNG e imagem larga demais", () => {
    const p = parseProbe(JPEG_34);
    expect(checkImage(p, 160_000, ".jpg").errors).toEqual([]);
    expect(checkImage(p, 160_000, ".jpg").warnings[0]).toMatch(/3:4/);
    expect(checkImage(p, 160_000, ".png").errors).toContain("a API só aceita JPEG");
    expect(checkImage({ ...p, video: { ...p.video!, width: 1080, height: 500 } }, 1, ".jpg").errors[0]).toMatch(/1,91/);
    expect(checkImage({ ...p, video: { ...p.video!, width: 1080, height: 1920 } }, 1, ".jpg").errors[0]).toMatch(/4:5/);
  });
});

type Call = { method: string; path: string; params: Record<string, string>; auth?: string; url: string };

function fakeFetch(routes: (c: Call) => unknown): { fetch: FetchLike; calls: Call[] } {
  const calls: Call[] = [];
  const fetch: FetchLike = async (url, init) => {
    const u = new URL(url);
    const params = Object.fromEntries(init?.method === "POST" ? new URLSearchParams(init.body ?? "") : u.searchParams);
    const call: Call = { method: init?.method ?? "GET", path: u.pathname.replace(/^\/v[\d.]+\//, ""), params, url, auth: init?.headers?.Authorization };
    calls.push(call);
    const body = routes(call);
    const isErr = typeof body === "object" && body !== null && "error" in body;
    return { ok: !isErr, status: isErr ? 400 : 200, json: async () => body };
  };
  return { fetch, calls };
}

describe("GraphClient", () => {
  it("manda o token no cabeçalho, nunca na URL, e lê o erro da Meta", async () => {
    const { fetch, calls } = fakeFetch(() => ({ error: { message: "Invalid OAuth access token", code: 190 } }));
    const c = new GraphClient({ token: "SECRET", igUserId: "1784", fetch });
    const err = await c.account().catch((e: unknown) => e);
    expect(err).toBeInstanceOf(GraphError);
    expect((err as GraphError).code).toBe(190);
    expect(calls[0]!.auth).toBe("Bearer SECRET");
    expect(calls[0]!.url).not.toContain("SECRET");
  });

  it("espera o container sair de IN_PROGRESS e falha em ERROR", async () => {
    let n = 0;
    const { fetch } = fakeFetch(() => ({ status_code: ++n < 3 ? "IN_PROGRESS" : "FINISHED" }));
    const sleeps: number[] = [];
    const c = new GraphClient({ token: "t", igUserId: "1", fetch, sleep: async (ms) => void sleeps.push(ms) });
    await c.waitFinished("99", { intervalMs: 5 });
    expect(sleeps).toEqual([5, 5]);

    const bad = new GraphClient({ token: "t", igUserId: "1", fetch: fakeFetch(() => ({ status_code: "ERROR", status: "Error: 2207026" })).fetch });
    await expect(bad.waitFinished("99")).rejects.toThrow(/ERROR \(Error: 2207026\)/);
  });
});

function graphRoutes(opts: { recent?: unknown[]; commentFails?: boolean } = {}) {
  let next = 100;
  return (c: Call): unknown => {
    if (c.method === "GET" && c.path.endsWith("/media")) return { data: opts.recent ?? [] };
    if (c.method === "POST" && c.path.endsWith("/media")) return { id: String(next++) };
    if (c.method === "GET" && c.params.fields === "status_code,status") return { status_code: "FINISHED" };
    if (c.path.endsWith("/media_publish")) return { id: "17900000000000001" };
    if (c.params.fields === "permalink") return { permalink: "https://www.instagram.com/reel/abc/" };
    if (c.path.endsWith("/comments")) return opts.commentFails ? { error: { message: "permission", code: 10 } } : { id: "c1" };
    throw new Error(`rota inesperada ${c.method} ${c.path}`);
  };
}

describe("publishPost", () => {
  it("publica um reel com capa, rótulo de IA e o primeiro comentário", async () => {
    const { fetch, calls } = fakeFetch(graphRoutes());
    const c = new GraphClient({ token: "t", igUserId: "1784", fetch, sleep: async () => {} });
    const out = await publishPost(c, reel({ firstComment: "Qual dos 3 você não sabia?" }));
    expect(out).toEqual({ kind: "published", mediaId: "17900000000000001", permalink: "https://www.instagram.com/reel/abc/" });
    const create = calls.find((x) => x.method === "POST" && x.path === "1784/media")!;
    expect(create.params).toMatchObject({ media_type: "REELS", video_url: `${REL}/v.mp4`, cover_url: `${REL}/c.jpg`, share_to_feed: "true", is_ai_generated: "true" });
    expect(calls.find((x) => x.path.endsWith("/comments"))!.params.message).toBe("Qual dos 3 você não sabia?");
  });

  it("monta o carrossel com os filhos em ordem e sem rótulo quando aiLabel é false", async () => {
    const { fetch, calls } = fakeFetch(graphRoutes());
    const c = new GraphClient({ token: "t", igUserId: "1784", fetch, sleep: async () => {} });
    expect((await publishPost(c, carousel())).kind).toBe("published");
    const creates = calls.filter((x) => x.method === "POST" && x.path === "1784/media");
    expect(creates.map((x) => x.params.image_url ?? x.params.media_type)).toEqual([`${REL}/1.jpg`, `${REL}/2.jpg`, "CAROUSEL"]);
    expect(creates[0]!.params.is_carousel_item).toBe("true");
    expect(creates[2]!.params).toMatchObject({ children: "100,101" });
    expect(creates[2]!.params.is_ai_generated).toBeUndefined();
  });

  it("não publica de novo o que já está no ar com a mesma legenda", async () => {
    const post = reel();
    const recent = [{ id: "555", caption: post.caption.replace(/\n/g, " \n"), permalink: "https://www.instagram.com/reel/x/" }];
    const { fetch, calls } = fakeFetch(graphRoutes({ recent }));
    const c = new GraphClient({ token: "t", igUserId: "1784", fetch, sleep: async () => {} });
    expect(await publishPost(c, post)).toEqual({ kind: "already", mediaId: "555", permalink: "https://www.instagram.com/reel/x/" });
    expect(calls.some((x) => x.method === "POST")).toBe(false);
  });

  it("comentário que falha não derruba o post; erro da API vira status erro", async () => {
    const ok = new GraphClient({ token: "t", igUserId: "1", fetch: fakeFetch(graphRoutes({ commentFails: true })).fetch, sleep: async () => {} });
    const out = await publishPost(ok, reel({ firstComment: "oi" }));
    expect(out.kind).toBe("published");
    expect(out.kind === "published" && out.commentError).toMatch(/permission/);

    const broken = new GraphClient({ token: "t", igUserId: "1", fetch: fakeFetch(() => ({ error: { message: "Invalid parameter", code: 100 } })).fetch });
    const now = new Date("2026-12-20T21:05:00Z");
    const failed = applyOutcome(reel(), await publishPost(broken, reel()), now);
    expect(failed).toMatchObject({ status: "erro", error: expect.stringMatching(/Invalid parameter/) });
    expect(SocialPostSchema.safeParse(failed).success).toBe(true);
  });
});

describe("fila", () => {
  it("só vence o aprovado com publishAt no passado", () => {
    const now = new Date("2026-12-20T21:00:00Z"); // 18:00 em Brasília
    expect(isDue(reel(), now)).toBe(true);
    expect(isDue(reel(), new Date("2026-12-20T20:59:00Z"))).toBe(false);
    const { uploaded: _u, approvedAt: _a, ...pending } = reel();
    expect(isDue(SocialPostSchema.parse({ ...pending, status: "pendente" }), now)).toBe(false);
  });

  it("grava publicado com mediaId, link e hora de Brasília, limpando o erro anterior", () => {
    const now = new Date("2026-12-20T21:05:00Z");
    const done = applyOutcome({ ...reel(), error: "antigo" } as SocialPost, { kind: "published", mediaId: "1790", permalink: "https://www.instagram.com/reel/abc/" }, now);
    expect(done).toMatchObject({ status: "publicado", mediaId: "1790", publishedAt: "2026-12-20T18:05:00-03:00" });
    expect(done.error).toBeUndefined();
    expect(SocialPostSchema.safeParse(done).success).toBe(true);
    expect(toIsoOffset(new Date("2027-01-01T02:00:00Z"))).toBe("2026-12-31T23:00:00-03:00");
  });

  it("compara legendas ignorando espaços", () => {
    expect(sameCaption("a  b\n c", "a b c")).toBe(true);
    expect(sameCaption(undefined, "a")).toBe(false);
  });
});
