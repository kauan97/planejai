import { redirect } from "next/navigation";
import { loginPageSkips } from "@/admin/auth";
import { isLoggedIn } from "@/admin/session";
import { PasskeyLogin } from "../Passkey";

export const dynamic = "force-dynamic";

const ERRORS: Record<string, string> = {
  "1": "Usuário ou senha errados.",
  bloqueado: "Muitas tentativas erradas. Tente de novo em 15 minutos.",
  config: "Falta configurar a senha: ADMIN_PASSWORD no .dev.vars (local) ou npm run admin:secrets (produção).",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  if (loginPageSkips(await isLoggedIn(), erro)) redirect("/admin");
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
        <PasskeyLogin />
        <form method="post" action="/admin/acoes/entrar">
          <div>
            <label htmlFor="usuario">Usuário</label>
            <input id="usuario" name="usuario" autoComplete="username" autoCapitalize="none" spellCheck={false} enterKeyHint="next" required />
          </div>
          <div>
            <label htmlFor="senha">Senha</label>
            <input id="senha" name="senha" type="password" autoComplete="current-password" enterKeyHint="go" required />
          </div>
          <label className="adm-remember">
            <input id="manter" type="checkbox" name="manter" value="1" /> Mantenha-me conectado por 24 h
          </label>
          {/* Secondary: with Face ID on this device, the button above is the way in (24/12/2026). */}
          <button className="adm-secondary" type="submit">
            Entrar com a senha
          </button>
        </form>
      </div>
    </main>
  );
}
