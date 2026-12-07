import { describe, expect, it } from "vitest";
import { CONTENT_PAGES, contentPath } from "@/content/pages";
import { readGuideVote } from "./vote";

const HOST = "roteirosc.com.br";
const h = (init: Record<string, string> = { origin: `https://${HOST}` }) => new Headers({ "user-agent": "Mozilla/5.0 (iPhone)", ...init });
const path = contentPath(CONTENT_PAGES[0]!);

describe("/api/guia (Este guia ajudou?)", () => {
  it("accepts like, dislike and share on a published guide, from this site", () => {
    for (const kind of ["like", "dislike", "share"]) expect(readGuideVote({ path, kind }, h(), HOST)).toEqual({ path, kind });
  });
  it("drops unknown pages, kinds, other sites and bots", () => {
    expect(readGuideVote({ path: "/destinos/nao-existe/x", kind: "like" }, h(), HOST)).toBeNull();
    expect(readGuideVote({ path: "/roteiro", kind: "like" }, h(), HOST)).toBeNull();
    expect(readGuideVote({ path, kind: "save" }, h(), HOST)).toBeNull();
    expect(readGuideVote({ path, kind: "like" }, h({ origin: "https://evil.example" }), HOST)).toBeNull();
    expect(readGuideVote({ path, kind: "like" }, h({ origin: `https://${HOST}`, "user-agent": "Googlebot/2.1" }), HOST)).toBeNull();
  });
});
