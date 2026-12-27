import { listPasskeys } from "@/admin/passkey";
import { requireAdmin } from "@/admin/session";
import { AdminHeader } from "../AdminHeader";
import { H2 } from "../icons";
import { PasskeyRegister } from "../Passkey";

export const dynamic = "force-dynamic";

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "nunca");

/** Face ID on the admin (24/12/2026): the devices that log in without the password, and adding this one. */
export default async function Acesso({ searchParams }: { searchParams: Promise<{ cadastrado?: string; removido?: string; saiu?: string; recuperado?: string }> }) {
  const env = await requireAdmin();
  const q = await searchParams;
  const keys = env.DB ? await listPasskeys(env.DB) : [];
  return (
    <>
      <AdminHeader current="acesso" />
      <main className="adm-main">
        {q.cadastrado && (
          <p className="adm-msg" data-k="ok" role="status">
            Pronto: da próxima vez, entre com Face ID.
          </p>
        )}
        {q.removido && (
          <p className="adm-msg" data-k="ok" role="status">
            Aparelho removido. As sessões abertas nele também foram encerradas.
          </p>
        )}
        {q.recuperado && (
          <p className="adm-msg" data-k="ok" role="status">
            Acesso recuperado. Cadastre o Face ID deste aparelho e remova o que você perdeu.
          </p>
        )}
        {q.saiu && (
          <p className="adm-msg" data-k="ok" role="status">
            Pronto: só este aparelho continua conectado.
          </p>
        )}
        <section className="adm-card">
          <H2 icon="key">Entrar com Face ID</H2>
          <p className="adm-sub">
            Cadastre cada aparelho uma vez. A chave fica no aparelho (no iPhone, no Keychain do iCloud) e o site guarda só a parte pública. Com um Face ID
            cadastrado, o site não aceita senha: sem o aparelho, gere um link de recuperação no computador (npm run admin:recuperar).
          </p>
          <PasskeyRegister />
        </section>
        <section className="adm-card">
          <H2 icon="users">Aparelhos cadastrados</H2>
          {keys.length === 0 ? (
            <p className="adm-sub">Nenhum ainda.</p>
          ) : (
            <ul className="adm-keys">
              {keys.map((k) => (
                <li key={k.id}>
                  <div>
                    <strong>{k.name}</strong>
                    <small>
                      cadastrado em {when(k.created_at)} · último uso: {when(k.last_used_at)}
                    </small>
                  </div>
                  <form method="post" action="/admin/acoes/passkey/remover">
                    <input type="hidden" name="id" value={k.id} />
                    <button className="adm-btn adm-quiet" type="submit">
                      Remover
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="adm-card">
          <H2 icon="key">Sessões abertas</H2>
          <p className="adm-sub">Esqueceu o admin aberto em outro aparelho? Encerre todas as sessões, menos a deste.</p>
          <form method="post" action="/admin/acoes/sair-outros">
            <button className="adm-secondary" type="submit">
              Sair dos outros aparelhos
            </button>
          </form>
        </section>
      </main>
    </>
  );
}
