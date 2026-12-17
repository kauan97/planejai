/**
 * Cheap gate for .github/workflows/publicar-social.yml: ids of approved posts whose publishAt has come, read
 * without installing dependencies. The real check (Zod, Graph API) is `npm run social -- publish`, which runs only
 * when this prints something. Same rule as isDue in src/social/publish.ts.
 *
 *   node scripts/social-due.mjs   → one post id per line, nothing when there is nothing to publish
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
  }
}
