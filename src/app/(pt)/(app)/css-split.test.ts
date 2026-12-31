import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import postcss from "postcss";
import { describe, expect, it } from "vitest";

/**
 * The stylesheet split (28/12/2026): prototipo.module.css is what the guides, the home and the shell load;
 * tool.module.css is only for the tool's screens. These tests keep the tool's rules from drifting back into the guides.
 */
const ROOT = process.cwd();
const APP = join(ROOT, "src/app/(pt)/(app)");
const SHARED = join(APP, "prototipo.module.css");
const TOOL = join(APP, "tool.module.css");
const STYLES = join(APP, "toolStyles.ts");

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    if (e.isDirectory()) return sources(path);
    return /\.tsx?$/.test(e.name) && !e.name.includes(".test.") ? [path] : [];
  });
}

function resolveImport(from: string, spec: string): string | null {
  const base = spec.startsWith("@/") ? join(ROOT, "src", spec.slice(2)) : spec.startsWith(".") ? resolve(dirname(from), spec) : null;
  if (!base) return null;
  return ["", ".tsx", ".ts", "/index.ts", "/index.tsx"].map((x) => base + x).find((p) => existsSync(p) && statSync(p).isFile()) ?? null;
}

const files = sources(join(ROOT, "src"));
const text = new Map(files.map((f) => [f, readFileSync(f, "utf8")]));

/** Every module a set of entry files pulls in, dynamic imports included. */
function reach(entries: string[]): Set<string> {
  const seen = new Set<string>();
  const queue = [...entries];
  for (let f = queue.pop(); f; f = queue.pop()) {
    if (seen.has(f)) continue;
    seen.add(f);
    for (const m of (text.get(f) ?? "").matchAll(/(?:from\s+|import\(\s*|import\s+)"([^"]+)"/g)) {
      const to = resolveImport(f, m[1]!);
      if (to) queue.push(to);
    }
  }
  return seen;
}

const classesIn = (selector: string) => [...selector.replace(/:global\([^)]*\)/g, "").matchAll(/\.(-?[A-Za-z_][\w-]*)/g)].map((m) => m[1]!);

function rulesOf(file: string): { selector: string; classes: string[] }[] {
  const out: { selector: string; classes: string[] }[] = [];
  postcss.parse(readFileSync(file, "utf8")).walkRules((r) => {
    if (r.parent?.type === "atrule" && "name" in r.parent && /keyframes/.test(String(r.parent.name))) return;
    out.push({ selector: r.selector, classes: classesIn(r.selector) });
  });
  return out;
}

/** Only files that import one of the two: elsewhere `s` is some other variable. */
const usedBy = (f: string) => new Set([...(/import s from "[^"]*(?:prototipo\.module\.css|toolStyles)"/.test(text.get(f) ?? "") ? text.get(f)! : "").matchAll(/\bs\.([A-Za-z_]\w*)/g)].map((m) => m[1]!));
const importers = (to: string) => files.filter((f) => [...text.get(f)!.matchAll(/import s from "([^"]+)"/g)].some((m) => resolveImport(f, m[1]!) === to));
const name = (f: string) => relative(ROOT, f);

const shared = rulesOf(SHARED);
const tool = rulesOf(TOOL);
const sharedClasses = new Set(shared.flatMap((r) => r.classes));
const toolClasses = new Set(tool.flatMap((r) => r.classes));

const publicEntries = files.filter(
  (f) => /\(conteudo\)\/.*(page|layout|not-found|error)\.tsx$/.test(f) || /\/app\/\((pt|es)\)\/layout\.tsx$/.test(f) || /\(app\)\/(page|layout|error)\.tsx$/.test(f),
);

describe("shared and tool stylesheets", () => {
  it("guides, home and shell never load the tool's stylesheet", () => {
    expect(publicEntries.length).toBeGreaterThan(8);
    const seen = reach(publicEntries);
    expect([...seen].filter((f) => f === STYLES || f === TOOL).map(name)).toEqual([]);
  });

  it("only toolStyles.ts imports tool.module.css", () => {
    expect(files.filter((f) => f !== STYLES && text.get(f)!.includes("tool.module.css")).map(name)).toEqual([]);
  });

  it("every class a file uses exists in the stylesheet it imports", () => {
    const missing = [
      ...importers(SHARED).flatMap((f) => [...usedBy(f)].filter((c) => !sharedClasses.has(c)).map((c) => `${name(f)}: ${c}`)),
      ...importers(STYLES).flatMap((f) => [...usedBy(f)].filter((c) => !sharedClasses.has(c) && !toolClasses.has(c)).map((c) => `${name(f)}: ${c}`)),
    ];
    expect(missing).toEqual([]);
  });

  it("a rule only the tool uses stays out of the shared stylesheet", () => {
    const publicClasses = new Set([...reach(publicEntries)].flatMap((f) => [...usedBy(f)]));
    const composing = new Set<string>();
    postcss.parse(readFileSync(SHARED, "utf8")).walkDecls("composes", (d) => {
      if (d.parent && "selector" in d.parent) composing.add(String(d.parent.selector));
    });
    const stray = shared.filter((r) => r.classes.length && !r.classes.some((c) => publicClasses.has(c)) && !composing.has(r.selector));
    expect(stray.map((r) => r.selector)).toEqual([]);
  });

  it("a class shared pages use is never styled only in the tool's stylesheet", () => {
    const publicClasses = new Set([...reach(publicEntries)].flatMap((f) => [...usedBy(f)]));
    expect(tool.filter((r) => r.classes.some((c) => publicClasses.has(c))).map((r) => r.selector)).toEqual([]);
  });

  it("a class in both files (two generated names) never goes to classList or a selector", () => {
    const both = new Set([...toolClasses].filter((c) => sharedClasses.has(c)));
    const bad = importers(STYLES).flatMap((f) =>
      [...text.get(f)!.matchAll(/(?:classList\.\w+\([^)]*|\.\$\{)\bs\.(\w+)/g)].filter((m) => both.has(m[1]!)).map((m) => `${name(f)}: ${m[1]}`),
    );
    expect(bad).toEqual([]);
  });
});
