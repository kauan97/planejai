import type { Metadata } from "next";
import type { ReactNode } from "react";
import { EsProvider } from "@/i18n/provider-es";
import { PrototypeShell } from "@/app/(pt)/prototipo/_ui/PrototypeShell";

// Spanish version of the prototype (E1, 30/11/2026): same screens, noindex like the Portuguese one.
export const metadata: Metadata = {
  title: "Prototipo",
  robots: { index: false, follow: false, nocache: true },
};

export default function PrototypeLayoutEs({ children }: { children: ReactNode }) {
  return (
    <EsProvider>
      <PrototypeShell lang="es">{children}</PrototypeShell>
    </EsProvider>
  );
}
