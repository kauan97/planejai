import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";

/** One-time authorization of the YouTube channel (desktop client, loopback redirect, PKCE). Used by youtube-login.ts. */

/** Upload and cover come with youtube.upload; readonly is for the channel, the recent uploads and the privacy check. */
export const YOUTUBE_SCOPES = ["https://www.googleapis.com/auth/youtube.upload", "https://www.googleapis.com/auth/youtube.readonly"] as const;

const ClientFile = z.object({ installed: z.object({ client_id: z.string().min(1), client_secret: z.string().min(1) }) });
export interface OauthClient {
  clientId: string;
  clientSecret: string;
}

/** The JSON downloaded from the Google Cloud console. Never echoes its content on error. */
export function parseClientFile(raw: string): OauthClient {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    throw new Error("o arquivo do cliente não é um JSON");
  }
  const parsed = ClientFile.safeParse(json);
  if (!parsed.success) throw new Error('o arquivo não é de um cliente OAuth do tipo "App para computador"');
  return { clientId: parsed.data.installed.client_id, clientSecret: parsed.data.installed.client_secret };
}

export interface Pkce {
  verifier: string;
  challenge: string;
}
export function newPkce(): Pkce {
  const verifier = randomBytes(48).toString("base64url");
  return { verifier, challenge: createHash("sha256").update(verifier).digest("base64url") };
}

export function authUrl(opts: { clientId: string; redirectUri: string; state: string; challenge: string }): string {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: opts.clientId,
    redirect_uri: opts.redirectUri,
    response_type: "code",
    scope: YOUTUBE_SCOPES.join(" "),
    state: opts.state,
    code_challenge: opts.challenge,
    code_challenge_method: "S256",
    // A new refresh token every time, also when the account authorized this app before.
    access_type: "offline",
    prompt: "consent",
  }).toString();
  return url.toString();
}

export type Callback = { kind: "ignore" } | { kind: "error"; message: string } | { kind: "code"; code: string };

/** Reads what Google sent to the loopback address. A wrong state is ignored: any local page could call the port. */
export function readCallback(path: string, state: string): Callback {
  const url = new URL(path, "http://127.0.0.1");
  if (url.pathname !== "/" || url.searchParams.get("state") !== state) return { kind: "ignore" };
  const error = url.searchParams.get("error");
  if (error) return { kind: "error", message: error === "access_denied" ? "autorização recusada" : "o Google recusou a autorização" };
  const code = url.searchParams.get("code");
  return code ? { kind: "code", code } : { kind: "ignore" };
}

const Tokens = z.object({ refresh_token: z.string().min(1), scope: z.string() });

/** The refresh token of a token response, refusing a consent with a scope left unchecked. */
export function readRefreshToken(body: unknown): string {
  const parsed = Tokens.safeParse(body);
  if (!parsed.success) throw new Error("o Google não devolveu o refresh token");
  const granted = new Set(parsed.data.scope.split(" "));
  if (YOUTUBE_SCOPES.some((s) => !granted.has(s))) throw new Error("faltou marcar uma das permissões na tela do Google: rode de novo e marque as duas");
  return parsed.data.refresh_token;
}
