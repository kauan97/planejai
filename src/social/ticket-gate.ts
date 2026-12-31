/**
 * The coupon rule of docs/desenho-ingressos-afiliados.md: a post that talks about a sight with our tested coupon says so
 * in the video, in the first comment and in the caption, marked as advertising, with the coupon scene before the site cut.
 * And the other way round: no post promises a coupon that is not valid on the day it goes out.
 */
import type { SocialPost } from "./schema";
import { TICKET_SIGHTS, validTickets, type TicketListed, type TicketSight } from "../prototype/ticket-list";
import { ticketDay } from "../prototype/tickets";

export const COUPON_CODE = "ROTEIROSC";
/** Script line ids (docs/marketing/pauta-reels-animados.md). */
export const COUPON_LINE = "cupom";
/** The caption's single ad mark (CDC/CONAR): "#publi", "publicidade" or "parceria". */
export const AD_MARK = /#publi\b|publicidade|parceria/i;
export const AD_LINE = "#publi: link de afiliado, você paga o mesmo e ajuda a manter o Roteiro SC grátis.";
const SITE_LINE = "app";
export const MAX_COUPON_REELS_PER_WEEK = 2;

const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const names = (text: string, name: string) => new RegExp(`(^|[^\\p{L}\\p{N}])${escape(plain(name))}($|[^\\p{L}\\p{N}])`, "u").test(plain(text));

const spoken = (post: SocialPost) => post.script?.lines.map((l) => l.text).join("\n") ?? "";

/** The sights a post names, in its caption or script. */
export function sightsIn<T extends TicketSight>(post: SocialPost, sights: readonly T[]): T[] {
  const text = `${post.caption}\n${spoken(post)}`;
  return sights.filter((s) => [s.name, ...s.mentions].some((m) => names(text, m)));
}

const saysCoupon = (post: SocialPost) => [post.caption, post.firstComment ?? "", spoken(post)].some((t) => t.includes(COUPON_CODE)) || (post.script?.lines.some((l) => l.id === COUPON_LINE) ?? false);

/** Why the post cannot go to review because of the coupon, or undefined. Posts already out keep what they had. */
export function ticketProblem(post: SocialPost, sights: readonly TicketSight[] = TICKET_SIGHTS): string | undefined {
  if (post.status === "publicado") return undefined;
  // The day it goes out is what counts: a coupon may expire between the review and the post.
  const day = ticketDay(new Date(post.publishAt));
  const named = sightsIn(post, validTickets(day, sights)).filter((s) => s.offer.coupon);

  if (named.length === 0) return saysCoupon(post) ? `fala do cupom, mas nenhuma atração citada tem cupom conferido e válido em ${day}` : undefined;
  if (post.couponSkip) return saysCoupon(post) ? "tem couponSkip e mesmo assim fala do cupom: tire um dos dois" : undefined;

  const who = named.map((s) => s.name).join(", ");
  const codes = [...new Set(named.map((s) => s.offer.coupon!))];
  if (!codes.some((c) => post.caption.includes(c))) return `a legenda cita ${who} e não traz o cupom ${codes.join(" ou ")} (ou explique em couponSkip)`;
  // One discreet mark per post (tech lead, 31/12/2026: "publicidade" everywhere drives the audience away): the caption
  // carries it once, usually "#publi" at the end; the video has a small tag on the coupon scene; the comment needs none.
  if (!AD_MARK.test(post.caption)) return "a legenda com cupom precisa de uma marca de publicidade, uma vez (#publi no fim)";
  if (!codes.some((c) => post.firstComment?.includes(c))) return `o firstComment precisa trazer o cupom ${codes.join(" ou ")} (${who})`;
  return post.type === "reel" && post.script ? scriptProblem(post.script.lines) : undefined;
}

function scriptProblem(lines: readonly { id: string; text: string }[]): string | undefined {
  const at = lines.findIndex((l) => l.id === COUPON_LINE);
  if (at < 0) return `o roteiro cita a atração e não tem a linha "${COUPON_LINE}"`;
  const tip = lines.findIndex((l) => /^s\d+$/.test(l.id));
  if (tip < 0 || tip > at) return `a linha "${COUPON_LINE}" vem depois de uma dica, nunca antes`;
  const site = lines.findIndex((l) => l.id === SITE_LINE);
  if (site >= 0 && site < at) return `a linha "${COUPON_LINE}" vem antes do recorte do site ("${SITE_LINE}")`;
  if (lines.some((l) => l.text.includes(COUPON_CODE))) return "a voz não diz o código do cupom: ele fica escrito na tela";
  if (lines[at] && /\d\s*%|por cento/i.test(lines[at].text)) return "a voz não diz o percentual do cupom";
  return undefined;
}

const DAY = 86_400_000;
/** Monday of the post's week, in Santa Catarina. */
function week(publishAt: string): string {
  const day = new Date(`${ticketDay(new Date(publishAt))}T12:00:00Z`);
  return new Date(day.getTime() - ((day.getUTCDay() + 6) % 7) * DAY).toISOString().slice(0, 10);
}

/** A warning, not a block: at most two coupon reels a week and never two in a row, so the profile does not read as ads. */
export function couponPacing(post: SocialPost, queue: readonly SocialPost[]): string | undefined {
  if (post.type !== "reel" || !saysCoupon(post)) return undefined;
  const reels = [...queue.filter((p) => p.type === "reel" && p.id !== post.id), post].sort((a, b) => Date.parse(a.publishAt) - Date.parse(b.publishAt));
  const same = reels.filter((p) => saysCoupon(p) && week(p.publishAt) === week(post.publishAt)).length;
  if (same > MAX_COUPON_REELS_PER_WEEK) return `${same} reels com cupom na semana (o limite é ${MAX_COUPON_REELS_PER_WEEK})`;
  const at = reels.findIndex((p) => p.id === post.id);
  const beside = [reels[at - 1], reels[at + 1]].find((p) => p && saysCoupon(p));
  return beside ? `cupom em dois reels seguidos (${beside.id})` : undefined;
}

/** Ready text for the caption and the first comment. No percentage and no "best price": the seller has other coupons. */
export function couponTexts(sight: TicketListed): { caption: string; comment: string } | null {
  const { coupon, label } = sight.offer;
  if (!coupon) return null;
  return {
    caption: `🎟️ Ingresso com desconto (${sight.name}): use o cupom ${coupon} na ${label}. O link está em roteirosc.com.br/ig.\n\n${AD_LINE}`,
    comment: `🎟️ ${sight.name}: cupom ${coupon} na ${label}`,
  };
}
