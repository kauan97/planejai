import { when } from "@/admin/format";
import type { TimelineEntry } from "@/admin/timeline";
import { lineDiff, type Change } from "@/social/revision";

const WHO: Record<TimelineEntry["actor"], { name: string; initial: string }> = {
  voce: { name: "Você", initial: "K" },
  claude: { name: "Claude", initial: "C" },
  sistema: { name: "Publicador", initial: "⚙" },
};

const isVideo = (url: string) => /\.(mp4|mov)(\?|$)/i.test(url);

function MediaThumb({ url, label }: { url: string | null; label: string }) {
  if (!url) return <span className="adm-diff-none">{label}: nada</span>;
  if (!/^https:|^\//.test(url)) return <span className="adm-diff-none">{label}: {url}</span>;
  return (
    <a href={url} target="_blank" rel="noopener" className="adm-diff-media">
      {isVideo(url) ? <span className="adm-diff-video">▶ vídeo</span> : <img src={url} alt={label} loading="lazy" />}
      <span>{label}</span>
    </a>
  );
}

/** The before and after of one part: a line diff for text, side by side for media, "a → b" for values. */
function ChangeView({ c }: { c: Change }) {
  if (c.kind === "texto") {
    const lines = lineDiff(c.before ?? "", c.after ?? "").filter((l, i, all) => l.op !== "same" || all[i - 1]?.op !== "same" || all[i + 1]?.op !== "same");
    return (
      <div className="adm-diff">
        <p className="adm-diff-part">{c.part}</p>
        <pre className="adm-diff-text">
          {lines.map((l, i) => (
            <span key={i} data-op={l.op}>
              {l.op === "add" ? "+ " : l.op === "del" ? "− " : "  "}
              {l.text || " "}
              {"\n"}
            </span>
          ))}
        </pre>
      </div>
    );
  }
  if (c.kind === "midia") {
    return (
      <div className="adm-diff">
        <p className="adm-diff-part">{c.part}</p>
        <div className="adm-diff-pair">
          <MediaThumb url={c.before} label="Antes" />
          <MediaThumb url={c.after} label="Depois" />
        </div>
      </div>
    );
  }
  return (
    <div className="adm-diff">
      <p className="adm-diff-part">
        {c.part}: <s>{c.before ?? "nada"}</s> → <strong>{c.after ?? "nada"}</strong>
      </p>
    </div>
  );
}

function Entry({ e, highlight }: { e: TimelineEntry; highlight?: number }) {
  return (
    <li data-hl={highlight !== undefined && e.actor === "claude" && e.revision === highlight ? "true" : undefined}>
      <span className="adm-avatar" data-a={e.actor} aria-hidden>
        {WHO[e.actor].initial}
      </span>
      <div className="adm-tl-body">
        <p className="adm-tl-head">
          <strong>{e.title}</strong>
          <span className="adm-meta">
            {WHO[e.actor].name} · <time dateTime={e.at}>{when(e.at)}</time>
            {e.revision !== undefined && e.actor === "voce" && !e.title.includes("revisão") ? ` · sobre a revisão ${e.revision}` : ""}
          </span>
        </p>
        {e.chips?.length && !e.changes?.length ? (
          <p className="adm-chips">
            {e.chips.map((c) => (
              <span key={c} className="adm-chip">
                {c}
              </span>
            ))}
          </p>
        ) : null}
        {e.quote && <blockquote className="adm-quote">{e.quote}</blockquote>}
        {e.changes?.length ? (
          <div className="adm-diffs">
            {e.changes.map((c) => (
              <ChangeView key={c.part} c={c} />
            ))}
          </div>
        ) : null}
        {e.note && <p className="adm-meta">{e.note}</p>}
        {e.status && (
          <span className="adm-pill" data-tone={e.status.tone}>
            {e.status.label}
          </span>
        )}
        {e.link && (
          <a href={e.link.href} target="_blank" rel="noopener">
            {e.link.label}
          </a>
        )}
      </div>
    </li>
  );
}

/** Jira-like history, newest first: the latest entries open, the rest behind "Ver tudo". */
export function Timeline({ entries, highlight, open = 3 }: { entries: TimelineEntry[]; highlight?: number; open?: number }) {
  if (!entries.length) return <p className="adm-empty">Nada ainda.</p>;
  const first = entries.slice(0, open);
  const rest = entries.slice(open);
  return (
    <>
      <ol className="adm-timeline">
        {first.map((e) => (
          <Entry key={e.key} e={e} highlight={highlight} />
        ))}
      </ol>
      {rest.length > 0 && (
        <details className="adm-details">
          <summary>Ver tudo ({entries.length})</summary>
          <ol className="adm-timeline">
            {rest.map((e) => (
              <Entry key={e.key} e={e} highlight={highlight} />
            ))}
          </ol>
        </details>
      )}
    </>
  );
}
