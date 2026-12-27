/**
 * npm run admin:recuperar            → a one-time recovery link for production (15 min), when the Face ID device is lost
 * npm run admin:recuperar -- --local → the same for `npm run dev` (http://localhost:3000)
 *
 * Runs on the tech lead's computer through his wrangler login (src/admin/recovery.ts): only the token's SHA-256 goes to
 * the D1. The link goes to stdout and nowhere else; open it on the device you want to log in with.
 */
import { spawnSync } from "node:child_process";
import { hashRecoveryToken, newRecoveryToken, RECOVERY_MINUTES, recoveryInsertSql } from "./recovery";

async function main(): Promise<void> {
  const local = process.argv.includes("--local");
  const token = newRecoveryToken();
  const sql = recoveryInsertSql(await hashRecoveryToken(token), Date.now() + RECOVERY_MINUTES * 60_000);
  const r = spawnSync("npx", ["wrangler", "d1", "execute", "DB", local ? "--local" : "--remote", "--command", sql], { stdio: ["ignore", "ignore", "inherit"] });
  if (r.status !== 0) throw new Error("wrangler d1 execute falhou: confira o `npx wrangler login`");
  const base = local ? "http://localhost:3000" : "https://roteirosc.com.br";
  console.log(`\nLink de recuperação (vale uma vez, por ${RECOVERY_MINUTES} minutos):\n\n  ${base}/admin/recuperar#t=${token}\n`);
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
