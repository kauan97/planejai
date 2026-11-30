"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { listTrips } from "@/prototype/saved-trips";
import { useEffect, useState, type ReactNode } from "react";
import s from "../prototipo.module.css";

/** History back keeps the URL state (quiz answers, swaps). Without history, goes to the prototype home. */
export function BackButton({ icon }: { icon: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  if (pathname === "/prototipo") return null;
  return (
    <button
      type="button"
      className={s.iconBtn}
      aria-label="Voltar"
      onClick={() => (window.history.length > 1 ? router.back() : router.push("/prototipo", { transitionTypes: ["back"] }))}
    >
      {icon}
    </button>
  );
}

type Theme = "light" | "dark";
const KEY = "planejai-theme";
const THEME_COLOR: Record<Theme, string> = { light: "#f5f7f8", dark: "#0c1418" };

/** Light is the default; dark is an explicit choice, remembered on this device. */
export function ThemeToggle({ sun, moon }: { sun: ReactNode; moon: ReactNode }) {
  const [theme, setTheme] = useState<Theme | null>(null);

  useEffect(() => {
    setTheme(document.documentElement.dataset.theme === "dark" ? "dark" : "light");
  }, []);

  const toggle = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // Private mode: the choice lasts for this page only.
    }
    if (next === "dark") document.documentElement.dataset.theme = "dark";
    else delete document.documentElement.dataset.theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLOR[next]);
    setTheme(next);
  };

  const dark = theme === "dark";
  return (
    <button
      type="button"
      className={s.iconBtn}
      onClick={toggle}
      aria-label={dark ? "Usar tema claro" : "Usar tema escuro"}
      title={dark ? "Tema claro" : "Tema escuro"}
      // The saved theme is only known after hydration; avoid showing the wrong icon first.
      style={{ visibility: theme ? "visible" : "hidden" }}
    >
      {dark ? sun : moon}
    </button>
  );
}

/** "Minhas viagens" in the header, only once something is saved on this device. */
export function TripsLink({ icon }: { icon: ReactNode }) {
  const [count, setCount] = useState(0);
  const pathname = usePathname();
  useEffect(() => {
    const read = () => setCount(listTrips().length);
    read();
    window.addEventListener("storage", read);
    window.addEventListener("planejai:viagens", read);
    return () => {
      window.removeEventListener("storage", read);
      window.removeEventListener("planejai:viagens", read);
    };
  }, []);
  if (!count || pathname === "/prototipo/viagens") return null;
  return (
    <Link href="/prototipo/viagens" className={s.iconBtn} aria-label={`Minhas viagens (${count})`} title="Minhas viagens">
      {icon}
    </Link>
  );
}
