/**
 * Tests only: an in-memory SQLite with every migration applied, behind the subset of the D1 API we use
 * (prepare/bind/run/first/all, batch). The SQL of the panel and of the public routes runs for real.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

const MIGRATIONS = join(process.cwd(), "migrations");

export type TestD1 = ReturnType<typeof testD1>;

export function testD1() {
  const sqlite = new DatabaseSync(":memory:");
  for (const f of readdirSync(MIGRATIONS).filter((n) => n.endsWith(".sql")).sort()) sqlite.exec(readFileSync(join(MIGRATIONS, f), "utf8"));
  const stmt = (sql: string, values: unknown[] = []) => {
    const args = values.map((v) => (v === undefined ? null : typeof v === "boolean" ? Number(v) : v)) as (string | number | null)[];
    return {
      bind: (...v: unknown[]) => stmt(sql, v),
      run: async () => {
        const r = sqlite.prepare(sql).run(...args);
        return { success: true, meta: { changes: Number(r.changes) } };
      },
      first: async <T>() => (sqlite.prepare(sql).get(...args) as T | undefined) ?? null,
      all: async <T>() => ({ results: sqlite.prepare(sql).all(...args) as T[] }),
    };
  };
  return {
    prepare: (sql: string) => stmt(sql),
    batch: async (list: unknown[]) => {
      const out = [];
      for (const s of list as { run(): Promise<unknown> }[]) out.push(await s.run());
      return out;
    },
    /** Direct access for arranging and asserting. */
    sql: sqlite,
  };
}
