/**
 * Cheap gate for .github/workflows/publicar-social.yml: approved posts whose publishAt has come, and stories of
 * published posts whose delay has passed, read without installing dependencies. The real check (Zod, Graph API) is
 * `npm run social -- publish`, which runs only when this prints something. Same rules as isDue and dueStories in
 * src/social/publish.ts.
 *
 *   node scripts/social-due.mjs   → "<id>" or "<id> story <n>" per line, nothing when there is nothing to publish
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = "docs/marketing/posts";
const now = Date.now();
for (const kind of existsSync(root) ? readdirSync(root, { withFileTypes: true }) : []) {
  if (!kind.isDirectory()) continue;
  for (const dir of readdirSync(join(root, kind.name), { withFileTypes: true })) {
    const file = join(root, kind.name, dir.name, "post.json");
    if (!dir.isDirectory() || !existsSync(file)) continue;
    const post = JSON.parse(readFileSync(file, "utf8"));
    if (post.status === "aprovado" && Date.parse(post.publishAt) <= now) console.log(post.id);
    if (post.status === "publicado" && post.publishedAt) {
      (post.stories ?? []).forEach((st, i) => {
        const delay = (st.delayMinutes ?? 120) * 60_000;
        if (!st.status && st.url && Date.parse(post.publishedAt) + delay <= now) console.log(`${post.id} story ${i + 1}`);
      });
    }
  }
}
