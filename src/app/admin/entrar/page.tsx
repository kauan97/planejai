import { redirect } from "next/navigation";
import { isLoggedIn } from "@/admin/session";

export const dynamic = "force-dynamic";

const ERRORS: Record<string, string> = {
  "1": "Usuário ou senha errados.",
  bloqueado: "Muitas tentativas erradas. Tente de novo em 15 minutos.",
  config: "Falta configurar a senha: ADMIN_PASSWORD no .dev.vars (local) ou npm run admin:secrets (produção).",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  if (await isLoggedIn()) redirect("/admin");
  const { erro } = await searchParams;
  const message = erro ? ERRORS[erro] : undefined;
  return (
    <main className="adm-main adm-login">
      <div className="adm-card">
        <h1 style={{ marginTop: 0, fontSize: "1.25rem" }}>Roteiro SC · admin</h1>
        {message && (
          <p className="adm-msg" data-k="erro" role="alert">
            {message}
          </p>
        )}
        <form method="post" action="/admin/acoes/entrar">
          <div>
            <label htmlFor="usuario">Usuário</label>
            <input id="usuario" name="usuario" autoComplete="username" autoCapitalize="none" spellCheck={false} enterKeyHint="next" required />
          </div>
          <div>
            <label htmlFor="senha">Senha</label>
            <input id="senha" name="senha" type="password" autoComplete="current-password" enterKeyHint="go" required />
          </div>
          <button className="adm-approve" type="submit">
            Entrar
          </button>
        </form>
      </div>
    </main>
  );
}
