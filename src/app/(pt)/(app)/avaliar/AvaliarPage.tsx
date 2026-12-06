import { ui as pt } from "@/i18n/ui/pt";
import { ui as es } from "@/i18n/ui/es";
import s from "../prototipo.module.css";
import { FeedbackBox } from "../roteiro/FeedbackBox";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/**
 * /avaliar (from the PDF): "Esse roteiro ajudou?" for whoever printed the itinerary. `r` = the itinerary's
 * short code (the server reads destination and days from it); without a valid code the form is not shown.
 */
export async function AvaliarPage({ lang, searchParams }: Props & { lang: "pt" | "es" }) {
  const F = (lang === "es" ? es : pt).feedback;
  const params = await searchParams;
  const raw = Array.isArray(params.r) ? params.r[0] : params.r;
  const code = raw && /^[0-9A-Za-z]{7,9}$/.test(raw) ? raw : undefined;
  return (
    <div className={`${s.narrow} ${s.stack}`}>
      <h1 className={s.h2}>{F.pageTitle}</h1>
      <p className={s.muted}>{F.pageLead}</p>
      {code ? <FeedbackBox via="pdf" code={code} /> : <p className={s.muted}>{F.failed}</p>}
    </div>
  );
}
