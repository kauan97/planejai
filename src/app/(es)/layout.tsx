import type { Metadata } from "next";
import type { ReactNode } from "react";
import { RootDocument } from "../_root/RootDocument";
import { SITE } from "../site";

export { viewport } from "../_root/RootDocument";

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: {
    default: "Roteiro SC: tu viaje por Santa Catarina listo, a tu manera",
    template: "%s | Roteiro SC",
  },
  description: "Decinos quién va, cuántos días y cuánto querés gastar. Roteiro SC arma el viaje entero por Santa Catarina saliendo desde donde estás.",
  openGraph: { type: "website", locale: "es_AR", siteName: "Roteiro SC" },
  // Home Screen app (manifest.ts): the name under the icon on the iPhone.
  appleWebApp: { capable: true, title: "Roteiro SC", statusBarStyle: "default" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <RootDocument lang="es">{children}</RootDocument>;
}
