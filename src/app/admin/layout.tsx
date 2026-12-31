import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { AdminPending } from "./AdminPending";
import "./admin.css";
import "./pedidos.css";
import "./jornada.css";
import "./metricas.css";

/** Admin root layout (docs/desenho-painel-admin.md): no site chrome, fonts, analytics or vitals beacon. */
export const metadata: Metadata = {
  title: "Admin | Roteiro SC",
  robots: { index: false, follow: false, nocache: true },
  // Its own Home Screen app (24/12/2026), apart from the site's: icon src/app/admin/apple-icon.png.
  manifest: "/admin/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Admin SC", statusBarStyle: "default" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#ffffff" };

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <AdminPending />
        {children}
      </body>
    </html>
  );
}
