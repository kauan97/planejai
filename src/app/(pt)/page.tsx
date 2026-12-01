import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { absolute: "Planejaí: roteiro de viagem pronto para Florianópolis, Urubici e Bombinhas" },
  description:
    "Diga quem vai, quantos dias e quanto quer gastar: o Planejaí monta o roteiro dia a dia saindo da sua cidade, com transporte, onde ficar, o que fazer e quanto custa.",
  alternates: { canonical: "/" },
};

export default function HomePage() {
  return (
    <main>
      <p>
        Planeja<strong>í</strong>
      </p>
      <h1>Roteiro de viagem pronto para Florianópolis, Urubici e Bombinhas</h1>
      <p>Diga quem vai, quantos dias e quanto quer gastar. A gente monta a viagem inteira saindo de onde você está.</p>
    </main>
  );
}
