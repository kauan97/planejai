"use client";
/**
 * "Copiar e abrir no Instagram": the API cannot comment on other accounts' posts, and a reply typed in the app can tag
 * the person (the API cannot), so the tech lead pastes the draft there. Nothing is sent from here. `from` names a
 * textarea whose current (possibly edited) text is copied instead of `text`. Without clipboard access the link still
 * opens and the draft stays selectable.
 */
import { useState } from "react";

type Props = { href: string; text?: string; from?: string; label?: string; hint?: string };

export function CopyOpen({ href, text, from, label = "Copiar e abrir no Instagram", hint = "Copiado: cole no comentário do post." }: Props) {
  const [state, setState] = useState<"" | "ok" | "falhou">("");
  return (
    <>
      <a
        className="adm-approve"
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => {
          const el = from ? document.getElementById(from) : null;
          const value = el instanceof HTMLTextAreaElement ? el.value : (text ?? "");
          if (!navigator.clipboard) return setState("falhou");
          navigator.clipboard.writeText(value).then(
            () => setState("ok"),
            () => setState("falhou"),
          );
        }}
      >
        {label}
      </a>
      <span className="adm-meta" role="status">
        {state === "ok" ? hint : state === "falhou" ? "Não consegui copiar: selecione o texto acima e copie." : ""}
      </span>
    </>
  );
}
