/**
 * npm run admin:secrets            → production: stores in the Worker ADMIN_PASSWORD_HASH (hash of the fixed password),
 *                                    ADMIN_SESSION_KEY (new: logs everyone out) and ADMIN_GITHUB_TOKEN (asked, hidden)
 * npm run admin:secrets -- --local → .dev.vars for `npm run dev`: a session key and, if missing, the gh CLI token
 *
 * The fixed password lives in .dev.vars as ADMIN_PASSWORD (git-ignored, tech lead's choice, 17/12/2026); without it the
 * script asks. Only its hash goes to the Worker. Values go to `wrangler secret put` through stdin: never in argv,
 * the shell history or the chat.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { b64url, hashPassword, PASSWORD_MIN_LENGTH } from "./auth";

async function ask(question: string, hidden: boolean): Promise<string> {
  let muted = false;
  const output = new Writable({
    write(chunk, _enc, done) {
      if (!muted) process.stdout.write(chunk);
      done();
    },
  });
  const rl = createInterface({ input: process.stdin, output, terminal: true });
  const answer = new Promise<string>((resolve) => rl.question(question, resolve));
  muted = hidden;
  const value = await answer;
  rl.close();
  if (hidden) process.stdout.write("\n");
  return value.trim();
}

function put(name: string, value: string): void {
  const r = spawnSync("npx", ["wrangler", "secret", "put", name], { input: value, stdio: ["pipe", "inherit", "inherit"] });
  if (r.status !== 0) throw new Error(`wrangler secret put ${name} falhou`);
}

const DEV_VARS = ".dev.vars";

function readDevVars(): Map<string, string> {
  if (!existsSync(DEV_VARS)) return new Map();
  return new Map(
    readFileSync(DEV_VARS, "utf8")
      .split("\n")
      .map((l) => /^([A-Z_][A-Z0-9_]*)=(.*)$/.exec(l.trim()))
      .filter((m): m is RegExpExecArray => m !== null)
      .map((m) => [m[1]!, m[2]!]),
  );
}

function writeDevVars(vars: Map<string, string>): void {
  writeFileSync(DEV_VARS, [...vars].map(([k, v]) => `${k}=${v}`).join("\n") + "\n", { mode: 0o600 });
}

async function main(): Promise<void> {
  const vars = readDevVars();
  if (process.argv.includes("--local")) {
    if (!vars.get("ADMIN_SESSION_KEY")) vars.set("ADMIN_SESSION_KEY", b64url(crypto.getRandomValues(new Uint8Array(32))));
    if (!vars.get("ADMIN_GITHUB_TOKEN")) {
      const r = spawnSync("gh", ["auth", "token"], { encoding: "utf8" });
      if (r.status === 0 && r.stdout.trim()) vars.set("ADMIN_GITHUB_TOKEN", r.stdout.trim());
    }
    if (!vars.get("ADMIN_PASSWORD")) vars.set("ADMIN_PASSWORD", "");
    writeDevVars(vars);
    console.log(`${DEV_VARS} pronto${vars.get("ADMIN_PASSWORD") ? "" : `: escreva a senha em ADMIN_PASSWORD (mín. ${PASSWORD_MIN_LENGTH} caracteres)`} e reinicie o npm run dev.`);
    return;
  }
  let password = vars.get("ADMIN_PASSWORD") ?? "";
  if (password) console.log(`Usando a senha fixa ADMIN_PASSWORD do ${DEV_VARS}.`);
  else {
    password = await ask(`Senha do painel (mín. ${PASSWORD_MIN_LENGTH} caracteres): `, true);
    if ((await ask("Repita a senha: ", true)) !== password) throw new Error("as senhas não batem");
  }
  const github = await ask("Token fine-grained do GitHub (Enter para manter o atual): ", true);
  const values: Record<string, string> = {
    ADMIN_PASSWORD_HASH: await hashPassword(password),
    ADMIN_SESSION_KEY: b64url(crypto.getRandomValues(new Uint8Array(32))),
    ...(github ? { ADMIN_GITHUB_TOKEN: github } : {}),
  };
  for (const [k, v] of Object.entries(values)) put(k, v);
  console.log(`Segredos do Worker atualizados: ${Object.keys(values).join(", ")}`);
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
