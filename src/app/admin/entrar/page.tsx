import { redirect } from "next/navigation";
import { loginPageSkips } from "@/admin/auth";
import { isLoggedIn, passwordLoginEnabled } from "@/admin/session";
import { PasskeyLogin } from "../Passkey";

export const dynamic = "force-dynamic";

const ERRORS: Record<string, string> = {
  "1": "Usuário ou senha errados.",
  bloqueado: "Muitas tentativas erradas. Tente de novo em 15 minutos.",
  config: "Falta configurar o admin: npm run admin:secrets (produção) ou -- --local (.dev.vars).",
  senha: "O login com senha está desligado: entre com Face ID.",
  link: "Link de recuperação inválido ou vencido. Gere outro.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  if (loginPageSkips(await isLoggedIn(), erro)) redirect("/admin");
  const message = erro ? ERRORS[erro] : undefined;
  // With a Face ID registered, production shows no password form (26/12/2026, src/admin/recovery.ts).
  const password = await passwordLoginEnabled();
  return (
    <main className="adm-main adm-login">
      <div className="adm-card">
        <h1 style={{ marginTop: 0, fontSize: "1.25rem" }}>Roteiro SC · admin</h1>
        {message && (
          <p className="adm-msg" data-k="erro" role="alert">
            {message}
          </p>
        )}
        <PasskeyLogin password={password} />
        {/* Outside the form: the Face ID button reads it too, with or without the password form. */}
        <label className="adm-remember">
          <input id="manter" type="checkbox" name="manter" value="1" form="senha-form" /> Mantenha-me conectado por 24 h
        </label>
        {password ? (
          <>
            <p className="adm-or">ou com a senha</p>
            <form id="senha-form" method="post" action="/admin/acoes/entrar">
              <div>
                <label htmlFor="usuario">Usuário</label>
                <input id="usuario" name="usuario" autoComplete="username" autoCapitalize="none" spellCheck={false} enterKeyHint="next" required />
              </div>
              <div>
                <label htmlFor="senha">Senha</label>
                <input id="senha" name="senha" type="password" autoComplete="current-password" enterKeyHint="go" required />
              </div>
              <button className="adm-secondary" type="submit">
                Entrar com a senha
              </button>
            </form>
          </>
        ) : (
          <p className="adm-sub">Sem o aparelho do Face ID? Gere um link de recuperação no seu computador.</p>
        )}
      </div>
    </main>
  );
}
