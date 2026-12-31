/**
 * The Claude's side of the reel themes (src/admin/reel-themes.ts), on the remote D1 through wrangler:
 *
 * npm run -s temas -- push <arquivo.json>   → new suggestions (ThemeFileSchema); a slug already on record is skipped
 * npm run -s temas -- aprovados             → approved themes not used yet, as JSON (the 9h automation)
 * npm run -s temas -- estoque               → {"aprovados": N, "sugeridos": N}, for the watcher (keep 12, refill at 8)
 * npm run -s temas -- conhecidos            → every slug and theme on record, so suggestions do not repeat
 * npm run -s temas -- usar <id> <post>      → the theme became that post
 *
 * `--local` uses the D1 copy of `npm run dev`.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { APPROVED_SQL, KNOWN_SQL, STOCK_SQL, pruneThemesSql, suggestionsSql, ThemeFileSchema, useThemeSql } from "./reel-themes";

const where = process.argv.includes("--local") ? "--local" : "--remote";

function d1<T>(command: string): T[] {
  const out = execFileSync("npx", ["wrangler", "d1", "execute", "roteirosc", where, "--json", "--command", command], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 16 << 20 });
  return (JSON.parse(out) as { results: T[] }[]).at(-1)?.results ?? [];
}

/** Text written by the Claude goes through a file (no argv limit). */
function d1File(statements: string): void {
  const dir = join(process.cwd(), ".cache/social");
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `temas-${process.pid}-${Date.now()}.sql`);
  writeFileSync(file, statements);
  execFileSync("npx", ["wrangler", "d1", "execute", "roteirosc", where, "--yes", "--file", file], { stdio: ["ignore", "ignore", "inherit"] });
}

function main(): number {
  const [cmd, arg, post] = process.argv.slice(2).filter((a) => a !== "--local");
  const now = new Date();
  switch (cmd) {
    case "push": {
      if (!arg) throw new Error("uso: temas push <arquivo.json>");
      const list = ThemeFileSchema.parse(JSON.parse(readFileSync(arg, "utf8")));
      d1File(`${pruneThemesSql(now)}\n${suggestionsSql(list, now)}`);
      console.log(`${list.length} tema(s) enviados para /admin/temas (slug repetido é ignorado)`);
      return 0;
    }
    case "aprovados":
      console.log(JSON.stringify(d1<Record<string, unknown>>(APPROVED_SQL), null, 2));
      return 0;
    case "estoque": {
      const r = d1<{ aprovados: number | null; sugeridos: number | null }>(STOCK_SQL)[0];
      console.log(JSON.stringify({ aprovados: r?.aprovados ?? 0, sugeridos: r?.sugeridos ?? 0 }));
      return 0;
    }
    case "conhecidos":
      console.log(JSON.stringify(d1<Record<string, unknown>>(KNOWN_SQL)));
      return 0;
    case "usar": {
      const id = Number(arg);
      if (!Number.isInteger(id) || id < 1 || !post) throw new Error("uso: temas usar <id> <post>");
      d1(useThemeSql(id, post, now));
      console.log(`tema #${id} → ${post}`);
      return 0;
    }
    default:
      throw new Error("uso: temas push <arquivo.json> | aprovados | estoque | conhecidos | usar <id> <post>");
  }
}

try {
  process.exitCode = main();
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
}
