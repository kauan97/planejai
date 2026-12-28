import { describe, expect, it } from "vitest";
import { GraphClient, GraphError, type FetchLike } from "./graph";
import { checkImage, checkReel, checkStory, parseProbe } from "./media";
import { applyOutcome, applyStoryOutcome, dueStories, isDue, publishPost, publishStory, sameCaption, toIsoOffset } from "./publish";
import { ALL_CONTENT_PAGES, PLACE_PAGES } from "@/content/pages";
import { igLinks, igVia } from "./ig-links";
import { parsePostFile, readQueue, staleLocal } from "./queue";
import { backToScriptReview, BIO_LINK, PROFILE_HANDLE, firstCommentProblem, reviewHash, scriptHash, SocialPostSchema, type ReelScript, type SocialPost } from "./schema";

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

  it("reel automático: roteiro não pode ir para a fila, e a final precisa ser o roteiro aprovado", () => {
    const script: ReelScript = {
      lines: [{ id: "hook", text: "Antes de subir a 401, olhe o mapa." }],
      images: [{ label: "Lagoa da Conceição", credit: "Foto: Fulano / Unsplash" }],
      sources: [{ label: "NSC, fila de 2/1", url: "https://www.nsctotal.com.br/x", date: "2026-01-02" }],
    };
    const { approvedAt: _a, ...pend } = reel();
    const base = { ...pend, status: "pendente", script };
    const ok = { hash: scriptHash(script), revision: 1, at: "2026-12-24T10:00:00-03:00" };
    expect(SocialPostSchema.safeParse({ ...base, phase: "roteiro" }).success).toBe(true);
    expect(SocialPostSchema.safeParse({ ...reel(), phase: "roteiro", script }).success).toBe(false);
    expect(SocialPostSchema.safeParse({ ...base, phase: "roteiro-ok" }).success).toBe(false);
    expect(SocialPostSchema.safeParse({ ...reel(), phase: "roteiro-ok", script, scriptApproved: ok }).success).toBe(false);
    expect(SocialPostSchema.safeParse({ ...reel(), phase: "final", script, scriptApproved: ok }).success).toBe(true);
    const edited = { ...script, lines: [{ id: "hook", text: "Outra fala." }] };
    expect(SocialPostSchema.safeParse({ ...reel(), phase: "final", script: edited, scriptApproved: ok }).success).toBe(false);
    // fontes corrigidas não mudam o que ele aprovou; fala ou foto mudada volta para a revisão do roteiro
    expect(scriptHash({ ...script, sources: [{ ...script.sources[0]!, date: "2026-01-03" }] })).toBe(ok.hash);
    const approved = SocialPostSchema.parse({ ...base, phase: "roteiro-ok", scriptApproved: ok });
    expect(backToScriptReview(approved)).toBe(approved);
    const back = backToScriptReview({ ...approved, script: edited });
    expect(back.phase).toBe("roteiro");
    expect(back.scriptApproved).toBeUndefined();
  });

  it("post sem fases mantém o mesmo hash de revisão", () => {
    const r = reel();
    expect(reviewHash({ ...r, phase: undefined, script: undefined } as SocialPost)).toBe(reviewHash(r));
    expect(reviewHash({ ...r, phase: "final" } as SocialPost)).not.toBe(reviewHash(r));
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

  it("media_publish com erro mas o post no ar: segue com link e comentário", async () => {
    const post = reel({ firstComment: "Qual dos 3?" });
    let listed = 0;
    const base = graphRoutes();
    const { fetch, calls } = fakeFetch((c) => {
      if (c.path.endsWith("/media_publish")) return { error: { message: "An unexpected error has occurred. Please retry your request later.", code: 2 } };
      if (c.method === "GET" && c.path.endsWith("/media")) return { data: listed++ ? [{ id: "777", caption: post.caption }] : [] };
      return base(c);
    });
    const c = new GraphClient({ token: "t", igUserId: "1784", fetch, sleep: async () => {} });
    const out = await publishPost(c, post);
    expect(out).toEqual({ kind: "published", mediaId: "777", permalink: "https://www.instagram.com/reel/abc/" });
    expect(calls.find((x) => x.path.endsWith("/comments"))!.path).toBe("777/comments");
  });

  it("media_publish com erro e nada no perfil continua sendo erro", async () => {
    const base = graphRoutes();
    const { fetch } = fakeFetch((c) => (c.path.endsWith("/media_publish") ? { error: { message: "unexpected", code: 2 } } : base(c)));
    const c = new GraphClient({ token: "t", igUserId: "1784", fetch, sleep: async () => {} });
    expect(await publishPost(c, reel())).toMatchObject({ kind: "error", message: expect.stringMatching(/unexpected/) });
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

  it("recusa a cópia local que o GitHub já passou (19/12: reel 05 aprovado e publicado pelo painel, pendente aqui)", () => {
    const { uploaded: _u, approvedAt: _a, ...base } = reel();
    const local = SocialPostSchema.parse({ ...base, status: "pendente", revision: 1 });
    const published = applyOutcome(reel({ revision: 1 }), { kind: "published", mediaId: "1790", permalink: "https://www.instagram.com/reel/abc/" }, new Date("2026-12-19T17:40:00Z"));
    expect(staleLocal(local, published)).toMatch(/já foi publicado \(https:\/\/www\.instagram\.com\/reel\/abc\/\).*git pull/);
    expect(staleLocal(local, reel({ revision: 1 }))).toMatch(/no GitHub está aprovado/);
    expect(staleLocal(local, SocialPostSchema.parse({ ...base, status: "pendente", revision: 2 }))).toMatch(/revisão 2/);
    // Fine: new here, staged here ahead of GitHub, or both already published.
    expect(staleLocal(local, undefined)).toBeUndefined();
    expect(staleLocal(SocialPostSchema.parse({ ...base, status: "pendente", revision: 3 }), reel({ revision: 2 }))).toBeUndefined();
    expect(staleLocal(published, published)).toBeUndefined();
  });

  it("procura a legenda repetida nos últimos 50 posts antes de publicar", async () => {
    const urls: string[] = [];
    const fetch: FetchLike = async (url) => {
      urls.push(String(url));
      return new Response(JSON.stringify({ data: [] }), { status: 200 });
    };
    await new GraphClient({ token: "t", igUserId: "1", fetch }).recentMedia();
    expect(new URL(urls[0]!).searchParams.get("limit")).toBe("50");
  });

  it("compara legendas ignorando espaços", () => {
    expect(sameCaption("a  b\n c", "a b c")).toBe(true);
    expect(sameCaption(undefined, "a")).toBe(false);
  });
});

describe("stories", () => {
  const STORY = `${REL}/s.jpg`;
  function withStory(over: Record<string, unknown> = {}): SocialPost {
    return SocialPostSchema.parse({ ...carousel(), stories: [{ file: "story.jpg", url: STORY, ...over }] });
  }

  it("atraso padrão de 2 h e aprovado exige a URL do story", () => {
    expect(withStory().stories![0]!.delayMinutes).toBe(120);
    expect(SocialPostSchema.safeParse({ ...carousel(), stories: [{ file: "story.jpg" }] }).success).toBe(false);
  });

  it("só vence 2 h depois do post publicado e nunca de novo", () => {
    const live = { ...withStory(), status: "publicado", mediaId: "1", publishedAt: "2026-12-20T18:00:00-03:00" } as SocialPost;
    expect(dueStories(withStory(), new Date("2026-12-21T00:00:00Z"))).toEqual([]); // post ainda não publicado
    expect(dueStories(live, new Date("2026-12-20T22:59:00Z"))).toEqual([]);
    expect(dueStories(live, new Date("2026-12-20T23:00:00Z"))).toEqual([0]);
    const done = applyStoryOutcome(live, 0, { kind: "published", mediaId: "77" }, new Date("2026-12-20T23:01:00Z"));
    expect(done.stories![0]).toMatchObject({ status: "publicado", mediaId: "77", publishedAt: "2026-12-20T20:01:00-03:00" });
    expect(dueStories(done, new Date("2026-12-21T12:00:00Z"))).toEqual([]);
    expect(SocialPostSchema.safeParse(done).success).toBe(true);
  });

  it("publica como STORIES, imagem ou vídeo, e falha vira erro só do story", async () => {
    const { fetch, calls } = fakeFetch(graphRoutes());
    const c = new GraphClient({ token: "t", igUserId: "1784", fetch, sleep: async () => {} });
    expect(await publishStory(c, withStory().stories![0]!)).toEqual({ kind: "published", mediaId: "17900000000000001" });
    expect(calls.find((x) => x.method === "POST" && x.path === "1784/media")!.params).toEqual({ media_type: "STORIES", image_url: STORY });

    const v = SocialPostSchema.parse({ ...carousel(), stories: [{ file: "story.mp4", url: `${REL}/s.mp4` }] });
    const { fetch: f2, calls: c2 } = fakeFetch(graphRoutes());
    await publishStory(new GraphClient({ token: "t", igUserId: "1784", fetch: f2, sleep: async () => {} }), v.stories![0]!);
    expect(c2.find((x) => x.method === "POST")!.params).toEqual({ media_type: "STORIES", video_url: `${REL}/s.mp4` });

    const broken = new GraphClient({ token: "t", igUserId: "1", fetch: fakeFetch(() => ({ error: { message: "boom", code: 1 } })).fetch });
    const live = { ...withStory(), status: "publicado", mediaId: "1", publishedAt: "2026-12-20T18:00:00-03:00" } as SocialPost;
    const failed = applyStoryOutcome(live, 0, await publishStory(broken, live.stories![0]!), new Date());
    expect(failed.status).toBe("publicado");
    expect(failed.stories![0]).toMatchObject({ status: "erro", error: expect.stringMatching(/boom/) });
    expect(dueStories(failed, new Date("2027-01-01T00:00:00Z"))).toEqual([]);
  });

  it("checa o story: JPEG 9:16 passa, 3:4 só avisa, vídeo acima de 60 s é barrado", () => {
    const tall = parseProbe(JPEG_34.replace("1080x1440", "1080x1920"));
    expect(checkStory(tall, 200_000, ".jpg", false)).toEqual({ errors: [], warnings: [] });
    expect(checkStory(parseProbe(JPEG_34), 200_000, ".jpg", false).warnings[0]).toMatch(/9:16/);
    const reelProbe = { ...parseProbe(REEL_PROBE), audio: { codec: "aac", sampleRate: 48000, channels: 2 } };
    expect(checkStory(reelProbe, 50e6, ".mp4", true).errors).toEqual(["story de 61.4 s (de 3 a 60 s)"]);
  });
});

describe("1º comentário com o link da bio", () => {
  const link = { path: "/destinos/bombinhas/onde-ficar", label: "Onde ficar" };
  it("barra post novo sem o link da bio ou sem guia, e deixa em paz o que já saiu", () => {
    expect(firstCommentProblem(reel({ link } as Partial<SocialPost>))).toMatch(/falta o firstComment/);
    expect(firstCommentProblem(reel({ link, firstComment: "Conta aqui 👇" } as Partial<SocialPost>))).toMatch(/precisa ter/);
    expect(firstCommentProblem(reel({ firstComment: `Link na bio: ${BIO_LINK} · ${PROFILE_HANDLE}` }))).toMatch(/falta o link/);
    expect(firstCommentProblem(reel({ link, firstComment: `📍 Roteiro grátis: link na bio (${BIO_LINK})` } as Partial<SocialPost>))).toMatch(/@roteiro_sc/);
    expect(firstCommentProblem(reel({ link, firstComment: `📍 Roteiro grátis: link na bio (${BIO_LINK})\n👉 Mais dicas: ${PROFILE_HANDLE}` } as Partial<SocialPost>))).toBeUndefined();
    expect(firstCommentProblem(reel({ status: "publicado", mediaId: "1", publishedAt: "2026-12-20T18:00:00-03:00" } as Partial<SocialPost>))).toBeUndefined();
  });

  it("todo post da fila que ainda não saiu cumpre a regra", () => {
    for (const { file, post } of readQueue()) expect(firstCommentProblem(post), file).toBeUndefined();
  });
});

describe("/ig, o link fixo da bio", () => {
  const out = (id: string, at: string, path: string, label = "Guia") =>
    reel({ id, status: "publicado", publishedAt: at, mediaId: "1", link: { path, label } } as Partial<SocialPost>);

  it("lista só o que já saiu, do mais novo ao mais antigo, um por guia", () => {
    const links = igLinks([
      out("video-05", "2026-12-19T14:39:00-03:00", "/destinos/florianopolis/lado-da-ilha-vento", "Vento"),
      reel({ id: "video-06", link: { path: "/destinos/bombinhas/onde-ficar", label: "TPA" } } as Partial<SocialPost>), // aprovado, não saiu
      out("video-03", "2026-12-18T12:15:00-03:00", "/destinos/balneario-camboriu/beto-carrero"),
      out("video-02", "2026-12-17T12:15:00-03:00", "/destinos/florianopolis/lado-da-ilha-vento", "Vento antigo"),
      null,
    ]);
    expect(links.map((l) => l.id)).toEqual(["video-05", "video-03"]);
    expect(links[0]).toMatchObject({ label: "Vento", href: "/destinos/florianopolis/lado-da-ilha-vento?via=ig-bio-video-05" });
    expect(igVia("x".repeat(60))).toHaveLength(40);
  });

  it("cada post da fila aponta para um guia ou página de lugar que existe e já está no ar no dia do post", () => {
    for (const { file, post } of readQueue()) {
      if (!post.link) continue;
      const [, , destino, pagina] = post.link.path.split("/");
      const day = post.publishAt.slice(0, 10);
      const page = ALL_CONTENT_PAGES.find((p) => p.destino === destino && p.pagina === pagina) ?? PLACE_PAGES.find((p) => p.destino === destino && p.id === pagina);
      if (pagina) {
        expect(page, `${file}: ${post.link.path} não é um guia nem página de lugar`).toBeDefined();
        expect(page!.publicadoEm <= day, `${file}: ${post.link.path} só entra no ar em ${page!.publicadoEm}`).toBe(true);
      } else {
        expect(ALL_CONTENT_PAGES.some((p) => p.destino === destino), `${file}: ${post.link.path}`).toBe(true);
      }
    }
  });
});
