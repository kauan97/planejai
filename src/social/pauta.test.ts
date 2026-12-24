import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PAUTAS_DIR, PautaDaySchema } from "./pauta";

const src = { label: "Defesa Civil SC", url: "https://www.defesacivil.sc.gov.br/x", date: "2026-12-24" };
const cand = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  tema: `Tema ${id}`,
  gancho: "Você sabia?",
  porQueAgora: "Previsão de chuva",
  fatos: [{ texto: "Fato com fonte", fonte: src }],
  guia: "/destinos/florianopolis/dicas",
  nota: { decisao: 4, atualidade: 5, gancho: 3, variedade: 4, imagem: 3 },
  ...extra,
});

describe("pautas", () => {
  it("barra escolhida descartada, inexistente ou fora do dia", () => {
    const day = { dia: "2026-12-25", geradaEm: "2026-12-24T09:10:00-03:00", candidatas: [cand("chuva"), cand("fila"), cand("velha", { descartada: "parecida com o reel 16" })], reserva: "fila" };
    expect(PautaDaySchema.safeParse({ ...day, escolhidas: [{ slot: "2026-12-25T12:00:00-03:00", candidata: "chuva", post: "video-17-chuva" }] }).success).toBe(true);
    expect(PautaDaySchema.safeParse({ ...day, escolhidas: [{ slot: "2026-12-25T12:00:00-03:00", candidata: "velha", post: "video-17" }] }).success).toBe(false);
    expect(PautaDaySchema.safeParse({ ...day, escolhidas: [{ slot: "2026-12-26T12:00:00-03:00", candidata: "chuva", post: "video-17" }] }).success).toBe(false);
    expect(PautaDaySchema.safeParse({ ...day, reserva: "nada", escolhidas: [{ slot: "2026-12-25T12:00:00-03:00", candidata: "chuva", post: "v" }] }).success).toBe(false);
    expect(PautaDaySchema.safeParse({ ...day, candidatas: [cand("a", { fatos: [] }), cand("b")], escolhidas: [{ slot: "2026-12-25T12:00:00-03:00", candidata: "b", post: "v" }], reserva: "b" }).success).toBe(false);
  });

  it("todo arquivo de pautas do repositório é válido", () => {
    const files = existsSync(PAUTAS_DIR) ? readdirSync(PAUTAS_DIR).filter((f) => f.endsWith(".json")) : [];
    for (const f of files) {
      const parsed = PautaDaySchema.safeParse(JSON.parse(readFileSync(join(PAUTAS_DIR, f), "utf8")));
      expect(parsed.success, `${f}: ${parsed.error?.message}`).toBe(true);
      expect(f).toBe(`${parsed.data?.dia}.json`);
    }
  });
});
