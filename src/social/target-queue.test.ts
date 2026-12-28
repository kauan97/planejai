import { describe, expect, it } from "vitest";
import { dueTargets } from "./publish";
import { mediaDone, reviewHash, SocialPostSchema, type SocialPost } from "./schema";
import { nextTargetSlot, slotAfter, withTargetTime } from "./target-queue";

const REL = "https://github.com/kauan97/planejai/releases/download/social-media";
const TEXT = { title: "Taxa de Bombinhas", description: "Roteiro grátis em roteirosc.com.br" };

function reel(id: string, publishAt: string, at?: string, over: Record<string, unknown> = {}): SocialPost {
  const text = { ...TEXT, ...(at ? { publishAt: at } : {}) };
  return SocialPostSchema.parse({
    id, type: "reel", caption: "Legenda.", publishAt, aiLabel: true, video: "v.mp4", cover: "c.jpg",
    status: "aprovado", approvedAt: "2026-12-27T10:00:00-03:00", uploaded: { video: `${REL}/v.mp4`, cover: `${REL}/c.jpg` },
    targets: { youtube: text, facebook: text, tiktok: text }, ...over,
  });
}
const OUT = { status: "publicado", publishedAt: "2026-12-20T18:15:00-03:00", mediaId: "1", permalink: "https://www.instagram.com/reel/x/" };

describe("fila própria das outras redes", () => {
  it("o próximo horário é 11h45 ou 17h45 de Brasília", () => {
    expect(slotAfter(Date.parse("2026-12-30T11:45:00-03:00"))).toBe("2026-12-30T17:45:00-03:00");
    expect(slotAfter(Date.parse("2026-12-31T17:45:00-03:00"))).toBe("2027-01-01T11:45:00-03:00");
    expect(slotAfter(Date.parse("2026-12-30T22:30:00-03:00"))).toBe("2026-12-31T11:45:00-03:00");
    expect(slotAfter(Date.parse("2026-12-30T03:00:00-03:00"))).toBe("2026-12-30T11:45:00-03:00");
  });

  it("reel novo entra depois do último da fila; sem fila, ou já com horário, não muda", () => {
    const next = reel("video-27", "2026-12-29T11:45:00-03:00");
    const waiting = reel("video-26", "2026-12-28T17:45:00-03:00", "2026-12-31T11:45:00-03:00");
    const slot = nextTargetSlot(next, [waiting, next]);
    expect(slot).toBe("2026-12-31T17:45:00-03:00");
    const queued = withTargetTime(next, slot!);
    expect(reviewHash(queued)).toBe(reviewHash(next));
    expect(nextTargetSlot(queued, [waiting])).toBeUndefined();
    expect(nextTargetSlot(next, [reel("video-24", "2026-12-27T17:45:00-03:00")])).toBeUndefined();
    expect(nextTargetSlot(reel("video-40", "2027-01-09T11:45:00-03:00"), [waiting])).toBeUndefined();
  });

  it("cada rede espera o próprio horário, e nunca sai antes do post", () => {
    const post = reel("video-25", "2026-12-28T11:45:00-03:00", "2026-12-30T17:45:00-03:00");
    expect(dueTargets(post, new Date("2026-12-28T12:00:00-03:00"))).toEqual([]);
    expect(dueTargets(post, new Date("2026-12-30T17:45:00-03:00"))).toEqual(["youtube", "facebook", "tiktok"]);
    const early = reel("video-25", "2026-12-28T11:45:00-03:00", "2026-12-27T11:45:00-03:00");
    expect(dueTargets(early, new Date("2026-12-28T11:00:00-03:00"))).toEqual([]);
  });

  it("reel antigo reenviado segura a mídia por 7 dias a partir do horário da rede", () => {
    const at = "2026-12-28T11:45:00-03:00";
    const failed = { ...TEXT, publishAt: at, status: "erro", error: "caiu" };
    const old = reel("video-06", "2026-12-20T18:00:00-03:00", at, { ...OUT, targets: { youtube: failed } });
    expect(mediaDone(old, new Date("2026-12-29T12:00:00-03:00"))).toBe(false);
    expect(mediaDone(old, new Date("2027-01-04T12:00:00-03:00"))).toBe(true);
  });
});
