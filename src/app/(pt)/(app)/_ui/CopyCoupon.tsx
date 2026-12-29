"use client";

import { useState, type ReactNode } from "react";
import s from "../prototipo.module.css";

/**
 * The code as a button that copies it. Without clipboard access it asks to type it. With `icon` it is the main
 * action of the block (home): bigger, with the action in a dark pill. The icon comes from the caller, so the content
 * pages do not ship the icon set in their JS.
 */
export function CopyCoupon({ code, icon }: { code: string; icon?: ReactNode }) {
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
      <button type="button" className={icon ? `${s.homeCoupon} ${s.couponMain}` : s.homeCoupon} onClick={copy}>
        {icon}
        <span>
          <span className={s.srOnly}>Copiar o cupom </span>
          <strong>{code}</strong>
        </span>
        <span aria-hidden="true">{state === "copied" ? "Copiado" : icon ? "Copiar cupom" : "Copiar"}</span>
      </button>
      <span role="status" className={state === "failed" ? s.small : s.srOnly}>
        {state === "copied" && "Cupom copiado"}
        {state === "failed" && `Não deu para copiar: digite ${code} no carrinho.`}
      </span>
    </>
  );
}
