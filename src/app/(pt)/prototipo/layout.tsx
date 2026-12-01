import type { Metadata } from "next";
import type { ReactNode } from "react";
import { PtProvider } from "@/i18n/provider-pt";
import { PrototypeShell } from "./_ui/PrototypeShell";

// Prototype for UX validation: never indexed, never linked from public pages.
export const metadata: Metadata = {
  title: "Protótipo",
  robots: { index: false, follow: false, nocache: true },
};

export default function PrototypeLayout({ children }: { children: ReactNode }) {
  return (
    <PtProvider>
      <PrototypeShell lang="pt">{children}</PrototypeShell>
    </PtProvider>
  );
}
