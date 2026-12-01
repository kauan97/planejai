import type { ReactNode } from "react";
import { PtProvider } from "@/i18n/provider-pt";
import { PrototypeShell } from "./_ui/PrototypeShell";

export default function PrototypeLayout({ children }: { children: ReactNode }) {
  return (
    <PtProvider>
      <PrototypeShell lang="pt">{children}</PrototypeShell>
    </PtProvider>
  );
}
