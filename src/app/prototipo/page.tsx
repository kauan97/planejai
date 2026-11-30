import Link from "next/link";
import type { TripParams } from "@/prototype/params";
import { DEFAULTS, tripQuery } from "@/prototype/query";
import { HeroArt } from "./_ui/HeroArt";
import { Icon, type IconName } from "./_ui/Icon";
import { TellTrip } from "./_ui/TellTrip";
import s from "./prototipo.module.css";

const EXAMPLES: { title: string; detail: string; icon: IconName; trip: TripParams }[] = [
  {
    title: "Família em Bombinhas",
    detail: "4 dias · Conforto · janeiro",
    icon: "users",
    trip: { ...DEFAULTS, destino: "bombinhas", adultos: 2, criancas: [4], dias: 4, mes: 1, categoria: "conforto", de: "4106902", ritmo: "relaxed", evitar: ["rough_sea"] },
  },
  {
    title: "Casal em Floripa, primeira vez",
    detail: "3 dias · Econômico · março",
    icon: "sunset",
    trip: { ...DEFAULTS, dias: 3, mes: 3, categoria: "economico", de: "3550308", conhece: "first_time", lugares: ["beach_lively", "gastronomy"], noite: "sunset_drinks" },
  },
  {
    title: "Frio a dois em Urubici",
    detail: "3 dias · Conforto · julho",
    icon: "mountain",
    trip: { ...DEFAULTS, destino: "urubici", dias: 3, mes: 7, categoria: "conforto", de: "4314902", lugares: ["nature"], ocasiao: "honeymoon", ritmo: "relaxed" },
  },
];

const PROMISES = ["Sem cadastro", "Sai de onde você está", "PDF para levar offline"];

const STEPS: { icon: IconName; title: string; text: string }[] = [
  { icon: "users", title: "Conta sua viagem", text: "Do seu jeito: quem vai, quantos dias, quanto quer gastar e do que gosta." },
  { icon: "route", title: "Escolhe entre 3 viagens", text: "Cada uma com o motivo, o custo e como chegar." },
  { icon: "download", title: "Leva o roteiro", text: "Dia a dia com horários, mapa e plano B de chuva, em PDF." },
];

export default function PrototypeHome() {
  return (
    <div className={s.home}>
      <section className={s.hero}>
        <div className={`${s.stack} ${s.enter}`}>
          <span className={s.overline}>Florianópolis · Bombinhas · Urubici</span>
          <h1 className={s.display}>
            Diz quem vai e <span className={s.marker}>quanto quer gastar</span>. O resto, Planeja<span style={{ color: "var(--brand)" }}>í</span>.
          </h1>
          <p className={s.lead}>Um roteiro dia a dia, com chegada, hospedagem, passeios e orçamento, pronto em menos de dois minutos.</p>
          <div className={s.metaRow}>
            {PROMISES.map((p) => (
              <span key={p}>
                <Icon name="check" size={16} style={{ color: "var(--brand)" }} />
                {p}
              </span>
            ))}
          </div>
          <TellTrip nextIcon={<Icon name="chevronRight" size={18} className={s.nudge} />} micIcon={<Icon name="mic" size={20} />} />
        </div>
        <HeroArt />
      </section>

      <section className={s.steps} aria-label="Como funciona">
        {STEPS.map((step, i) => (
          <div key={step.title} className={`${s.step} ${s.enter}`} style={{ ["--i" as string]: i + 1 }}>
            <span className={s.tile}>
              <Icon name={step.icon} size={22} />
            </span>
            <strong>{step.title}</strong>
            <span className={`${s.muted} ${s.small}`}>{step.text}</span>
          </div>
        ))}
      </section>

      <section className={s.stack} aria-labelledby="exemplos">
        <h2 id="exemplos" className={`${s.h2} ${s.enter}`} style={{ ["--i" as string]: 4 }}>
          Ou abra um roteiro pronto
        </h2>
        <div className={s.exampleGrid}>
          {EXAMPLES.map((e, i) => (
            <Link
              key={e.title}
              href={`/prototipo/sugestoes?${tripQuery(e.trip)}`}
              className={`${s.cardLink} ${s.enter}`}
              style={{ ["--i" as string]: i + 5 }}
              transitionTypes={["forward"]}
            >
              <span className={s.tile}>
                <Icon name={e.icon} size={22} />
              </span>
              <span className={s.stackSm} style={{ gap: 2 }}>
                <strong>{e.title}</strong>
                <span className={`${s.muted} ${s.small}`}>{e.detail}</span>
              </span>
              <Icon name="chevronRight" size={18} className={s.chevron} />
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
