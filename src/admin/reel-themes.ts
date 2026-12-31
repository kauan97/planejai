/**
 * Reel themes approved before production (tech lead, 25/12/2026, pedido #7). The Claude researches and suggests
 * themes (`npm run temas -- push <file.json>`), the tech lead approves, refuses or writes his own in /admin/temas, and
 * the 9h automation (docs/desenho-reels-automaticos.md) makes reels only from approved themes not used yet
 * (`npm run temas -- aprovados`, then `usar <id> <post>`). Table: migrations/0029_reel_themes.sql.
 */
import { z } from "zod";
import type { D1Db } from "./store";
import { sql } from "@/social/radar";

export const THEME_STATUSES = ["sugerido", "aprovado", "recusado", "usado"] as const;
export type ThemeStatus = (typeof THEME_STATUSES)[number];

export const THEME_LIMITS = { tema: 140, cidade: 40, formato: 60, porQue: 400, roteiro: 900, fontes: 1200, nota: 600 } as const;
/** Refused and used themes stay this long, so the Claude does not suggest them again. */
export const THEME_KEEP_DAYS = 120;

export type Theme = {
  id: number;
  slug: string;
  tema: string;
  cidade: string | null;
  formato: string | null;
  por_que: string | null;
  roteiro: string | null;
  fontes: string | null;
  origem: "claude" | "tech_lead";
  status: ThemeStatus;
  nota: string | null;
  post_id: string | null;
  created_at: string;
  decided_at: string | null;
  used_at: string | null;
};

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const text = (max: number) => z.string().trim().min(3).max(max);

/** One suggestion in the file the Claude pushes. Every theme says why now and where its facts come from. */
export const ThemeSuggestionSchema = z.object({
  slug: z.string().regex(SLUG).min(3).max(60),
  tema: text(THEME_LIMITS.tema),
  cidade: text(THEME_LIMITS.cidade),
  formato: text(THEME_LIMITS.formato),
  porQue: text(THEME_LIMITS.porQue),
  roteiro: text(THEME_LIMITS.roteiro),
  fontes: z
    .array(z.object({ label: z.string().trim().min(2).max(120), url: z.string().url().startsWith("https://") }))
    .min(1)
    .max(6),
});
export type ThemeSuggestion = z.infer<typeof ThemeSuggestionSchema>;
export const ThemeFileSchema = z.array(ThemeSuggestionSchema).min(1).max(12);

/** Sources travel as "label | url" lines (a TEXT column); the page turns them back into links. */
export const fontesText = (f: ThemeSuggestion["fontes"]) => f.map((s) => `${s.label.replace(/[|\n]/g, " ")} | ${s.url}`).join("\n");
export function parseFontes(text: string | null): { label: string; url: string | null }[] {
  return (text ?? "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [label, url] = l.split(" | ");
      return { label: label!.trim(), url: url && /^https:\/\//.test(url.trim()) ? url.trim() : null };
    });
}

/** INSERTs for `temas push`; a slug already there (any status) is skipped, so a theme is never suggested twice. */
export function suggestionsSql(list: ThemeSuggestion[], now: Date): string {
  const at = sql(now.toISOString());
  return list
    .map(
      (t) =>
        `INSERT OR IGNORE INTO reel_themes (slug, tema, cidade, formato, por_que, roteiro, fontes, origem, status, created_at) VALUES (${sql(t.slug)}, ${sql(t.tema)}, ${sql(t.cidade)}, ${sql(t.formato)}, ${sql(t.porQue)}, ${sql(t.roteiro)}, ${sql(fontesText(t.fontes))}, 'claude', 'sugerido', ${at});`,
    )
    .join("\n");
}

/** Old refused and used themes go; suggestions and approved ones stay until handled. */
export const pruneThemesSql = (now: Date) =>
  `DELETE FROM reel_themes WHERE status IN ('recusado', 'usado') AND COALESCE(used_at, decided_at, created_at) < ${sql(new Date(now.getTime() - THEME_KEEP_DAYS * 86_400_000).toISOString())};`;

export const APPROVED_SQL = "SELECT * FROM reel_themes WHERE status = 'aprovado' ORDER BY decided_at, id";
/** The stock the 9h reels draw from: approved and not used yet, plus suggestions still waiting for the tech lead. */
export const STOCK_SQL = "SELECT SUM(status = 'aprovado') AS aprovados, SUM(status = 'sugerido') AS sugeridos FROM reel_themes";
/** Every slug and theme on record, so the next suggestions do not repeat one. */
export const KNOWN_SQL = "SELECT slug, tema, status FROM reel_themes ORDER BY id";

export function useThemeSql(id: number, postId: string, now: Date): string {
  if (!SLUG.test(postId)) throw new Error("id do post inválido");
  return `UPDATE reel_themes SET status = 'usado', post_id = ${sql(postId)}, used_at = ${sql(now.toISOString())} WHERE id = ${id} AND status = 'aprovado';`;
}

export async function listThemes(db: D1Db): Promise<Theme[]> {
  return (await db.prepare("SELECT * FROM reel_themes ORDER BY CASE status WHEN 'sugerido' THEN 0 WHEN 'aprovado' THEN 1 WHEN 'usado' THEN 2 ELSE 3 END, COALESCE(used_at, decided_at, created_at) DESC, id DESC LIMIT 200").bind().all<Theme>()).results;
}

export async function pendingThemes(db: D1Db): Promise<{ n: number; latest: string | null }> {
  const r = await db.prepare("SELECT COUNT(*) AS n, MAX(created_at) AS latest FROM reel_themes WHERE status = 'sugerido'").bind().first<{ n: number; latest: string | null }>();
  return { n: r?.n ?? 0, latest: r?.latest ?? null };
}

export type ThemeForm =
  | { acao: "aprovar" | "recusar"; id: number; nota: string | null }
  | { acao: "novo"; tema: string; nota: string | null };

const clean = (v: FormDataEntryValue | null, max: number) => {
  const s = typeof v === "string" ? v.trim() : "";
  return s.length ? s.slice(0, max) : null;
};

export function readThemeForm(form: FormData): ThemeForm | null {
  const acao = form.get("acao");
  const nota = clean(form.get("nota"), THEME_LIMITS.nota);
  if (acao === "aprovar" || acao === "recusar") {
    const id = Number(form.get("id"));
    return Number.isInteger(id) && id > 0 ? { acao, id, nota } : null;
  }
  if (acao === "novo") {
    const tema = clean(form.get("tema"), THEME_LIMITS.tema);
    return tema && tema.length >= 3 ? { acao, tema, nota } : null;
  }
  return null;
}

/** Approve or refuse a suggestion still waiting; false when it was already decided. */
export async function decideTheme(db: D1Db, id: number, status: "aprovado" | "recusado", nota: string | null, now: Date): Promise<boolean> {
  const r = (await db
    .prepare("UPDATE reel_themes SET status = ?1, nota = ?2, decided_at = ?3 WHERE id = ?4 AND status = 'sugerido'")
    .bind(status, nota, now.toISOString(), id)
    .run()) as { meta?: { changes?: number } };
  return (r.meta?.changes ?? 0) > 0;
}

/** His own theme: approved as it is written; the Claude researches it when he makes the reel. */
export async function addOwnTheme(db: D1Db, tema: string, nota: string | null, now: Date): Promise<number> {
  const slug = `meu-${now.getTime().toString(36)}`;
  const at = now.toISOString();
  await db
    .prepare("INSERT INTO reel_themes (slug, tema, origem, status, nota, created_at, decided_at) VALUES (?1, ?2, 'tech_lead', 'aprovado', ?3, ?4, ?4)")
    .bind(slug, tema, nota, at)
    .run();
  const row = await db.prepare("SELECT id FROM reel_themes WHERE slug = ?1").bind(slug).first<{ id: number }>();
  return row?.id ?? 0;
}
