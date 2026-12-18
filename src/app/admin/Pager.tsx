import { Icon } from "./icons";
import { pageWindow } from "./pager";

/** Previous/next plus the page numbers. Renders nothing when everything fits in one page. */
export function Pager({ page, pages, href, label = "Páginas", total, size }: { page: number; pages: number; href: (p: number) => string; label?: string; total?: number; size?: number }) {
  if (pages <= 1) return null;
  return (
    <nav className="adm-pager" aria-label={label}>
      {total !== undefined && size !== undefined && (
        <p className="adm-pager-range">
          {(page - 1) * size + 1}–{Math.min(page * size, total)} de {total}
        </p>
      )}
      {page > 1 ? (
        <a className="adm-pager-step" href={href(page - 1)} rel="prev" aria-label="Página anterior">
          <Icon name="chevronLeft" />
          <span>Anterior</span>
        </a>
      ) : (
        <span className="adm-pager-step" aria-hidden="true" data-off>
          <Icon name="chevronLeft" />
          <span>Anterior</span>
        </span>
      )}
      <ol>
        {pageWindow(page, pages).map((p, i) =>
          p === "…" ? (
            <li key={`gap${i}`} aria-hidden="true" className="adm-pager-gap">
              …
            </li>
          ) : (
            <li key={p} data-near={Math.abs(p - page) === 1 && p !== 1 && p !== pages ? "" : undefined}>
              <a href={href(p)} aria-current={p === page ? "page" : undefined} aria-label={`Página ${p} de ${pages}`}>
                {p}
              </a>
            </li>
          ),
        )}
      </ol>
      {page < pages ? (
        <a className="adm-pager-step" href={href(page + 1)} rel="next" aria-label="Próxima página">
          <span>Próxima</span>
          <Icon name="chevronRight" />
        </a>
      ) : (
        <span className="adm-pager-step" aria-hidden="true" data-off>
          <span>Próxima</span>
          <Icon name="chevronRight" />
        </span>
      )}
    </nav>
  );
}
