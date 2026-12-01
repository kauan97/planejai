import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The itinerary and the quiz run in the browser. Their import graph must stay free of zod (34 KB
 * gzip), of `server-only` modules and of Node built-ins. Type-only imports are erased, so they are
 * ignored here.
 */
const ENTRIES = [
  "src/app/(pt)/(app)/roteiro/RoteiroClient.tsx",
  "src/app/(pt)/(app)/planejar/PlanejarClient.tsx",
  "src/app/(pt)/(app)/planejar/sugestoes/SugestoesClient.tsx",
  "src/app/(pt)/(app)/planejar/montando/MontandoClient.tsx",
];
const FORBIDDEN = /^(zod|server-only|node:.*)$/;

function resolveImport(from: string, spec: string): string | null {
  const base = spec.startsWith("@/") ? join("src", spec.slice(2)) : spec.startsWith(".") ? resolve(dirname(from), spec) : null;
  if (!base) return null;
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts")]) if (existsSync(candidate) && !candidate.endsWith(".json") && candidate.match(/\.tsx?$/)) return candidate;
  return null; // JSON, CSS modules
}

function forbiddenImports(): string[] {
  const seen = new Set<string>();
  const bad: string[] = [];
  const queue = ENTRIES.map((e) => resolve(e));
  while (queue.length) {
    const file = queue.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    const source = readFileSync(file, "utf8");
    for (const m of source.matchAll(/^\s*(import|export)\s+(?!type\b)([^;]*?)\s+from\s+["']([^"']+)["']|^\s*import\s+["']([^"']+)["']/gm)) {
      const spec = m[3] ?? m[4]!;
      if (FORBIDDEN.test(spec)) bad.push(`${file.replace(`${process.cwd()}/`, "")} → ${spec}`);
      const next = resolveImport(file, spec);
      if (next) queue.push(resolve(next));
    }
  }
  return bad;
}

describe("browser bundle of the journey screens", () => {
  it("imports no zod, no server-only module and no Node built-in", () => {
    expect(forbiddenImports()).toEqual([]);
  });
});
