"use client";
import { useEffect, useState } from "react";

/** Moves the token from the #fragment to a POST: the server never sees it in a URL. */
export function RecoveryForm() {
  // null: not read yet. The effect can run twice (React dev): the second run finds the fragment already gone.
  const [token, setToken] = useState<string | null>(null);
  useEffect(() => {
    const t = new URLSearchParams(location.hash.slice(1)).get("t");
    if (t) history.replaceState(null, "", location.pathname);
    setToken((old) => old || t || "");
  }, []);
  if (token === null) return null;
  if (!token) return <p className="adm-msg" data-k="erro">Link incompleto. Gere outro no computador.</p>;
  return (
    <form method="post" action="/admin/acoes/recuperar">
      <input type="hidden" name="t" value={token} />
      <button className="adm-approve" type="submit">
        Entrar
      </button>
    </form>
  );
}
