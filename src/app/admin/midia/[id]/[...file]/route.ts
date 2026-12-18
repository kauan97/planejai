/**
 * Local test only (`next dev` with ADMIN_QUEUE_LOCAL): serves a post's own media files from disk, with Range
 * (Safari on the phone will not play a video without it). 404 in production and for any file the post.json does not list.
 */
import { localQueueRoot, loadQueue } from "@/admin/queue-source";
import { adminEnv, isLoggedIn } from "@/admin/session";
import { localMedia } from "@/social/schema";

export const dynamic = "force-dynamic";

const TYPES: Record<string, string> = { ".mp4": "video/mp4", ".mov": "video/quicktime", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png" };

export async function GET(request: Request, { params }: { params: Promise<{ id: string; file: string[] }> }): Promise<Response> {
  const env = adminEnv();
  if (!localQueueRoot(env)) return new Response(null, { status: 404 });
  if (!(await isLoggedIn())) return new Response(null, { status: 403 });
  const { id, file } = await params;
  const name = file.map(decodeURIComponent).join("/");
  const item = (await loadQueue(env)).find((i) => i.id === id);
  if (!item?.post || !localMedia(item.post).some((m) => m.file === name)) return new Response(null, { status: 404 });

  const [{ statSync }, { open }, { extname, join }] = await Promise.all([import("node:fs"), import("node:fs/promises"), import("node:path")]);
  const path = join(item.path.slice(0, -"/post.json".length), name);
  const size = statSync(path).size;
  const type = TYPES[extname(name).toLowerCase()] ?? "application/octet-stream";
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("range") ?? "");
  /** The bytes [start, end] as a web stream that stops quietly when the player drops the request (seeking). */
  const body = (start: number, end: number): ReadableStream<Uint8Array> => {
    let pos = start;
    const file = open(path, "r");
    return new ReadableStream({
      async pull(controller) {
        const fh = await file;
        const n = Math.min(256 * 1024, end + 1 - pos);
        if (n <= 0) {
          await fh.close();
          controller.close();
          return;
        }
        const { bytesRead, buffer } = await fh.read(new Uint8Array(n), 0, n, pos);
        pos += bytesRead;
        controller.enqueue(buffer.subarray(0, bytesRead));
      },
      async cancel() {
        await (await file).close();
      },
    });
  };
  if (!range) return new Response(body(0, size - 1), { headers: { "content-type": type, "content-length": String(size), "accept-ranges": "bytes" } });
  const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
  const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
  if (start > end || start >= size) return new Response(null, { status: 416, headers: { "content-range": `bytes */${size}` } });
  return new Response(body(start, end), {
    status: 206,
    headers: { "content-type": type, "content-length": String(end - start + 1), "content-range": `bytes ${start}-${end}/${size}`, "accept-ranges": "bytes" },
  });
}
