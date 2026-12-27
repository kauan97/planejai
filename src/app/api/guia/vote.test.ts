import { describe, expect, it } from "vitest";
import { CONTENT_PAGES, contentPath, hubCities, hubPath } from "@/content/pages";
import { isGuidePath, readGuideRead, readGuideVote } from "./vote";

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

describe("reading a guide (23/12/2026)", () => {
  const H = new Headers({ origin: "https://roteirosc.com.br", "user-agent": "Mozilla/5.0" });
  it("only a published page and a known mark, from this site", () => {
    expect(readGuideRead({ path, read: "fim" }, H, "roteirosc.com.br")).toEqual({ path, kind: "fim" });
    expect(readGuideRead({ path, read: "like" }, H, "roteirosc.com.br")).toBeNull();
    expect(readGuideRead({ path: "/destinos/x/nao-existe", read: "visita" }, H, "roteirosc.com.br")).toBeNull();
    expect(readGuideRead({ path, read: "visita" }, new Headers({ origin: "https://evil.example" }), "roteirosc.com.br")).toBeNull();
    // A vote is not a read, and the other way round.
    expect(readGuideRead({ path, kind: "like" }, H, "roteirosc.com.br")).toBeNull();
    expect(readGuideVote({ path, read: "fim" }, H, "roteirosc.com.br")).toBeNull();
    expect(isGuidePath(path)).toBe(true);
    expect(isGuidePath("/planejar")).toBe(false);
  });
  it("a city hub counts only the visit and the tap to build an itinerary; no reading marks, no vote", () => {
    const hub = hubPath(hubCities()[0]!.destino);
    for (const read of ["visita", "cta"]) expect(readGuideRead({ path: hub, read }, H, "roteirosc.com.br")).toEqual({ path: hub, kind: read });
    for (const read of ["meio", "fim"]) expect(readGuideRead({ path: hub, read }, H, "roteirosc.com.br")).toBeNull();
    expect(readGuideVote({ path: hub, kind: "like" }, H, "roteirosc.com.br")).toBeNull();
    expect(isGuidePath(hub)).toBe(false);
  });
});
