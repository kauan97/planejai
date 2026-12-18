/**
 * The media URLs the panel shows. The release URLs once `social stage` ran; before that, in the local test only
 * (queue-source.ts), the files on disk through /admin/midia (dev-only route), so a reel can be reviewed without uploading.
 */
import { localMedia, type SocialPost } from "@/social/schema";
import { REPO_NAME, REPO_OWNER } from "./github";

/** Where `social stage` uploads the media (cli.ts RELEASE_TAG). */
export const RELEASE_BASE = `https://github.com/${REPO_OWNER}/${REPO_NAME}/releases/download/social-media/`;
const ASSET = /^[A-Za-z0-9][A-Za-z0-9._-]{0,200}$/;

/** The asset name of a URL in our release, or null for anything else (the proxy never fetches other hosts). */
export function releaseAsset(url: string): string | null {
  if (!url.startsWith(RELEASE_BASE)) return null;
  const name = url.slice(RELEASE_BASE.length);
  return ASSET.test(name) ? name : null;
}

/**
 * GitHub serves release assets as application/octet-stream with Content-Disposition: attachment. Chrome on a computer
 * plays them anyway, but Safari on the iPhone shows a broken player (18/12/2026). Videos go through /admin/release,
 * which serves them as video/mp4 with Range; images load fine straight from GitHub.
 */
export const playableUrl = (url: string | undefined): string | undefined => {
  const name = url ? releaseAsset(url) : null;
  return name && /\.(mp4|mov)$/i.test(name) ? `/admin/release/${name}` : url;
};

export type Preview = { video?: string; cover?: string; images: string[]; stories: (string | undefined)[]; fromDisk: boolean };

export const localMediaUrl = (id: string, file: string) => `/admin/midia/${id}/${file.split("/").map(encodeURIComponent).join("/")}`;

export function previewOf(post: SocialPost, local: boolean): Preview {
  const u = post.uploaded;
  if (u || !local) {
    return { video: playableUrl(u?.video), cover: u?.cover, images: u?.images ?? [], stories: (post.stories ?? []).map((st) => playableUrl(st.url)), fromDisk: false };
  }
  const files = localMedia(post);
  const url = (slot: string) => files.filter((f) => f.slot === slot).map((f) => localMediaUrl(post.id, f.file));
  return { video: url("video")[0], cover: url("cover")[0], images: url("image"), stories: url("story"), fromDisk: true };
}
