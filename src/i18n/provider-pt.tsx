"use client";

import type { ReactNode } from "react";
import { I18nBase } from "./context";
import { ui } from "./ui/pt";

export function PtProvider({ children }: { children: ReactNode }) {
  return (
    <I18nBase lang="pt" t={ui}>
      {children}
    </I18nBase>
  );
}
