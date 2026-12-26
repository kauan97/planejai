import { describe, expect, it } from "vitest";
import { loadBell, openBellItem } from "./notifications";
import {
  addOwnTheme,
  APPROVED_SQL,
  decideTheme,
  listThemes,
  parseFontes,
  pendingThemes,
  pruneThemesSql,
  readThemeForm,
  suggestionsSql,
  ThemeFileSchema,
  useThemeSql,
  type ThemeSuggestion,
} from "./reel-themes";
import { testD1 } from "./test-d1";

const NOW = new Date("2026-12-26T01:00:00.000Z");
const suggestion = (o: Partial<ThemeSuggestion> = {}): ThemeSuggestion => ({
  slug: "pomerode-um-dia",
  tema: "Pomerode em um dia, saindo de Blumenau",
  cidade: "Pomerode",
  formato: "tour pelo mapa",
  porQue: "Férias de janeiro e o reel do Réveillon prometeu este tema.",
  roteiro: "Gancho: a cidade mais alemã do Brasil fica a 30 min de Blumenau. 4 paradas no mapa.",
  fontes: [{ label: "Prefeitura de Pomerode", url: "https://www.pomerode.sc.gov.br/" }],
  ...o,
});
const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};

describe("reel themes", () => {
  it("validates the suggestion file: sources over https, a clean slug", () => {
    expect(ThemeFileSchema.safeParse([suggestion()]).success).toBe(true);
    expect(ThemeFileSchema.safeParse([suggestion({ slug: "Pomerode Um Dia" })]).success).toBe(false);
    expect(ThemeFileSchema.safeParse([suggestion({ fontes: [] })]).success).toBe(false);
    expect(ThemeFileSchema.safeParse([suggestion({ fontes: [{ label: "x site", url: "http://x.com" }] })]).success).toBe(false);
  });

  it("stores suggestions once, lists them first and approves or refuses each only once", async () => {
    const db = testD1();
    db.sql.exec(suggestionsSql([suggestion(), suggestion({ slug: "bc-roda", tema: "Roda gigante de BC: vale a pena?" })], NOW));
    db.sql.exec(suggestionsSql([suggestion({ tema: "repetido" })], NOW));
    let list = await listThemes(db);
    expect(list.map((t) => t.tema)).toEqual(expect.arrayContaining(["Pomerode em um dia, saindo de Blumenau", "Roda gigante de BC: vale a pena?"]));
    expect(list).toHaveLength(2);
    expect(parseFontes(list[0]!.fontes)[0]).toEqual({ label: "Prefeitura de Pomerode", url: "https://www.pomerode.sc.gov.br/" });
    expect(await pendingThemes(db)).toMatchObject({ n: 2 });
    const pomerode = list.find((t) => t.slug === "pomerode-um-dia")!;
    expect(await decideTheme(db, pomerode.id, "aprovado", "foque em criança", NOW)).toBe(true);
    expect(await decideTheme(db, pomerode.id, "recusado", null, NOW)).toBe(false);
    const approved = db.sql.prepare(APPROVED_SQL).all() as { slug: string; nota: string }[];
    expect(approved).toEqual([expect.objectContaining({ slug: "pomerode-um-dia", nota: "foque em criança" })]);
    db.sql.exec(useThemeSql(pomerode.id, "video-22-pomerode", NOW));
    list = await listThemes(db);
    expect(list.find((t) => t.id === pomerode.id)).toMatchObject({ status: "usado", post_id: "video-22-pomerode" });
    expect(() => useThemeSql(1, "x'; DROP TABLE reel_themes; --", NOW)).toThrow();
  });

  it("saves his own theme already approved, and prunes old decided ones", async () => {
    const db = testD1();
    const id = await addOwnTheme(db, "Praias de água calma para criança", null, NOW);
    expect((await listThemes(db)).find((t) => t.id === id)).toMatchObject({ origem: "tech_lead", status: "aprovado" });
    db.sql.exec(suggestionsSql([suggestion()], new Date("2026-06-01T12:00:00Z")));
    const old = (await listThemes(db)).find((t) => t.slug === "pomerode-um-dia")!;
    await decideTheme(db, old.id, "recusado", null, new Date("2026-06-01T12:00:00Z"));
    db.sql.exec(pruneThemesSql(NOW));
    expect((await listThemes(db)).map((t) => t.id)).toEqual([id]);
  });

  it("reads the panel form", () => {
    expect(readThemeForm(form({ acao: "aprovar", id: "3", nota: "  ok  " }))).toEqual({ acao: "aprovar", id: 3, nota: "ok" });
    expect(readThemeForm(form({ acao: "recusar", id: "x" }))).toBeNull();
    expect(readThemeForm(form({ acao: "novo", tema: "ab" }))).toBeNull();
    expect(readThemeForm(form({ acao: "novo", tema: "Serra no inverno" }))).toEqual({ acao: "novo", tema: "Serra no inverno", nota: null });
  });

  it("keeps a to-do on the bell while themes or requests wait for him", async () => {
    const db = testD1();
    db.sql.exec(suggestionsSql([suggestion()], NOW));
    db.sql.exec(
      "INSERT INTO claude_requests (body, deploy, status, created_at, updated_at, ring_at, seen_at) VALUES ('Menu de temas', 1, 'preciso', '2026-12-26T00:30:00Z', '2026-12-26T00:46:00Z', '2026-12-26T00:46:00Z', '2026-12-26T01:00:00Z')",
    );
    const bell = await loadBell(db, NOW);
    expect(bell.find((i) => i.key === "tm")).toMatchObject({ kind: "tema", title: "1 tema de reel para aprovar" });
    expect(bell[0]).toMatchObject({ key: "pq", title: "Pedido #1: o Claude precisa de você" });
    expect(await openBellItem(db, "tm", NOW)).toBe("/admin/temas#sugeridos");
    expect(await openBellItem(db, "pq", NOW)).toBe("/admin/pedidos#precisa");
    // Still there after being opened: it leaves when he answers.
    expect((await loadBell(db, NOW)).some((i) => i.key === "pq")).toBe(true);
  });
});
