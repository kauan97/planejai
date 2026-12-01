"use client";

import type { ReactNode } from "react";
import { I18nBase } from "./context";
import { ui } from "./ui/es";

export function EsProvider({ children }: { children: ReactNode }) {
  return (
    <I18nBase lang="es" t={ui}>
      {children}
    </I18nBase>
  );
}
