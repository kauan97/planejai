/**
 * Facebook Page reels through the Graph API (docs/desenho-publicacao-instagram.md, "Outras redes"): start an upload,
 * send the bytes to rupload, finish as PUBLISHED and wait for the publishing phase. The system user token only reads the
 * Page token, which does everything else. Tokens go in headers, never in a URL, so nothing secret reaches the log.
 */
import type { HttpResponse } from "./youtube";

/** The public "Roteiro SC" Page. */
export const FACEBOOK_PAGE_ID = "1645528471980775";
/** The version the reels guide documents, with is_ai_generated (read on 27/12/2026). */
export const FACEBOOK_GRAPH_VERSION = "v27.0";

export type FacebookFetch = (
  url: string,
  init?: { method?: string; headers?: Record<string, string>; body?: string | Uint8Array<ArrayBuffer> | FormData },
) => Promise<HttpResponse>;

export interface FacebookConfig {
  /** System user token with pages_show_list, pages_read_engagement and pages_manage_posts. */
  token: string;
  pageId?: string;
  fetch?: FacebookFetch;
  sleep?: (ms: number) => Promise<void>;
}

export class FacebookError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "FacebookError";
  }
}

/** "missing" is an upload that never reached the publishing phase: safe to send again. */
export type FacebookState = { kind: "published" | "running" | "missing" } | { kind: "error"; message: string };

const UPLOAD_ATTEMPTS = 3;
export const reelUrl = (id: string) => `https://www.facebook.com/reel/${id}`;

const record = (v: unknown): Record<string, unknown> => (typeof v === "object" && v !== null ? (v as Record<string, unknown>) : {});
const text = (v: unknown): string | undefined => (typeof v === "string" && v ? v : undefined);

/** From the Graph API shape (error) or the rupload one (debug_info). */
async function errorOf(res: HttpResponse, what: string): Promise<FacebookError> {
  const body = record(await res.json().catch(() => null));
  const error = record(body.error);
  const message = [text(error.message) ?? text(record(body.debug_info).message), text(error.error_user_msg)].filter(Boolean).join(" · ");
  return new FacebookError(`Facebook, ${what}: ${message || `HTTP ${res.status}`}`, res.status);
}

export class FacebookClient {
  private readonly base = `https://graph.facebook.com/${FACEBOOK_GRAPH_VERSION}`;
  private readonly pageId: string;
  private readonly doFetch: FacebookFetch;
  private readonly sleep: (ms: number) => Promise<void>;
  private cached: { name: string; token: string } | undefined;

  constructor(private readonly cfg: FacebookConfig) {
    this.pageId = cfg.pageId ?? FACEBOOK_PAGE_ID;
    this.doFetch = cfg.fetch ?? ((url, init) => fetch(url, init));
    this.sleep = cfg.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  }

  /** The Page and its own token, which publishing requires. */
  async page(): Promise<{ name: string; token: string }> {
    if (this.cached) return this.cached;
    const res = await this.doFetch(`${this.base}/${this.pageId}?fields=name,access_token`, { headers: { Authorization: `Bearer ${this.cfg.token}` } });
    if (!res.ok) throw await errorOf(res, "Página");
    const body = record(await res.json());
    const token = text(body.access_token);
    if (!token) throw new FacebookError("Facebook, Página: o token não tem acesso para publicar nela");
    return (this.cached = { name: text(body.name) ?? this.pageId, token });
  }

  private async graph(method: "GET" | "POST", path: string, what: string, params?: Record<string, string>): Promise<Record<string, unknown>> {
    const headers: Record<string, string> = { Authorization: `Bearer ${(await this.page()).token}` };
    if (params) headers["Content-Type"] = "application/x-www-form-urlencoded";
    const res = await this.doFetch(`${this.base}/${path}`, { method, headers, ...(params ? { body: new URLSearchParams(params).toString() } : {}) });
    if (!res.ok) throw await errorOf(res, what);
    return record(await res.json());
  }

  /** The Page's latest reels, to recognise one already sent. */
  async recentReels(): Promise<{ id: string; description: string }[]> {
    const { data } = await this.graph("GET", `${this.pageId}/video_reels?fields=id,description&limit=50`, "reels recentes");
    return (Array.isArray(data) ? data : []).flatMap((raw: unknown) => {
      const id = text(record(raw).id);
      return id ? [{ id, description: text(record(raw).description) ?? "" }] : [];
    });
  }

  async state(id: string): Promise<FacebookState> {
    const status = record((await this.graph("GET", `${id}?fields=status`, "estado do reel")).status);
    const phases = [status.uploading_phase, status.processing_phase, status.publishing_phase].map(record);
    const publishing = phases[2]!;
    if (publishing.publish_status === "published") return { kind: "published" };
    const failed = phases.find((p) => p.status === "error" || p.error);
    if (failed || ["error", "expired", "upload_failed"].includes(String(status.video_status))) {
      return { kind: "error", message: text(record(failed?.error).message) ?? `estado ${String(status.video_status)}` };
    }
    // Meta documents both "complete" and "completed".
    const started = publishing.status !== undefined && publishing.status !== "not_started";
    return { kind: started ? "running" : "missing" };
  }

  /** Opens an upload and returns the id the reel will have. Nothing is visible until finish(). */
  async start(): Promise<string> {
    const id = text((await this.graph("POST", `${this.pageId}/video_reels`, "início do envio", { upload_phase: "start" })).video_id);
    if (!id) throw new FacebookError("Facebook, início do envio: resposta sem o id do vídeo");
    return id;
  }

  /** A dropped connection continues from the bytes Meta already has. */
  async upload(id: string, video: Uint8Array<ArrayBuffer>): Promise<void> {
    const { token } = await this.page();
    let offset = 0;
    for (let attempt = 1; ; attempt++) {
      const res = await this.doFetch(`https://rupload.facebook.com/video-upload/${FACEBOOK_GRAPH_VERSION}/${id}`, {
        method: "POST",
        headers: { Authorization: `OAuth ${token}`, offset: String(offset), file_size: String(video.length), "Content-Type": "application/octet-stream" },
        body: offset > 0 ? video.slice(offset) : video,
      }).catch(() => undefined);
      if (res?.ok) return;
      if (res && res.status < 500) throw await errorOf(res, "envio");
      if (attempt >= UPLOAD_ATTEMPTS) throw new FacebookError(`Facebook, envio: sem resposta depois de ${UPLOAD_ATTEMPTS} tentativas`, res?.status);
      await this.sleep(attempt * 5_000);
      const status = record((await this.graph("GET", `${id}?fields=status`, "estado do envio")).status);
      const sent = Number(record(status.uploading_phase).bytes_transfered ?? 0); // Meta's spelling.
      if (sent >= video.length) return;
      offset = Number.isFinite(sent) ? sent : 0;
    }
  }

  /** Makes it public. Processing goes on afterwards: see waitPublished. */
  async finish(id: string, meta: { title: string; description: string; aiLabel: boolean }): Promise<void> {
    await this.graph("POST", `${this.pageId}/video_reels`, "publicação", {
      upload_phase: "finish",
      video_id: id,
      video_state: "PUBLISHED",
      title: meta.title,
      description: meta.description,
      is_ai_generated: String(meta.aiLabel),
    });
  }

  async waitPublished(id: string, { intervalMs = 10_000, timeoutMs = 480_000 } = {}): Promise<void> {
    for (let waited = 0; ; waited += intervalMs) {
      const state = await this.state(id);
      if (state.kind === "published") return;
      if (state.kind === "error") throw new FacebookError(`Facebook, processamento: ${state.message}`);
      if (waited >= timeoutMs) throw new FacebookError("Facebook, processamento: o reel não ficou pronto a tempo; rode social retry para conferir de novo");
      await this.sleep(intervalMs);
    }
  }

  async setCover(id: string, image: Uint8Array<ArrayBuffer>): Promise<void> {
    const form = new FormData();
    form.set("is_preferred", "true");
    form.set("source", new Blob([image], { type: "image/jpeg" }), "capa.jpg");
    const res = await this.doFetch(`${this.base}/${id}/thumbnails`, { method: "POST", headers: { Authorization: `Bearer ${(await this.page()).token}` }, body: form });
    if (!res.ok) throw await errorOf(res, "capa");
  }
}
