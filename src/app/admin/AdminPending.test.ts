import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isPanelNavigation, isSameScreen, isWideScreen } from "./AdminPending";

describe("AdminPending", () => {
  const here = "https://roteirosc.com.br/admin/post/video-19?rev=1";
  it("shows the loading state only for another panel page", () => {
    expect(isPanelNavigation("/admin/pedidos", here)).toBe(true);
    expect(isPanelNavigation("/admin/ir/q7", here)).toBe(true);
    expect(isPanelNavigation("/admin/post/video-19?rev=2", here)).toBe(true);
  });
  it("keeps the page for a filter of the same screen, and swaps it for another one", () => {
    const metrics = "https://roteirosc.com.br/admin/metricas?p=7d";
    expect(isSameScreen("/admin/metricas?p=hoje#lista", metrics)).toBe(true);
    expect(isSameScreen("/admin/roteiros?p=hoje", metrics)).toBe(false);
  });
  it("knows the wide screens by reading the pages themselves", () => {
    const root = "src/app/admin";
    for (const dir of readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory())) {
      const file = `${root}/${dir.name}/page.tsx`;
      if (!existsSync(file)) continue;
      expect(isWideScreen(`/admin/${dir.name}`), dir.name).toBe(readFileSync(file, "utf8").includes("adm-main-wide"));
    }
  });
  it("skips anchors on the same page, the site and other domains", () => {
    expect(isPanelNavigation("#historico", here)).toBe(false);
    expect(isPanelNavigation("/admin/post/video-19?rev=1#pedir", here)).toBe(false);
    expect(isPanelNavigation("/destinos/garopaba/praias", here)).toBe(false);
    expect(isPanelNavigation("https://www.instagram.com/reel/x/", here)).toBe(false);
  });
});
