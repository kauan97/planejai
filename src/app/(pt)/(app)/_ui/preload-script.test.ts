import { describe, expect, it } from "vitest";
import { RUNTIME_ASSETS, RUNTIME_ORIGINS, RUNTIME_SPANISH } from "@/prototype/runtime/manifest";
import { preloadScript } from "./preload-script";

/** Runs the inline script against a fake page and returns the files it asked for. */
function preloaded(search: string, lang: "pt" | "es" = "pt"): string[] {
  const links: { rel?: string; as?: string; crossOrigin?: string; href?: string }[] = [];
  const document = { createElement: () => ({}), head: { appendChild: (l: object) => links.push(l) } };
  new Function("location", "document", preloadScript(lang))({ search }, document);
  for (const l of links) expect(l).toMatchObject({ rel: "preload", as: "fetch", crossOrigin: "anonymous" });
  return links.map((l) => l.href!);
}

describe("data preload", () => {
  it("asks for the city and the state of the origin", () => {
    expect(preloaded("?destino=florianopolis&de=3304557")).toEqual([RUNTIME_ASSETS.florianopolis, RUNTIME_ORIGINS.shards["33"]]);
  });
  it("knows the origins abroad", () => {
    expect(RUNTIME_ORIGINS.shards.ext).toBeTruthy();
    expect(preloaded("?de=ext-buenos-aires")).toEqual([RUNTIME_ORIGINS.shards.ext]);
  });
  it("adds the second city and, in Spanish, the Spanish texts", () => {
    expect(preloaded("?destino=florianopolis&com=urubici", "es")).toEqual([
      RUNTIME_ASSETS.florianopolis, RUNTIME_SPANISH.florianopolis, RUNTIME_ASSETS.urubici, RUNTIME_SPANISH.urubici,
    ]);
  });
  it("asks for nothing with auto, unknown or inherited names", () => {
    expect(preloaded("?destino=auto&de=xx")).toEqual([]);
    expect(preloaded("?destino=constructor&com=toString")).toEqual([]);
    expect(preloaded("")).toEqual([]);
  });
});
