/**
 * Instagram post queue (desenho em docs/desenho-publicacao-instagram.md). Each post is a `post.json` next to its
 * kit in docs/marketing/posts/<kind>/<slug>/. Media paths are relative to that folder and stay out of git; on
 * approval they are uploaded to the `social-media` GitHub release and their public URLs are written in `uploaded`.
 *
 * Lifecycle: pendente (Claude made it) → aprovado (the tech lead said "post X aprovado") → publicado (workflow)
 *            or erro (workflow; fix the cause and set it back to aprovado).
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

const Uploaded = z.object({
  video: PublicUrl.optional(),
  cover: PublicUrl.optional(),
  images: z.array(PublicUrl).optional(),
});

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
  uploaded: Uploaded.optional(),
  approvedAt: z.iso.datetime({ offset: true }).optional(),
  publishedAt: z.iso.datetime({ offset: true }).optional(),
  mediaId: z.string().regex(/^\d+$/).optional(),
  permalink: PublicUrl.optional(),
  error: z.string().optional(),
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
  });

export type SocialPost = z.infer<typeof SocialPostSchema>;
export type ReelPost = Extract<SocialPost, { type: "reel" }>;
export type CarouselPost = Extract<SocialPost, { type: "carousel" }>;
export type ImagePost = Extract<SocialPost, { type: "image" }>;

/** The local files of a post, in publishing order, with the `uploaded` slot each one fills. */
export function localMedia(post: SocialPost): { file: string; slot: "video" | "cover" | "image" }[] {
  switch (post.type) {
    case "reel":
      return [{ file: post.video, slot: "video" }, ...(post.cover ? [{ file: post.cover, slot: "cover" as const }] : [])];
    case "image":
      return [{ file: post.image, slot: "image" }];
    case "carousel":
      return post.images.map((file) => ({ file, slot: "image" as const }));
  }
}

export function uploadedComplete(post: SocialPost): boolean {
  const u = post.uploaded;
  if (!u) return false;
  switch (post.type) {
    case "reel":
      return Boolean(u.video) && (!post.cover || Boolean(u.cover));
    case "image":
      return u.images?.length === 1;
    case "carousel":
      return u.images?.length === post.images.length;
  }
}
