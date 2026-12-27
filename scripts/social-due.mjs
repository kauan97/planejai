/**
 * Cheap gate for .github/workflows/publicar-social.yml: approved posts whose publishAt has come, and stories of
 * published posts whose delay has passed, read without installing dependencies. The real check (Zod, Graph API) is
 * `npm run social -- publish`, which runs only when this prints something. Same rules as isDue, dueStories and dueTargets in
 * src/social/publish.ts.
 *
 * Also "<id> limpar" for a post out with every story resolved whose release copies are still there (mediaDone in
 * src/social/schema.ts), so `npm run social -- cleanup` runs.
 *
 *   node scripts/social-due.mjs   → "<id>", "<id> story <n>", "<id> youtube" or "<id> limpar" per line, nothing when there is nothing to do
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = "docs/marketing/posts";
const now = Date.now();
/** TARGET_RETRY_DAYS in src/social/schema.ts. */
const RETRY_MS = 7 * 86_400_000;
for (const kind of existsSync(root) ? readdirSync(root, { withFileTypes: true }) : []) {
  if (!kind.isDirectory()) continue;
  for (const dir of readdirSync(join(root, kind.name), { withFileTypes: true })) {
    const file = join(root, kind.name, dir.name, "post.json");
    if (!dir.isDirectory() || !existsSync(file)) continue;
    const post = JSON.parse(readFileSync(file, "utf8"));
    if (post.status === "aprovado" && Date.parse(post.publishAt) <= now) console.log(post.id);
    const targets = Object.entries(post.targets ?? {});
    if (post.status !== "pendente" && post.approvedAt && Date.parse(post.publishAt) <= now && (post.neutralVideo ? post.uploaded?.neutral : post.uploaded?.video)) {
      for (const [name, target] of targets) if (!target.status) console.log(`${post.id} ${name}`);
    }
    if (post.status === "publicado" && post.publishedAt) {
      (post.stories ?? []).forEach((st, i) => {
        const delay = (st.delayMinutes ?? 120) * 60_000;
        if (!st.status && st.url && Date.parse(post.publishedAt) + delay <= now) console.log(`${post.id} story ${i + 1}`);
      });
      const retryOver = now - Date.parse(post.publishedAt) >= RETRY_MS;
      const targetsDone = targets.every(([, t]) => t.status === "publicado" || (t.status === "erro" && retryOver));
      if (!post.mediaRemovedAt && (post.stories ?? []).every((st) => st.status) && targetsDone) console.log(`${post.id} limpar`);
    }
  }
}
