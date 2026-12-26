import { describe, expect, it } from "vitest";
import { isPanelNavigation } from "./AdminPending";

describe("AdminPending", () => {
  const here = "https://roteirosc.com.br/admin/post/video-19?rev=1";
  it("shows the loading state only for another panel page", () => {
    expect(isPanelNavigation("/admin/pedidos", here)).toBe(true);
    expect(isPanelNavigation("/admin/ir/q7", here)).toBe(true);
    expect(isPanelNavigation("/admin/post/video-19?rev=2", here)).toBe(true);
  });
  it("skips anchors on the same page, the site and other domains", () => {
    expect(isPanelNavigation("#historico", here)).toBe(false);
    expect(isPanelNavigation("/admin/post/video-19?rev=1#pedir", here)).toBe(false);
    expect(isPanelNavigation("/destinos/garopaba/praias", here)).toBe(false);
    expect(isPanelNavigation("https://www.instagram.com/reel/x/", here)).toBe(false);
  });
});
