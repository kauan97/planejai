import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** Every .ts/.tsx under src (tests included). */
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : /\.tsx?$/.test(name) ? [path] : [];
  });

describe("routes after leaving /prototipo (01/12/2026)", () => {
  it("no code links to /prototipo any more (old links are redirected in next.config.ts)", () => {
    const offenders = files("src").filter((f) => f !== join("src", "app", "routes.test.ts") && /["'`]\/(es\/)?prototipo\b/.test(readFileSync(f, "utf8")));
    expect(offenders).toEqual([]);
  });
});
