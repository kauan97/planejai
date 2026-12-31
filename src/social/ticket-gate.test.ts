import { describe, expect, it } from "vitest";
import type { TicketSight } from "@/prototype/ticket-list";
import { validTickets } from "@/prototype/ticket-list";
import { SocialPostSchema, type SocialPost } from "./schema";
import { couponPacing, couponTexts, sightsIn, ticketProblem } from "./ticket-gate";

const sight = (coupon: boolean): TicketSight => ({
  id: "fg-big-wheel",
  destino: "balneario-camboriu",
  name: "Roda FG",
  mentions: ["roda-gigante de BC"],
  sellers: [{ seller: "parksnet", url: "https://parksnet.com.br/santa-catarina/roda-fg", checkedAt: "2027-01-02", ...(coupon ? { coupon: { code: "ROTEIROSC", testedAt: "2027-01-02", validUntil: "2027-01-20" } } : {}) }],
});
const WITH = [sight(true)];

const AD = "Cupom ROTEIROSC no ingresso (publicidade).";
const LINES = [
  { id: "hook", text: "Vai pra Balneário Camboriú?" },
  { id: "s1", text: "Suba na Roda FG no fim da tarde." },
  { id: "cupom", text: "E tem cupom nosso pra ela, tá aí na tela." },
  { id: "app", text: "No Roteiro SC, ela já entra no seu dia." },
  { id: "cta", text: "Siga o Roteiro SC para mais dicas!" },
];
function reel(over: Record<string, unknown> = {}, lines = LINES): SocialPost {
  return SocialPostSchema.parse({
    id: "video-40-bc",
    type: "reel",
    caption: `Roda FG no fim da tarde. ${AD}`,
    firstComment: `roteirosc.com.br/ig @roteiro_sc ${AD}`,
    publishAt: "2027-01-05T11:45:00-03:00",
    aiLabel: true,
    video: "v.mp4",
    status: "pendente",
    phase: "roteiro",
    script: { lines, sources: [{ label: "Site oficial", url: "https://example.com", date: "2027-01-02" }] },
    ...over,
  });
}
const without = (id: string) => LINES.filter((l) => l.id !== id);
const say = (id: string, text: string) => LINES.map((l) => (l.id === id ? { id, text } : l));

describe("trava do cupom", () => {
  it("passa com o cupom no vídeo, na legenda e no comentário", () => {
    expect(ticketProblem(reel(), WITH)).toBeUndefined();
  });

  it("aceita uma marca só, #publi no fim da legenda, e o comentário sem a palavra", () => {
    const post = reel({ caption: "Roda FG no fim da tarde: cupom ROTEIROSC.\n\n#publi: link de afiliado.", firstComment: "roteirosc.com.br/ig @roteiro_sc cupom ROTEIROSC" });
    expect(ticketProblem(post, WITH)).toBeUndefined();
  });

  it.each([
    ["legenda sem cupom", reel({ caption: "Roda FG no fim da tarde." }), /legenda cita Roda FG/],
    ["legenda sem publicidade", reel({ caption: "Roda FG: cupom ROTEIROSC." }), /publicidade/],
    ["comentário sem cupom", reel({ firstComment: "roteirosc.com.br/ig @roteiro_sc" }), /firstComment/],
    ["vídeo sem a linha", reel({}, without("cupom")), /não tem a linha/],
    ["cupom antes da dica", reel({}, [LINES[0]!, LINES[2]!, LINES[1]!, LINES[3]!, LINES[4]!]), /depois de uma dica/],
    ["cupom depois do site", reel({}, [LINES[0]!, LINES[1]!, LINES[3]!, LINES[2]!, LINES[4]!]), /antes do recorte/],
    ["voz com o código", reel({}, say("cupom", "Use o cupom ROTEIROSC.")), /código/],
    ["voz com o percentual", reel({}, say("cupom", "São 5% de desconto.")), /percentual/],
  ])("barra: %s", (_, post, why) => {
    expect(ticketProblem(post, WITH)).toMatch(why);
  });

  it("o motivo em couponSkip libera, mas não junto com o cupom", () => {
    const skip = "já são dois reels com cupom nesta semana";
    const quiet = { caption: "Roda FG no fim da tarde.", firstComment: "roteirosc.com.br/ig @roteiro_sc", couponSkip: skip };
    expect(ticketProblem(reel(quiet, without("cupom")), WITH)).toBeUndefined();
    expect(ticketProblem(reel({ couponSkip: skip }), WITH)).toMatch(/couponSkip/);
  });

  it("barra cupom prometido sem conferência ou vencido no dia do post", () => {
    expect(ticketProblem(reel(), [sight(false)])).toMatch(/nenhuma atração/);
    expect(ticketProblem(reel({ publishAt: "2027-01-21T11:45:00-03:00" }), WITH)).toMatch(/2027-01-21/);
  });

  it("não mexe em post publicado nem em post de outro assunto", () => {
    const out = { status: "publicado", approvedAt: "2027-01-03T10:00:00-03:00", publishedAt: "2027-01-05T11:50:00-03:00", mediaId: "1", uploaded: { video: "https://x.com/v.mp4" }, phase: undefined };
    expect(ticketProblem(reel({ ...out, caption: "Roda FG" }), WITH)).toBeUndefined();
    expect(ticketProblem(reel({ caption: "Trilhas de Floripa", firstComment: "x" }, [{ id: "hook", text: "Trilhas fáceis" }]), WITH)).toBeUndefined();
  });

  it("acha a atração sem ligar para acento, só com o nome inteiro", () => {
    const only = (caption: string) => sightsIn(reel({ caption }, [{ id: "hook", text: "Oi" }]), WITH).length;
    expect(only("A RODA-GIGANTE de BC à noite")).toBe(1);
    expect(only("Roda FGX")).toBe(0);
  });
});

describe("ritmo e textos", () => {
  const at = (id: string, publishAt: string, plain = false) =>
    reel(plain ? { id, publishAt, caption: "Trilhas", firstComment: "x" } : { id, publishAt }, plain ? [{ id: "hook", text: "Trilhas" }] : LINES);

  it("avisa no terceiro da semana e em dois seguidos", () => {
    const post = at("c", "2027-01-08T11:45:00-03:00");
    const a = at("a", "2027-01-04T11:45:00-03:00");
    const b = at("b", "2027-01-06T11:45:00-03:00");
    expect(couponPacing(post, [a, b])).toMatch(/3 reels/);
    expect(couponPacing(post, [b])).toMatch(/seguidos/);
    expect(couponPacing(post, [a, at("p", "2027-01-07T11:45:00-03:00", true)])).toBeUndefined();
    // Sunday belongs to the week before.
    expect(couponPacing(post, [at("d", "2027-01-03T11:45:00-03:00"), at("p", "2027-01-05T11:45:00-03:00", true), a, at("q", "2027-01-07T11:45:00-03:00", true)])).toBeUndefined();
  });

  it("os textos prontos passam na trava e não citam percentual", () => {
    const t = couponTexts(validTickets("2027-01-05", WITH)[0]!)!;
    expect(`${t.caption}${t.comment}`).not.toMatch(/%/);
    expect(ticketProblem(reel({ caption: t.caption, firstComment: `roteirosc.com.br/ig @roteiro_sc\n${t.comment}` }), WITH)).toBeUndefined();
    expect(couponTexts(validTickets("2027-01-05", [sight(false)])[0]!)).toBeNull();
  });
});
