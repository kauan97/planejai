/**
 * Instagram post queue (desenho em docs/desenho-publicacao-instagram.md). Each post is a `post.json` next to its
 * kit in docs/marketing/posts/<kind>/<slug>/. Media paths are relative to that folder and stay out of git; on
 * approval they are uploaded to the `social-media` GitHub release and their public URLs are written in `uploaded`.
 *
 * Lifecycle: pendente (Claude made it and ran `social stage`: media in the release, preview in /admin)
 *            → aprovado ("Aprovar" in /admin or "post X aprovado" in the chat) → publicado (workflow)
 *            or erro (workflow; fix the cause and set it back to aprovado). After the post and its stories went out,
 *            `social cleanup` deletes the release copies (docs/desenho-painel-admin.md).
 *
 * Automatic reels (docs/desenho-reels-automaticos.md) go through two reviews, in `phase`: roteiro (draft with the
 * free voice: he approves the script and images) → roteiro-ok (the Claude renders the Gemini voice) → final
 * (`social final` checks the script is the approved one and approves the post). No phase: a post made by hand.
 */
import { z } from "zod";

export const POST_STATUSES = ["pendente", "aprovado", "publicado", "erro"] as const;
export type PostStatus = (typeof POST_STATUSES)[number];

// Instagram limits for a caption (IG User Media reference).
export const CAPTION_MAX_CHARS = 2200;
export const CAPTION_MAX_HASHTAGS = 30;
export const CAPTION_MAX_MENTIONS = 20;
export const CAROUSEL_MIN_ITEMS = 2;
export const CAROUSEL_MAX_ITEMS = 10;

/** Phases of an automatic reel; see the lifecycle above. */
export const REEL_PHASES = ["roteiro", "roteiro-ok", "final"] as const;
export type ReelPhase = (typeof REEL_PHASES)[number];

const countMatches = (text: string, re: RegExp) => (text.match(re) ?? []).length;

const Caption = z
  .string()
  .trim()
  .min(1)
  .max(CAPTION_MAX_CHARS)
  .refine((c) => countMatches(c, /(^|\s)#[\p{L}\p{N}_]+/gu) <= CAPTION_MAX_HASHTAGS, `no máximo ${CAPTION_MAX_HASHTAGS} hashtags`)
  .refine((c) => countMatches(c, /(^|\s)@[\w.]+/g) <= CAPTION_MAX_MENTIONS, `no máximo ${CAPTION_MAX_MENTIONS} menções`);

const LocalFile = z
  .string()
  .min(1)
  .refine((p) => !p.startsWith("/") && !p.split("/").includes(".."), "caminho relativo à pasta do post, sem '..'");

const PublicUrl = z.url({ protocol: /^https$/ });

/**
 * What he approves in the first review of an automatic reel: the spoken lines, the photos and the sources of every
 * fact (the AI never invents: no fact without a source and its date).
 */
const Script = z
  .object({
    lines: z.array(z.object({ id: z.string().regex(/^[a-z0-9-]+$/), text: z.string().trim().min(1).max(400) }).strict()).min(1).max(20),
    images: z.array(z.object({ label: z.string().trim().min(2).max(80), credit: z.string().trim().min(2).max(120) }).strict()).max(20).default([]),
    sources: z.array(z.object({ label: z.string().trim().min(3).max(160), url: z.url({ protocol: /^https?$/ }), date: z.iso.date() }).strict()).min(1).max(12),
    /** The day's research file (docs/marketing/pautas/AAAA-MM-DD.json) the theme came from. */
    pauta: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  })
  .strict();
export type ReelScript = z.infer<typeof Script>;

const Uploaded = z.object({
  video: PublicUrl.optional(),
  cover: PublicUrl.optional(),
  images: z.array(PublicUrl).optional(),
});

/** Plain story (no stickers: the API has no link, poll or location sticker) that goes out after the post. */
const Story = z
  .object({
    /** 9:16 JPEG or MP4, relative to the post folder. */
    file: LocalFile,
    /** Minutes after the post went out (tech lead, 17/12/2026: 2 h). */
    delayMinutes: z.number().int().min(0).max(24 * 60).default(120),
    url: PublicUrl.optional(),
    status: z.enum(["publicado", "erro"]).optional(),
    mediaId: z.string().regex(/^\d+$/).optional(),
    publishedAt: z.iso.datetime({ offset: true }).optional(),
    error: z.string().optional(),
  })
  .superRefine((st, ctx) => {
    if (st.status === "publicado" && !(st.mediaId && st.publishedAt)) ctx.addIssue({ code: "custom", path: ["mediaId"], message: "story publicado sem mediaId ou publishedAt" });
    if (st.status === "erro" && !st.error) ctx.addIssue({ code: "custom", path: ["error"], message: "story com erro sem a mensagem" });
  });

export const STORY_VIDEO_EXT = [".mp4", ".mov"];
export const isVideoFile = (file: string) => STORY_VIDEO_EXT.some((e) => file.toLowerCase().endsWith(e));

const common = {
  /** Same as the folder name; used in "post X aprovado" and in the asset names. */
  id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  caption: Caption,
  /** When it may go out, with the offset ("2026-12-20T18:00:00-03:00"); the workflow publishes at its next run. */
  publishAt: z.iso.datetime({ offset: true }),
  /** Meta's "AI info" label (is_ai_generated). Required for the synthetic voice; set explicitly on every post. */
  aiLabel: z.boolean(),
  /** Posted as a comment right after publishing. The API cannot pin it: pin by hand in the app. */
  firstComment: z.string().trim().min(1).max(CAPTION_MAX_CHARS).optional(),
  status: z.enum(POST_STATUSES),
  /** Version of the media and text the tech lead reviews in /admin; `social stage` bumps it when the media changes. */
  revision: z.number().int().min(1).default(1),
  /** reviewHash() of the revision on show: `social stage` bumps `revision` when it changes (media or text). */
  contentHash: z.string().regex(/^[0-9a-f]{16}$/).optional(),
  uploaded: Uploaded.optional(),
  /** When `social cleanup` deleted the release copies (post and stories done); the permalink stays. */
  mediaRemovedAt: z.iso.datetime({ offset: true }).optional(),
  approvedAt: z.iso.datetime({ offset: true }).optional(),
  publishedAt: z.iso.datetime({ offset: true }).optional(),
  mediaId: z.string().regex(/^\d+$/).optional(),
  permalink: PublicUrl.optional(),
  error: z.string().optional(),
  stories: z.array(Story).max(10).optional(),
  /**
   * The guide this post sends people to, listed on /ig (the fixed link in the bio, 19/12/2026) once the post is out.
   * `label` is the button text ("TPA de Bombinhas"). The path must be a guide live by publishAt (social.test.ts).
   */
  link: z.object({ path: z.string().regex(/^\/destinos\/[a-z0-9-]+(\/[a-z0-9-]+)?$/), label: z.string().trim().min(3).max(48) }).strict().optional(),
  phase: z.enum(REEL_PHASES).optional(),
  script: Script.optional(),
  /** The first review: scriptHash() of what he approved, the revision he saw and when. */
  scriptApproved: z.object({ hash: z.string().regex(/^[0-9a-f]{16}$/), revision: z.number().int().min(1), at: z.iso.datetime({ offset: true }) }).strict().optional(),
};

const Reel = z.object({
  ...common,
  type: z.literal("reel"),
  video: LocalFile,
  cover: LocalFile.optional(),
  /** Also show the reel in the profile grid (default of the app). */
  shareToFeed: z.boolean().default(true),
});

const Image = z.object({ ...common, type: z.literal("image"), image: LocalFile });

const Carousel = z.object({
  ...common,
  type: z.literal("carousel"),
  images: z.array(LocalFile).min(CAROUSEL_MIN_ITEMS).max(CAROUSEL_MAX_ITEMS),
});

export const SocialPostSchema = z
  .discriminatedUnion("type", [Reel, Image, Carousel])
  .superRefine((post, ctx) => {
    const needsUpload = post.status === "aprovado" || post.status === "publicado";
    if (needsUpload && !uploadedComplete(post)) {
      ctx.addIssue({ code: "custom", path: ["uploaded"], message: "post aprovado sem as URLs da mídia (rode social approve)" });
    }
    if (needsUpload && !post.approvedAt) ctx.addIssue({ code: "custom", path: ["approvedAt"], message: "falta approvedAt" });
    if (post.status === "publicado" && !(post.mediaId && post.publishedAt)) {
      ctx.addIssue({ code: "custom", path: ["mediaId"], message: "post publicado sem mediaId ou publishedAt" });
    }
    if (post.status === "erro" && !post.error) ctx.addIssue({ code: "custom", path: ["error"], message: "post com erro sem a mensagem" });
    if (post.mediaRemovedAt && post.status !== "publicado") ctx.addIssue({ code: "custom", path: ["mediaRemovedAt"], message: "só post publicado perde a mídia do release" });
    const problem = phaseProblem(post);
    if (problem) ctx.addIssue({ code: "custom", path: ["phase"], message: problem });
  });

/** Why the two-review state of a post does not hold together, or undefined. */
function phaseProblem(post: { phase?: ReelPhase; script?: ReelScript; scriptApproved?: { hash: string }; status: PostStatus }): string | undefined {
  if (!post.phase) return post.scriptApproved ? "scriptApproved sem phase" : undefined;
  if (!post.script) return `fase ${post.phase} sem o script`;
  if (post.phase === "roteiro") return post.status !== "pendente" ? "roteiro ainda não aprovado: o post não pode estar aprovado" : post.scriptApproved ? "fase roteiro com scriptApproved" : undefined;
  if (!post.scriptApproved) return `fase ${post.phase} sem scriptApproved`;
  if (post.phase === "roteiro-ok" && post.status !== "pendente") return "a versão final ainda não foi feita: o post não pode estar aprovado";
  if (post.phase === "final" && post.scriptApproved.hash !== scriptHash(post.script)) return "a versão final não usa o roteiro aprovado";
  return undefined;
}

function fnv(text: string): string {
  let h = 0xcbf29ce484222325n;
  for (const byte of new TextEncoder().encode(text)) h = BigInt.asUintN(64, (h ^ BigInt(byte)) * 0x100000001b3n);
  return h.toString(16).padStart(16, "0");
}

/** What the first review approves: the lines and the photos. Sources may get a fix without a new approval. */
export function scriptHash(script: ReelScript): string {
  return fnv(JSON.stringify({ lines: script.lines.map((l) => [l.id, l.text]), images: script.images.map((i) => [i.label, i.credit]) }));
}

/**
 * What the tech lead reviews: text, schedule, label and media URLs. Any change makes a new revision, so "Aprovar"
 * never approves something he did not see. FNV-1a 64-bit over canonical JSON: no node:crypto, runs in the Worker too.
 */
export function reviewHash(post: SocialPost): string {
  const shown = {
    caption: post.caption,
    firstComment: post.firstComment ?? null,
    publishAt: post.publishAt,
    aiLabel: post.aiLabel,
    shareToFeed: post.type === "reel" ? post.shareToFeed : null,
    uploaded: post.uploaded ?? null,
    stories: (post.stories ?? []).map((st) => [st.url ?? st.file, st.delayMinutes]),
    // Only present on automatic reels, so the hash of every older post stays the same.
    ...(post.phase ? { phase: post.phase, script: post.script ?? null } : {}),
  };
  return fnv(JSON.stringify(shown));
}

/**
 * An automatic reel whose lines or photos changed after he approved them goes back to the first review (`social
 * stage` applies it): he never gets a final version of a script he did not see.
 */
export function backToScriptReview<T extends SocialPost>(post: T): T {
  if (!post.phase || post.phase === "roteiro" || !post.script || post.scriptApproved?.hash === scriptHash(post.script)) return post;
  const { scriptApproved: _s, ...rest } = post;
  return { ...rest, phase: "roteiro" } as T;
}

/** Post out and every story resolved (published or failed): the release copies are no longer needed. */
export function mediaDone(post: SocialPost): boolean {
  return post.status === "publicado" && (post.stories ?? []).every((st) => st.status !== undefined);
}

/**
 * The /ig page with each post's guide. Since 24/12/2026 the bio holds only the domain root, so /ig goes in comments,
 * captions and story link stickers; links in comments are plain text on Instagram, so the first comment spells it out.
 */
export const BIO_LINK = "roteirosc.com.br/ig";
/** Our handle: a mention in our own first comment is a tap to the profile (tech lead, 24/12/2026). */
export const PROFILE_HANDLE = "@roteiro_sc";

/**
 * Why a post not yet out cannot go to review: every new post carries the bio link and @roteiro_sc in its first comment and a guide
 * in `link` (listed on /ig). Posts already out keep what they had. Not a schema rule: the queue's history must parse.
 */
export function firstCommentProblem(post: SocialPost): string | undefined {
  if (post.status === "publicado") return undefined;
  if (!post.firstComment) return `falta o firstComment com o link da /ig (${BIO_LINK})`;
  if (!post.firstComment.includes(BIO_LINK)) return `o firstComment precisa ter o link da /ig (${BIO_LINK})`;
  if (!post.firstComment.includes(PROFILE_HANDLE)) return `o firstComment precisa ter o ${PROFILE_HANDLE} (link para o perfil)`;
  if (!post.link) return "falta o link (guia listado no /ig)";
  return undefined;
}

export type SocialPost = z.infer<typeof SocialPostSchema>;
export type ReelPost = Extract<SocialPost, { type: "reel" }>;
export type CarouselPost = Extract<SocialPost, { type: "carousel" }>;
export type ImagePost = Extract<SocialPost, { type: "image" }>;
export type SocialStory = NonNullable<SocialPost["stories"]>[number];

export type MediaSlot = "video" | "cover" | "image" | "story";

/** The local files of a post, in publishing order, with the `uploaded` slot each one fills. */
export function localMedia(post: SocialPost): { file: string; slot: MediaSlot; index?: number }[] {
  const stories = (post.stories ?? []).map((st, index) => ({ file: st.file, slot: "story" as const, index }));
  switch (post.type) {
    case "reel":
      return [{ file: post.video, slot: "video" }, ...(post.cover ? [{ file: post.cover, slot: "cover" as const }] : []), ...stories];
    case "image":
      return [{ file: post.image, slot: "image" }, ...stories];
    case "carousel":
      return [...post.images.map((file) => ({ file, slot: "image" as const })), ...stories];
  }
}

export function uploadedComplete(post: SocialPost): boolean {
  const u = post.uploaded;
  if (!u) return false;
  if ((post.stories ?? []).some((st) => !st.url)) return false;
  switch (post.type) {
    case "reel":
      return Boolean(u.video) && (!post.cover || Boolean(u.cover));
    case "image":
      return u.images?.length === 1;
    case "carousel":
      return u.images?.length === post.images.length;
  }
}
