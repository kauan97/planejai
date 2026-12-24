import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./admin.css";
import "./pedidos.css";
import "./jornada.css";

/** Admin root layout (docs/desenho-painel-admin.md): no site chrome, fonts, analytics or vitals beacon. */
export const metadata: Metadata = {
  title: "Admin | Roteiro SC",
  robots: { index: false, follow: false, nocache: true },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#ffffff" };

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
