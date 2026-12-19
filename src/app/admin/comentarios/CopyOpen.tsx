"use client";
/**
 * "Copiar e abrir no Instagram": the API cannot comment on other accounts' posts, so the tech lead pastes the draft
 * in the app. Without clipboard access the link still opens and the draft text stays selectable (user-select: all).
 */
import { useState } from "react";

export function CopyOpen({ text, href }: { text: string; href: string }) {
  const [state, setState] = useState<"" | "ok" | "falhou">("");
  return (
    <>
      <a
        className="adm-approve"
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => {
          if (!navigator.clipboard) return setState("falhou");
          navigator.clipboard.writeText(text).then(
            () => setState("ok"),
            () => setState("falhou"),
          );
        }}
      >
        Copiar e abrir no Instagram
      </a>
      <span className="adm-meta" role="status">
        {state === "ok" ? "Copiado: cole no comentário do post." : state === "falhou" ? "Não consegui copiar: toque no texto acima para selecionar." : ""}
      </span>
    </>
  );
}
