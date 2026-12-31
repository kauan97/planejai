import type { SiteErrors } from "@/admin/site-errors";
import { H2, Icon } from "../icons";
import { dayLabel, num } from "../labels";

const KIND: Record<string, string> = {
  tela: "Tela de erro",
  js: "Erro de código",
  promessa: "Erro de código",
  rede: "Falha de rede",
  arquivo: "Arquivo do site não carregou",
};

/** "es/roteiro" → "roteiro (espanhol)". */
const pageName = (page: string) => (page.startsWith("es/") ? `${page.slice(3)} (espanhol)` : page);

export function SiteErrorsCard({ data, period }: { data: SiteErrors | null; period: string }) {
  const others = data ? data.total - data.rows.reduce((sum, r) => sum + r.n, 0) : 0;
  return (
    <section className="adm-card" id="erros">
      <H2 icon="alert">
        Erros no navegador
        <span className="adm-h2-note">{period}</span>
      </H2>
      {!data ? (
        <p className="adm-empty">Não deu para ler os erros agora.</p>
      ) : !data.total ? (
        <p className="adm-empty">
          <Icon name="check" size={16} /> Nenhum erro registrado no período (registro a partir de 31/12/2026).
        </p>
      ) : (
        <>
          <p className="adm-meta">
            {num(data.total)} erro{data.total === 1 ? "" : "s"}
            {data.loads > 0 && ` em ${num(data.loads)} carregamento${data.loads === 1 ? "" : "s"} de página`} ·{" "}
            {data.screens ? `${num(data.screens)} vez${data.screens === 1 ? "" : "es"} a pessoa viu a tela de erro` : "ninguém viu a tela de erro"}
          </p>
          <ul className="adm-list-plain">
            {data.rows.map((r) => (
              <li key={`${r.kind}|${r.page}|${r.message}`}>
                <strong>
                  {num(r.n)}× {KIND[r.kind] ?? r.kind}
                </strong>{" "}
                em {pageName(r.page)}
                <br />
                <code style={{ overflowWrap: "anywhere", fontSize: ".85rem" }}>{r.message}</code>
                <br />
                <span className="adm-meta">
                  {num(r.phone)} no celular · {num(r.computer)} no computador · último em {dayLabel(r.last)}
                </span>
              </li>
            ))}
          </ul>
          {others > 0 && (
            <p className="adm-meta">
              Mais {num(others)} erro{others === 1 ? "" : "s"} fora desta lista.
            </p>
          )}
        </>
      )}
    </section>
  );
}
