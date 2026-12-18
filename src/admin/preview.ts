/**
 * The media URLs the panel shows. The release URLs once `social stage` ran; before that, in the local test only
 * (queue-source.ts), the files on disk through /admin/midia (dev-only route), so a reel can be reviewed without uploading.
 */
import { localMedia, type SocialPost } from "@/social/schema";

export type Preview = { video?: string; cover?: string; images: string[]; stories: (string | undefined)[]; fromDisk: boolean };

export const localMediaUrl = (id: string, file: string) => `/admin/midia/${id}/${file.split("/").map(encodeURIComponent).join("/")}`;

export function previewOf(post: SocialPost, local: boolean): Preview {
  const u = post.uploaded;
  if (u || !local) {
    return { video: u?.video, cover: u?.cover, images: u?.images ?? [], stories: (post.stories ?? []).map((st) => st.url), fromDisk: false };
  }
  const files = localMedia(post);
  const url = (slot: string) => files.filter((f) => f.slot === slot).map((f) => localMediaUrl(post.id, f.file));
  return { video: url("video")[0], cover: url("cover")[0], images: url("image"), stories: url("story"), fromDisk: true };
}
