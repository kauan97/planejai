import { describe, expect, it } from "vitest";
import { approvedMail, itineraryLink, mayMail, receivedMail, sendMail } from "./email";
import { mailBlocker, mailFor, mailLabel, readMailForm } from "@/admin/business-mail";
import type { BusinessRow } from "@/admin/business";

const who = { nome: "Refúgio Chalés", tipo: "hospedagem", destino: "bombinhas", contato_nome: "Ana Souza", contato: "ana@exemplo.com" };
const okFetch = async () => ({ ok: true, status: 200 });

describe("e-mails of 'Cadastre seu negócio' (23/12/2026)", () => {
  it("sends to anyone only from the live site; elsewhere only to the allowlist", () => {
    expect(mayMail("ana@exemplo.com", "roteirosc.com.br", undefined)).toBe(true);
    expect(mayMail("ana@exemplo.com", "localhost:3000", undefined)).toBe(false);
    expect(mayMail("ana@exemplo.com", "planejai.workers.dev", "eu@teste.com")).toBe(false);
    expect(mayMail("Eu@Teste.com", "localhost:3000", "x@y.com, eu@teste.com")).toBe(true);
  });

  it("the outcome is a short code, never the provider's text", async () => {
    const env = { RESEND_API_KEY: "k" };
    const mail = receivedMail(who);
    expect(await sendMail(mail, env, "roteirosc.com.br", okFetch)).toBe("enviado");
    expect(await sendMail(mail, env, "roteirosc.com.br", async () => ({ ok: false, status: 429 }))).toBe("falhou:limite");
    expect(await sendMail(mail, env, "roteirosc.com.br", async () => Promise.reject(new Error("x")))).toBe("falhou:rede");
    expect(await sendMail(mail, {}, "roteirosc.com.br", okFetch)).toBe("falhou:sem-chave");
    expect(await sendMail(mail, env, "localhost:3000", okFetch)).toBe("bloqueado");
    expect(await sendMail({ ...mail, to: "(47) 99999-0000" }, env, "roteirosc.com.br", okFetch)).toBe("sem-email");
  });

  it("calls Resend with our sender and replies to contato@", async () => {
    let body: Record<string, unknown> = {};
    await sendMail(receivedMail(who), { RESEND_API_KEY: "k" }, "roteirosc.com.br", async (_u, init) => {
      body = JSON.parse(String(init.body));
      return { ok: true, status: 200 };
    });
    expect(body.reply_to).toBe("contato@roteirosc.com.br");
    expect(body.to).toEqual(["ana@exemplo.com"]);
    expect(String(body.from)).toContain("Roteiro SC");
    expect(body.attachments).toBeUndefined();
    await sendMail(approvedMail(who, "https://roteirosc.com.br/roteiro?x=1", { base64: "AAAA", filename: "roteiro-sc.jpg" }), { RESEND_API_KEY: "k" }, "roteirosc.com.br", async (_u, init) => {
      body = JSON.parse(String(init.body));
      return { ok: true, status: 200 };
    });
    expect(body.attachments).toEqual([{ filename: "roteiro-sc.jpg", content: "AAAA", content_id: "roteiro-print" }]);
  });

  it("the texts: first name, lodging priority said, no price, the link in the approval", () => {
    const r = receivedMail(who);
    expect(r.subject).toBe("Recebemos o cadastro de Refúgio Chalés");
    expect(r.text).toContain("Olá, Ana!");
    expect(r.text).toContain("aparece primeiro");
    expect(r.text).not.toMatch(/parceir/i);
    expect(receivedMail({ ...who, tipo: "restaurante" }).text).not.toContain("aparece primeiro");
    const link = itineraryLink("https://roteirosc.com.br/roteiro?destino=bombinhas&hosp=refugio-chales")!;
    expect(link).toContain("via=negocio");
    const a = approvedMail(who, link);
    expect(a.text).toContain(link);
    expect(a.html).toContain(`<a href="${link.replace(/&/g, "&amp;")}"`);
    expect(a.subject).toBe("Ana, Refúgio Chalés já está no Roteiro SC");
    // Personal shape (Gmail Principal): no emoji, no button, no hidden preheader.
    expect(a.html).not.toMatch(/display:none|display:inline-block/);
    expect(approvedMail({ ...who, contato_nome: null }, link).subject).toBe("Refúgio Chalés já está no Roteiro SC");
    expect(a.text).toContain("em Bombinhas");
    // Without a print, no broken image; with one, inline (cid) and sent as an attachment.
    expect(a.html).not.toContain("cid:");
    const withPrint = approvedMail(who, link, { base64: "AAAA", filename: "roteiro-sc.jpg" });
    expect(withPrint.html).toContain('src="cid:roteiro-print"');
    expect(receivedMail({ ...who, nome: "<b>x</b>" }).html).not.toContain("<b>x</b>");
  });

  it("only our own /roteiro is an itinerary link", () => {
    expect(itineraryLink("https://outro.com/roteiro?x=1")).toBeNull();
    expect(itineraryLink("https://roteirosc.com.br/destinos/bombinhas")).toBeNull();
    expect(itineraryLink("x")).toBeNull();
  });

  it("the approval e-mail waits for the place to be live, and never goes twice", () => {
    const row = { status: "aprovado", contato: "ana@exemplo.com", roteiro_link: null, email_recebido: "enviado", email_aprovado: null } as Pick<BusinessRow, "status" | "contato" | "roteiro_link" | "email_recebido" | "email_aprovado">;
    expect(mailBlocker(row, "aprovado")).toBe("sem-link");
    const live = { ...row, roteiro_link: "https://roteirosc.com.br/roteiro?destino=bombinhas&hosp=refugio-chales" };
    expect(mailBlocker(live, "aprovado")).toBeNull();
    expect(mailBlocker({ ...live, email_aprovado: "enviado" }, "aprovado")).toBe("ja-enviado");
    expect(mailBlocker({ ...live, status: "novo" }, "aprovado")).toBe("nao-aprovado");
    expect(mailBlocker({ ...live, contato: "(47) 99999-0000" }, "aprovado")).toBe("sem-email");
    expect(mailFor({ ...live, nome: "X", tipo: "bar", contato_nome: "Ana" } as BusinessRow, "aprovado")?.text).toContain("via=negocio");
    expect(mailLabel("falhou:limite", "aprovado", live)).toContain("limite");
    expect(mailLabel(null, "aprovado", row)).toBe("falta o negócio entrar no app");
    expect(readMailForm(Object.assign(new FormData(), {}))).toBeNull();
  });
});
