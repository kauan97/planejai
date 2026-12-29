"use client";

import { useState } from "react";
import s from "../prototipo.module.css";

/** The code as a button that copies it. Without clipboard access it asks to type it. */
export function CopyCoupon({ code }: { code: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setState("copied");
    } catch {
      setState("failed");
    }
  };
  return (
    <>
      <button type="button" className={s.homeCoupon} onClick={copy}>
        <span>
          <span className={s.srOnly}>Copiar o cupom </span>
          <strong>{code}</strong>
        </span>
        <span aria-hidden="true">{state === "copied" ? "Copiado" : "Copiar"}</span>
      </button>
      <span role="status" className={state === "failed" ? s.small : s.srOnly}>
        {state === "copied" && "Cupom copiado"}
        {state === "failed" && `Não deu para copiar: digite ${code} no carrinho.`}
      </span>
    </>
  );
}
