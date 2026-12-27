/**
 * npm run youtube:login -- --client <json baixado do Google Cloud>
 *
 * Authorizes the channel once and stores YT_CLIENT_ID, YT_CLIENT_SECRET and YT_REFRESH_TOKEN as GitHub Actions
 * secrets, through stdin: never in argv, on the screen or in a file of the repository.
 */
import { execFileSync, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";
import { YoutubeClient } from "./youtube";
import { authUrl, newPkce, parseClientFile, readCallback, readRefreshToken } from "./youtube-oauth";

const GITHUB_LOGIN = "kauan97";
const REPO = `${GITHUB_LOGIN}/planejai`;
const TIMEOUT_MS = 10 * 60_000;

/** Waits on 127.0.0.1 for the code; the redirect address carries the port the system gave. */
async function authorize(clientId: string, state: string, challenge: string): Promise<{ code: string; redirectUri: string }> {
  const server = createServer();
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const redirectUri = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  let timer: NodeJS.Timeout | undefined;
  try {
    const code = await new Promise<string>((resolve, reject) => {
      timer = setTimeout(() => reject(new Error("ninguém autorizou em 10 minutos")), TIMEOUT_MS);
      server.on("request", (req, res) => {
        const result = readCallback(req.url ?? "/", state);
        res.writeHead(result.kind === "ignore" ? 404 : 200, { "Content-Type": "text/plain; charset=utf-8", Connection: "close" });
        res.end(result.kind === "code" ? "Pronto. Pode fechar esta aba e voltar ao terminal." : result.kind === "error" ? "Não deu certo. Volte ao terminal." : "");
        if (result.kind === "code") resolve(result.code);
        if (result.kind === "error") reject(new Error(result.message));
      });
      const url = authUrl({ clientId, redirectUri, state, challenge });
      console.log(`Abra no navegador e escolha o canal do Roteiro SC:\n\n${url}\n`);
      spawn("xdg-open", [url], { stdio: "ignore", detached: true }).on("error", () => undefined).unref();
    });
    return { code, redirectUri };
  } finally {
    clearTimeout(timer);
    server.close();
  }
}

async function main(): Promise<void> {
  const { values } = parseArgs({ options: { client: { type: "string" } } });
  if (!values.client) throw new Error("uso: npm run youtube:login -- --client <json do Google Cloud>");
  const login = execFileSync("gh", ["api", "user", "--jq", ".login"], { encoding: "utf8" }).trim();
  if (login !== GITHUB_LOGIN) throw new Error(`gh está logado como ${login}, não ${GITHUB_LOGIN}`);

  const client = parseClientFile(readFileSync(values.client, "utf8"));
  const pkce = newPkce();
  const { code, redirectUri } = await authorize(client.clientId, randomBytes(24).toString("base64url"), pkce.challenge);
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      client_id: client.clientId,
      client_secret: client.clientSecret,
      code,
      code_verifier: pkce.verifier,
      grant_type: "authorization_code",
      redirect_uri: redirectUri,
    }),
  });
  if (!res.ok) throw new Error(`o Google recusou a troca do código (HTTP ${res.status})`);
  const refreshToken = readRefreshToken(await res.json());

  const channel = await new YoutubeClient({ ...client, refreshToken }).channel();
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question(`Canal autorizado: "${channel.title}" (${channel.id}). Os reels vão sair nele. Gravar? [s/N] `);
  rl.close();
  if (!/^s(im)?$/i.test(answer.trim())) throw new Error("nada gravado");

  for (const [name, value] of Object.entries({ YT_CLIENT_ID: client.clientId, YT_CLIENT_SECRET: client.clientSecret, YT_REFRESH_TOKEN: refreshToken })) {
    execFileSync("gh", ["secret", "set", name, "--repo", REPO], { input: value, stdio: ["pipe", "ignore", "inherit"] });
    console.log(`gravou ${name} no GitHub`);
  }
  console.log("Pronto. Agora pode apagar o JSON baixado.");
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
