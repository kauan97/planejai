/**
 * Builds the Worker and keeps local secrets out of it (13/12/2026). OpenNext copies every variable of `.env*` into
 * `.open-next/cloudflare/next-env.mjs`, so HF_TOKEN (only for `data:foursquare`) went inside the server bundle.
 * After the build, only NEXT_PUBLIC_* stay there, and the build fails if any local value is still in `.open-next`.
 * Worker secrets belong in `wrangler secret`, never in `.env.local`. Values are never printed.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { parseEnv } from "node:util";

const OUT = ".open-next";
const ENV_MODULE = join(OUT, "cloudflare/next-env.mjs");
const isPublic = (name) => name.startsWith("NEXT_PUBLIC_");

const build = spawnSync("opennextjs-cloudflare", ["build"], { stdio: "inherit" });
if (build.status !== 0) process.exit(build.status ?? 1);

if (!existsSync(ENV_MODULE)) {
  console.error(`${ENV_MODULE} não existe: o OpenNext mudou de formato, confira se os segredos locais ficam fora do pacote.`);
  process.exit(1);
}
const modes = await import(pathToFileURL(ENV_MODULE).href);
writeFileSync(
  ENV_MODULE,
  Object.entries(modes)
    .map(([mode, vars]) => `export const ${mode} = ${JSON.stringify(Object.fromEntries(Object.entries(vars).filter(([k]) => isPublic(k))))};\n`)
    .join(""),
);

const secrets = readdirSync(".")
  .filter((f) => /^\.env(\.|$)/.test(f) || f.startsWith(".dev.vars"))
  .flatMap((f) => Object.entries(parseEnv(readFileSync(f, "utf8"))))
  .filter(([name, value]) => !isPublic(name) && value.length >= 8);
const leaks = new Set();
for (const entry of readdirSync(OUT, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile()) continue;
  const path = join(entry.parentPath, entry.name);
  const content = readFileSync(path);
  for (const [name, value] of secrets) if (content.includes(value)) leaks.add(`${name} em ${path}`);
}
if (leaks.size) {
  console.error(`Segredo local dentro do pacote, deploy barrado:\n${[...leaks].join("\n")}`);
  process.exit(1);
}
console.log(`Pacote sem segredos locais (${secrets.length} conferido(s)).`);
