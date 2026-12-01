/**
 * The small markdown subset content pages use, rendered to React on the server (no HTML strings, no
 * dependency): blank-line paragraphs, "- " lists, **bold** and [text](url). Internal links ("/…") use
 * next/link; external ones open in a new tab with noopener.
 */
import Link from "next/link";
import type { ReactNode } from "react";

const INLINE = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;

export function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(INLINE)) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1]) out.push(<strong key={m.index}>{m[1]}</strong>);
    else if (m[3]!.startsWith("/")) out.push(<Link key={m.index} href={m[3]!}>{m[2]}</Link>);
    else
      out.push(
        <a key={m.index} href={m[3]} target="_blank" rel="noopener">
          {m[2]}
        </a>,
      );
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function Markdown({ md }: { md: string }) {
  return md
    .trim()
    .split(/\n\s*\n/)
    .map((block, i) => {
      const lines = block.split("\n").map((l) => l.trim());
      if (lines.every((l) => l.startsWith("- ")))
        return (
          <ul key={i}>
            {lines.map((l, j) => (
              <li key={j}>{inline(l.slice(2))}</li>
            ))}
          </ul>
        );
      return <p key={i}>{inline(lines.join(" "))}</p>;
    });
}

/** Plain words of a markdown text (for the word count of the quality gate). */
export const plainText = (md: string) => md.replace(INLINE, (_, b, t) => b ?? t ?? "").replace(/^- /gm, "");
