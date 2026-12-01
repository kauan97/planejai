import type { Metadata } from "next";
import type { ReactNode } from "react";
import { RootDocument } from "../_root/RootDocument";

export { viewport } from "../_root/RootDocument";

export const metadata: Metadata = {
  metadataBase: new URL("https://planejai.com.br"),
  title: {
    default: "Planejaí: tu viaje listo, a tu manera",
    template: "%s | Planejaí",
  },
  description: "Decinos quién va, cuántos días y cuánto querés gastar. Planejaí arma el viaje entero saliendo desde donde estás.",
  openGraph: { type: "website", locale: "es_AR", siteName: "Planejaí" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <RootDocument lang="es">{children}</RootDocument>;
}
