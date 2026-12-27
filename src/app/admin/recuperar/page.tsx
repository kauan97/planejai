import type { Metadata } from "next";
import { RecoveryForm } from "./RecoveryForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" };

/** The recovery link (src/admin/recovery.ts): the token comes in the #fragment, so it is never in a logged URL. */
export default function Recuperar() {
  return (
    <main className="adm-main adm-login">
      <div className="adm-card">
        <h1 style={{ marginTop: 0, fontSize: "1.25rem" }}>Recuperar o acesso</h1>
        <p className="adm-sub">O link vale uma vez, por 15 minutos. Depois de entrar, cadastre o Face ID deste aparelho.</p>
        <RecoveryForm />
      </div>
    </main>
  );
}
