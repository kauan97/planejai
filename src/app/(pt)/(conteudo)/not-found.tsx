import Link from "next/link";
import { GUIDES_PATH } from "@/content/pages";
import s from "../(app)/prototipo.module.css";

/** A missing guide or city (old link, typo): offer the guides and the planner instead of a dead end. */
export default function NotFound() {
  return (
    <article className={`${s.guideNarrow} ${s.contentPage}`}>
      <h1 className={s.contentH1}>Página não encontrada</h1>
      <p>O endereço pode ter mudado ou ter um erro de digitação. Daqui você chega ao que procura:</p>
      <ul className={s.contentTips}>
        <li>
          <Link href={GUIDES_PATH}>Guias de viagem de Santa Catarina</Link>, por cidade
        </li>
        <li>
          <Link href="/">Montar um roteiro</Link>, grátis e sem cadastro
        </li>
      </ul>
    </article>
  );
}
