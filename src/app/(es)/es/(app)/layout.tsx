import type { ReactNode } from "react";
import { EsProvider } from "@/i18n/provider-es";
import { PrototypeShell } from "@/app/(pt)/(app)/_ui/PrototypeShell";

export default function PrototypeLayoutEs({ children }: { children: ReactNode }) {
  return (
    <EsProvider>
      <PrototypeShell lang="es">{children}</PrototypeShell>
    </EsProvider>
  );
}
