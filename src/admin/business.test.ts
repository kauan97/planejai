import { describe, expect, it } from "vitest";
import { addFeed } from "@/app/api/feed";
import { BUSINESS_INSERT, BUSINESS_PRUNE, BUSINESS_TODAY, BusinessForm, insertValues } from "@/app/api/negocio/business";
import { contactHref, countBusiness, decideBusiness, listBusiness, readBusinessForm } from "./business";
import { testD1 } from "./test-d1";

const form = BusinessForm.parse({
  tipo: "restaurante",
  nome: "Casa do Peixe",
  destino: "bombinhas",
  endereco: "Av. Leopoldo Zarling, Centro",
  cep: "88215000",
  numero: "s/n",
  contato_nome: "Ana",
  contato: "(47) 98888-1111",
  consentimento: true,
});

async function withOne(at = new Date("2026-12-21T12:00:00Z")) {
  const db = testD1();
  await db.prepare(BUSINESS_INSERT).bind(...insertValues(form, at)).run();
  return db;
}

describe("/admin/negocios on a real SQLite with every migration", () => {
  it("a new submission is listed and counted, with the contact", async () => {
    const db = await withOne();
    const [row] = await listBusiness(db, "novo");
    expect(row).toMatchObject({ id: 1, status: "novo", nome: "Casa do Peixe", contato: "(47) 98888-1111" });
    expect(await countBusiness(db)).toEqual({ novo: 1, aprovado: 0, recusado: 0 });
    expect((await db.prepare(BUSINESS_TODAY).bind("2026-12-21").first<{ n: number }>())!.n).toBe(1);
  });

  it("approving keeps the contact; refusing erases it at once (privacy page)", async () => {
    const db = await withOne();
    await decideBusiness(db, { id: 1, acao: "aprovar" }, new Date());
    expect((await listBusiness(db, "aprovado"))[0]!.contato).not.toBeNull();
    await decideBusiness(db, { id: 1, acao: "recusar" }, new Date());
    const [row] = await listBusiness(db, "recusado");
    expect(row).toMatchObject({ contato: null, contato_nome: null });
  });

  it("reopening only applies to approved ones", async () => {
    const db = await withOne();
    await decideBusiness(db, { id: 1, acao: "reabrir" }, new Date());
    expect(await countBusiness(db)).toEqual({ novo: 1, aprovado: 0, recusado: 0 });
    await decideBusiness(db, { id: 1, acao: "aprovar" }, new Date());
    await decideBusiness(db, { id: 1, acao: "reabrir" }, new Date());
    expect((await listBusiness(db, "novo"))[0]!.decided_at).toBeNull();
  });

  it("after 12 months the contact goes, the business stays", async () => {
    const db = await withOne(new Date("2024-01-01T00:00:00Z"));
    for (const sql of BUSINESS_PRUNE) await db.prepare(sql).bind().run();
    const [row] = await listBusiness(db, "novo");
    expect(row).toMatchObject({ nome: "Casa do Peixe", contato: null, contato_nome: null });
  });

  it("the panel form only accepts known actions", () => {
    const f = (id: string, acao: string) => {
      const d = new FormData();
      d.set("id", id);
      d.set("acao", acao);
      return d;
    };
    expect(readBusinessForm(f("3", "aprovar"))).toEqual({ id: 3, acao: "aprovar" });
    expect(readBusinessForm(f("3", "apagar"))).toBeNull();
    expect(readBusinessForm(f("x", "recusar"))).toBeNull();
  });

  it("the bell takes the new kind (migration 0013 rebuilt the CHECK)", async () => {
    const db = testD1();
    await addFeed(db, { kind: "negocio", dedupe: "negocio:1", title: "Negócio cadastrado · Casa do Peixe (Bombinhas)", href: "/admin/negocios" });
    expect((await db.prepare("SELECT kind FROM admin_feed").bind().first<{ kind: string }>())?.kind).toBe("negocio");
  });

  it("contact links: WhatsApp with the country code, or mailto", () => {
    expect(contactHref("(47) 98888-1111")).toBe("https://wa.me/5547988881111");
    expect(contactHref("ana@exemplo.com")).toBe("mailto:ana@exemplo.com");
  });
});
