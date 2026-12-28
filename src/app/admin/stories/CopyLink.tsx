"use client";
/** Copies the counted link for the story's link sticker. Without clipboard access the link stays selectable above. */
import { useState } from "react";
import { Icon } from "../icons";

export function CopyLink({ link, title }: { link: string; title: string }) {
  const [state, setState] = useState<"" | "ok" | "falhou">("");
  const copy = () => {
    if (!navigator.clipboard) return setState("falhou");
    navigator.clipboard.writeText(link).then(
      () => setState("ok"),
      () => setState("falhou"),
    );
  };
  return (
    <>
      <button type="button" className="adm-secondary" onClick={copy} aria-label={`Copiar o link de ${title}`}>
        <Icon name="link" /> Copiar link
      </button>
      <span className="adm-meta" role="status">
        {state === "ok" ? "Copiado: cole na figurinha de link." : state === "falhou" ? "Não consegui copiar: selecione o link acima." : ""}
      </span>
    </>
  );
}
