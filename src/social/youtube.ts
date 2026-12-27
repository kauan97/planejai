/**
 * YouTube Data API v3 client for Shorts (docs/desenho-publicacao-instagram.md, "Outras redes"). A Short is a normal
 * upload: YouTube classifies it by the 9:16 shape and the length. Tokens go in headers and bodies, never in a URL,
 * and errors carry only the API's reason, so nothing secret reaches the workflow log.
 */
export interface YoutubeCredentials {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
}

export interface HttpResponse {
  ok: boolean;
  status: number;
  headers: { get(name: string): string | null };
  json(): Promise<unknown>;
}
export type HttpFetch = (url: string, init?: { method?: string; headers?: Record<string, string>; body?: string | Uint8Array<ArrayBuffer> }) => Promise<HttpResponse>;

export interface YoutubeUpload {
  title: string;
  description: string;
  /** status.containsSyntheticMedia: YouTube's "altered or synthetic content" label. */
  aiLabel: boolean;
}

export type YoutubePrivacy = "public" | "unlisted" | "private";
export interface YoutubeVideo {
  id: string;
  title: string;
}

export class YoutubeError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "YoutubeError";
  }
}

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const API = "https://www.googleapis.com/youtube/v3";
const UPLOAD = "https://www.googleapis.com/upload/youtube/v3";
/** Travel & Events. */
const CATEGORY_ID = "19";
const UPLOAD_ATTEMPTS = 3;

export const shortsUrl = (id: string) => `https://www.youtube.com/shorts/${id}`;

const record = (v: unknown): Record<string, unknown> => (typeof v === "object" && v !== null ? (v as Record<string, unknown>) : {});
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const text = (v: unknown): string | undefined => (typeof v === "string" && v ? v : undefined);

/** "quotaExceeded: The request cannot be completed…" from either error shape (API or OAuth). */
async function errorOf(res: HttpResponse, what: string): Promise<YoutubeError> {
  const body = record(await res.json().catch(() => null));
  const error = record(body.error);
  const reason = text(record(list(error.errors)[0]).reason) ?? text(body.error);
  const message = text(error.message) ?? text(body.error_description);
  const hint = reason === "invalid_grant" ? " (rode npm run youtube:login de novo)" : "";
  return new YoutubeError(`YouTube, ${what}: ${[reason, message].filter(Boolean).join(": ") || `HTTP ${res.status}`}${hint}`, res.status);
}

export class YoutubeClient {
  private accessToken: string | undefined;

  constructor(
    private readonly credentials: YoutubeCredentials,
    private readonly fetchFn: HttpFetch = (url, init) => fetch(url, init),
    private readonly sleep: (ms: number) => Promise<void> = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  ) {}

  private async token(): Promise<string> {
    if (this.accessToken) return this.accessToken;
    const res = await this.fetchFn(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: this.credentials.clientId,
        client_secret: this.credentials.clientSecret,
        refresh_token: this.credentials.refreshToken,
        grant_type: "refresh_token",
      }).toString(),
    });
    if (!res.ok) throw await errorOf(res, "login");
    const token = text(record(await res.json()).access_token);
    if (!token) throw new YoutubeError("YouTube, login: resposta sem access_token");
    this.accessToken = token;
    return token;
  }

  private async get(path: string, what: string): Promise<Record<string, unknown>> {
    const res = await this.fetchFn(`${API}/${path}`, { headers: { Authorization: `Bearer ${await this.token()}` } });
    if (!res.ok) throw await errorOf(res, what);
    return record(await res.json());
  }

  /** The channel the refresh token belongs to, and its uploads playlist. */
  async channel(): Promise<{ id: string; title: string; uploads: string }> {
    const item = record(list((await this.get("channels?part=snippet,contentDetails&mine=true", "canal")).items)[0]);
    const id = text(item.id);
    const uploads = text(record(record(item.contentDetails).relatedPlaylists).uploads);
    if (!id || !uploads) throw new YoutubeError("YouTube, canal: a conta autorizada não tem canal");
    return { id, uploads, title: text(record(item.snippet).title) ?? id };
  }

  /** The 50 latest uploads. A channel without any video answers 404 for the playlist. */
  async recentUploads(): Promise<YoutubeVideo[]> {
    const { uploads } = await this.channel();
    let body: Record<string, unknown>;
    try {
      body = await this.get(`playlistItems?part=snippet,contentDetails&maxResults=50&playlistId=${encodeURIComponent(uploads)}`, "envios recentes");
    } catch (e) {
      if (e instanceof YoutubeError && e.status === 404) return [];
      throw e;
    }
    return list(body.items).flatMap((raw) => {
      const id = text(record(record(raw).contentDetails).videoId);
      return id ? [{ id, title: text(record(record(raw).snippet).title) ?? "" }] : [];
    });
  }

  /** Privacy of one of our videos, or undefined when it no longer exists. */
  async privacy(id: string): Promise<YoutubePrivacy | undefined> {
    const item = record(list((await this.get(`videos?part=status&id=${encodeURIComponent(id)}`, "estado do vídeo")).items)[0]);
    return text(record(item.status).privacyStatus) as YoutubePrivacy | undefined;
  }

  /** Resumable upload: a dropped connection continues from the last byte received instead of creating a second video. */
  async upload(video: Uint8Array<ArrayBuffer>, meta: YoutubeUpload): Promise<string> {
    const auth = { Authorization: `Bearer ${await this.token()}` };
    const start = await this.fetchFn(`${UPLOAD}/videos?uploadType=resumable&part=snippet,status`, {
      method: "POST",
      headers: { ...auth, "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": "video/mp4", "X-Upload-Content-Length": String(video.length) },
      body: JSON.stringify({
        snippet: { title: meta.title, description: meta.description, categoryId: CATEGORY_ID, defaultLanguage: "pt-BR", defaultAudioLanguage: "pt-BR" },
        status: { privacyStatus: "public", selfDeclaredMadeForKids: false, containsSyntheticMedia: meta.aiLabel },
      }),
    });
    if (!start.ok) throw await errorOf(start, "início do envio");
    const session = start.headers.get("location");
    if (!session) throw new YoutubeError("YouTube, início do envio: resposta sem o endereço da sessão");

    let offset = 0;
    for (let attempt = 1; ; attempt++) {
      let res: HttpResponse | undefined;
      try {
        res = await this.fetchFn(session, {
          method: "PUT",
          headers: { ...auth, "Content-Type": "video/mp4", ...(offset > 0 ? { "Content-Range": `bytes ${offset}-${video.length - 1}/${video.length}` } : {}) },
          body: offset > 0 ? video.slice(offset) : video,
        });
      } catch {
        res = undefined; // Connection dropped: ask the session how much arrived.
      }
      if (res?.ok) return this.uploadedId(res);
      if (res && res.status < 500 && res.status !== 308) throw await errorOf(res, "envio");
      if (attempt >= UPLOAD_ATTEMPTS) throw new YoutubeError(`YouTube, envio: sem resposta depois de ${UPLOAD_ATTEMPTS} tentativas`, res?.status);
      await this.sleep(attempt * 5_000);

      const state = await this.fetchFn(session, { method: "PUT", headers: { ...auth, "Content-Range": `bytes */${video.length}` } }).catch(() => undefined);
      if (state?.ok) return this.uploadedId(state);
      // No Range header in a 308: nothing arrived yet.
      if (state?.status === 308) offset = Number(/-(\d+)$/.exec(state.headers.get("range") ?? "")?.[1] ?? -1) + 1;
    }
  }

  private async uploadedId(res: HttpResponse): Promise<string> {
    const id = text(record(await res.json()).id);
    if (!id) throw new YoutubeError("YouTube, envio: resposta sem o id do vídeo");
    return id;
  }

  /** Custom cover. YouTube only takes it once the video is processed, so it waits for that first. */
  async setThumbnail(id: string, image: Uint8Array<ArrayBuffer>, { intervalMs = 15_000, timeoutMs = 300_000 } = {}): Promise<void> {
    for (let waited = 0; ; waited += intervalMs) {
      const item = record(list((await this.get(`videos?part=status&id=${encodeURIComponent(id)}`, "processamento")).items)[0]);
      if (text(record(item.status).uploadStatus) === "processed") break;
      if (waited >= timeoutMs) throw new YoutubeError("YouTube, capa: o vídeo não terminou de processar a tempo");
      await this.sleep(intervalMs);
    }
    const res = await this.fetchFn(`${UPLOAD}/thumbnails/set?videoId=${encodeURIComponent(id)}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${await this.token()}`, "Content-Type": "image/jpeg" },
      body: image,
    });
    if (!res.ok) throw await errorOf(res, "capa");
  }
}
