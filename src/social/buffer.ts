/**
 * TikTok through Buffer's GraphQL API, free plan (docs/desenho-publicacao-instagram.md, "Outras redes"): TikTok's own
 * API keeps every post of an unaudited app private. Upload the bytes, create a post to go out now, wait until it is
 * sent. Buffer takes no cover image, so TikTok uses the first frame.
 */
import type { HttpFetch, HttpResponse } from "./youtube";

export interface BufferConfig {
  /** Personal API key. Its scopes are fixed when it is created. */
  key: string;
  fetch?: HttpFetch;
  sleep?: (ms: number) => Promise<void>;
}

export class BufferError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BufferError";
  }
}

export interface TiktokChannel {
  id: string;
  name: string;
  organizationId: string;
  url: string;
}

/** "missing" also covers a post Buffer failed to send: nothing went out, so it is safe to create another. */
export type BufferState = { kind: "sent"; url?: string } | { kind: "running" | "missing" } | { kind: "error"; message: string };

const API = "https://api.buffer.com";
const UPLOADS = "https://uploads.buffer.com/uploads";
/** Buffer's limit for one request; a reel is well below it. */
const UPLOAD_MAX_BYTES = 100_000_000;

const record = (v: unknown): Record<string, unknown> => (typeof v === "object" && v !== null ? (v as Record<string, unknown>) : {});
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const text = (v: unknown): string | undefined => (typeof v === "string" && v ? v : undefined);
const base64 = (s: string) => Buffer.from(s, "utf8").toString("base64");

export class BufferClient {
  private readonly doFetch: HttpFetch;
  private readonly sleep: (ms: number) => Promise<void>;
  private cached: TiktokChannel | undefined;

  constructor(private readonly cfg: BufferConfig) {
    this.doFetch = cfg.fetch ?? ((url, init) => fetch(url, init));
    this.sleep = cfg.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  }

  /** GraphQL answers 200 to most failures, with the reason in `errors`. */
  private async query(what: string, query: string, variables: Record<string, unknown> = {}): Promise<Record<string, unknown>> {
    const res = await this.doFetch(API, {
      method: "POST",
      headers: { Authorization: `Bearer ${this.cfg.key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ query, variables }),
    });
    const body = record(await res.json().catch(() => null));
    const error = record(list(body.errors)[0]);
    if (!res.ok || body.errors) throw new BufferError(`Buffer, ${what}: ${text(error.message) ?? `HTTP ${res.status}`}`);
    return record(body.data);
  }

  /** The one TikTok channel of the account, ready to receive posts. */
  async channel(): Promise<TiktokChannel> {
    if (this.cached) return this.cached;
    const { account } = await this.query("conta", "query { account { organizations { id } } }");
    const found: { raw: Record<string, unknown>; organizationId: string }[] = [];
    for (const organizationId of list(record(account).organizations).flatMap((o) => text(record(o).id) ?? [])) {
      const { channels } = await this.query(
        "canais",
        "query Channels($input: ChannelsInput!) { channels(input: $input) { id name service externalLink isDisconnected isLocked } }",
        { input: { organizationId } },
      );
      for (const raw of list(channels).map(record)) if (raw.service === "tiktok") found.push({ raw, organizationId });
    }
    if (found.length !== 1) throw new BufferError(`Buffer, canais: esperava um canal do TikTok e achei ${found.length}`);
    const { raw, organizationId } = found[0]!;
    const id = text(raw.id);
    const name = text(raw.name) ?? "TikTok";
    if (!id) throw new BufferError("Buffer, canais: canal do TikTok sem id");
    if (raw.isDisconnected) throw new BufferError(`Buffer, canais: o TikTok ${name} está desconectado; conecte de novo no Buffer`);
    if (raw.isLocked) throw new BufferError(`Buffer, canais: o TikTok ${name} está bloqueado pelo plano do Buffer`);
    return (this.cached = { id, name, organizationId, url: text(raw.externalLink) ?? `https://www.tiktok.com/@${name.replace(/^@/, "")}` });
  }

  /** Posts already sent or on their way, to recognise one of a run that died before the commit. */
  async recentPosts(): Promise<{ id: string; text: string }[]> {
    const { id, organizationId } = await this.channel();
    const { posts } = await this.query("posts recentes", "query Posts($input: PostsInput!) { posts(first: 50, input: $input) { edges { node { id text } } } }", {
      input: { organizationId, filter: { channelIds: [id], status: ["scheduled", "sending", "sent"] }, sort: [{ field: "createdAt", direction: "desc" }] },
    });
    return list(record(posts).edges).flatMap((edge) => {
      const node = record(record(edge).node);
      const postId = text(node.id);
      return postId ? [{ id: postId, text: text(node.text) ?? "" }] : [];
    });
  }

  async state(id: string): Promise<BufferState> {
    const { post } = await this.query("estado do post", "query Post($input: PostInput!) { post(input: $input) { status externalLink error { message } } }", { input: { id } });
    const { status, externalLink, error } = record(post);
    if (status === "sent") return { kind: "sent", ...(text(externalLink) ? { url: text(externalLink)! } : {}) };
    if (status === "error") return { kind: "error", message: text(record(error).message) ?? "sem o motivo" };
    return { kind: status === "scheduled" || status === "sending" ? "running" : "missing" };
  }

  /** Returns the asset id. Nothing is visible until create(). */
  async upload(video: Uint8Array<ArrayBuffer>, filename: string): Promise<string> {
    if (video.length > UPLOAD_MAX_BYTES) throw new BufferError("Buffer, envio: vídeo com mais de 100 MB");
    const { organizationId } = await this.channel();
    const res: HttpResponse = await this.doFetch(UPLOADS, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.cfg.key}`,
        "Tus-Resumable": "1.0.0",
        "Content-Type": "application/offset+octet-stream",
        "Upload-Length": String(video.length),
        "Upload-Metadata": `filename ${base64(filename)},organizationId ${base64(organizationId)}`,
      },
      body: video,
    });
    const body = record(await res.json().catch(() => null));
    const id = text(body.id);
    if (!res.ok || !id) throw new BufferError(`Buffer, envio: ${text(body.error) ?? text(body.message) ?? `HTTP ${res.status}`}`);
    return id;
  }

  /** Goes out at once and in public. */
  async create(assetId: string, meta: { text: string; aiLabel: boolean }): Promise<string> {
    const { id: channelId } = await this.channel();
    const { createPost } = await this.query(
      "publicação",
      "mutation Create($input: CreatePostInput!) { createPost(input: $input) { ... on PostActionSuccess { post { id } } ... on MutationError { message } } }",
      {
        input: {
          channelId,
          text: meta.text,
          schedulingType: "automatic",
          mode: "shareNow",
          assets: [{ video: { id: assetId } }],
          metadata: { tiktok: { isAiGenerated: meta.aiLabel } },
        },
      },
    );
    const id = text(record(record(createPost).post).id);
    if (!id) throw new BufferError(`Buffer, publicação: ${text(record(createPost).message) ?? "resposta sem o id do post"}`);
    return id;
  }

  /** The TikTok link of the post, or the profile while Buffer does not have it. */
  async waitSent(id: string, { intervalMs = 10_000, timeoutMs = 480_000 } = {}): Promise<string> {
    for (let waited = 0; ; waited += intervalMs) {
      const state = await this.state(id);
      if (state.kind === "sent") return state.url ?? (await this.channel()).url;
      if (state.kind === "error") throw new BufferError(`TikTok recusou o vídeo: ${state.message}`);
      if (state.kind === "missing") throw new BufferError("Buffer: o post saiu da fila sem ser publicado");
      if (waited >= timeoutMs) throw new BufferError("Buffer: o vídeo não saiu a tempo; rode social retry para conferir de novo");
      await this.sleep(intervalMs);
    }
  }
}
