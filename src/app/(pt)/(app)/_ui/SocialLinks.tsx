import { SOCIAL } from "@/app/site";
import s from "../prototipo.module.css";

/**
 * The official profiles, visible in the footers (05/12/2026): the same URLs as the Organization's `sameAs`, so
 * Google ties the site and the profiles to one brand. Server component, inline SVG (Lucide "youtube" and
 * "instagram", ISC); no sprite, so content pages ship only these two small icons.
 */
export function SocialLinks({ label }: { label: (network: string) => string }) {
  return (
    <span className={s.footerSocial}>
      {SOCIAL.map((p) => (
        <a key={p.url} href={p.url} target="_blank" rel="me noopener" aria-label={label(p.name)} title={label(p.name)}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden focusable="false">
            {p.name === "YouTube" ? (
              <>
                <path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17" />
                <path d="m10 15 5-3-5-3z" />
              </>
            ) : (
              <>
                <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
              </>
            )}
          </svg>
        </a>
      ))}
    </span>
  );
}
