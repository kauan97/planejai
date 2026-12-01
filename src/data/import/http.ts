import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

export const USER_AGENT = "roteirosc-data-import/0.1";

export type FetchResult = {
  body: string;
  /** Date (YYYY-MM-DD) the response was actually fetched; stable across cached runs. */
  fetchedAt: string;
};

export type RequestInit = {
  method?: "GET" | "POST";
  body?: string;
  headers?: Record<string, string>;
  /**
   * Rejects a 2xx body that is actually a failure (e.g. Overpass "runtime error" remarks).
   * Rejected bodies are retried and never cached. Not part of the cache key.
   */
  accept?: (body: string) => boolean;
};

export type Fetcher = (url: string, init?: RequestInit) => Promise<FetchResult>;

type CacheEntry = { url: string; method: string; fetched_at: string; body: string };

export type FetcherOptions = {
  cacheDir: string;
  /** Ignore cached responses (still writes the new ones). */
  refresh?: boolean;
  /** Minimum gap between two requests to the same host. */
  minIntervalMs?: number;
  retries?: number;
  fetchImpl?: typeof fetch;
  now?: () => Date;
  sleep?: (ms: number) => Promise<void>;
  log?: (message: string) => void;
};

const RETRYABLE = new Set([429, 500, 502, 503, 504]);

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly url: string,
    body: string,
  ) {
    super(`HTTP ${status} em ${url}: ${body.slice(0, 200)}`);
  }
}

export function cacheKey(url: string, init: RequestInit = {}): string {
  return createHash("sha256")
    .update(`${init.method ?? "GET"}\n${url}\n${init.body ?? ""}`)
    .digest("hex");
}

export function createFetcher(options: FetcherOptions): Fetcher {
  const {
    cacheDir,
    refresh = false,
    minIntervalMs = 1000,
    retries = 4,
    fetchImpl = fetch,
    now = () => new Date(),
    sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    log = () => {},
  } = options;
  const lastRequestByHost = new Map<string, number>();

  async function throttle(host: string): Promise<void> {
    const last = lastRequestByHost.get(host);
    const current = now().getTime();
    if (last !== undefined && current - last < minIntervalMs) await sleep(minIntervalMs - (current - last));
    lastRequestByHost.set(host, now().getTime());
  }

  return async (url, init = {}) => {
    const method = init.method ?? "GET";
    const file = join(cacheDir, `${cacheKey(url, init)}.json`);

    if (!refresh) {
      const cached = await readFile(file, "utf8").then(
        (raw) => JSON.parse(raw) as CacheEntry,
        () => null,
      );
      if (cached) return { body: cached.body, fetchedAt: cached.fetched_at };
    }

    const host = new URL(url).host;
    for (let attempt = 0; ; attempt++) {
      await throttle(host);
      let status: number;
      let body: string;
      let retryAfterMs: number | null = null;
      try {
        const res = await fetchImpl(url, {
          method,
          ...(init.body !== undefined && { body: init.body }),
          headers: { "User-Agent": USER_AGENT, Accept: "application/json", ...init.headers },
        });
        status = res.status;
        body = await res.text();
        const retryAfter = Number(res.headers.get("retry-after"));
        if (Number.isFinite(retryAfter) && retryAfter > 0) retryAfterMs = retryAfter * 1000;
      } catch (error) {
        if (attempt >= retries) throw error;
        const wait = 2 ** attempt * 1000;
        log(`  rede falhou em ${host} (${String(error)}); nova tentativa em ${wait} ms`);
        await sleep(wait);
        continue;
      }

      if (status >= 200 && status < 300 && init.accept && !init.accept(body)) {
        if (attempt >= retries) throw new HttpError(status, url, body);
        const wait = 2 ** attempt * 2000;
        log(`  resposta inválida de ${host}; nova tentativa em ${wait} ms`);
        await sleep(wait);
        continue;
      }
      if (status >= 200 && status < 300) {
        const entry: CacheEntry = { url, method, fetched_at: now().toISOString().slice(0, 10), body };
        await mkdir(cacheDir, { recursive: true });
        await writeFile(file, JSON.stringify(entry));
        return { body, fetchedAt: entry.fetched_at };
      }
      if (!RETRYABLE.has(status) || attempt >= retries) throw new HttpError(status, url, body);
      const wait = retryAfterMs ?? 2 ** attempt * 2000;
      log(`  HTTP ${status} em ${host}; nova tentativa em ${wait} ms`);
      await sleep(wait);
    }
  };
}

export async function fetchJson<T>(fetcher: Fetcher, url: string, init?: RequestInit): Promise<{ data: T; fetchedAt: string }> {
  const { body, fetchedAt } = await fetcher(url, init);
  return { data: JSON.parse(body) as T, fetchedAt };
}
