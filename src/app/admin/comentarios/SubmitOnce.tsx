"use client";
/** A submit button that locks after the first tap: a slow phone must never send a reply twice. */
import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";

export function SubmitOnce({ children, busy, value }: { children: ReactNode; busy: string; value: string }) {
  const { pending } = useFormStatus();
  return (
    <button className="adm-approve" type="submit" name="acao" value={value} disabled={pending} aria-disabled={pending}>
      {pending ? busy : children}
    </button>
  );
}
