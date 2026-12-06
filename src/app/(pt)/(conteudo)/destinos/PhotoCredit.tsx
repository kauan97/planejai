import type { photoOf } from "@/prototype/engine";
import s from "../../(app)/prototipo.module.css";

/** The "i" on a photo: author and license (Commons) or author and Unsplash, one tap away (01/12/2026). */
export function PhotoCredit({ photo, name, thumb }: { photo: NonNullable<ReturnType<typeof photoOf>>; name: string; thumb: boolean }) {
  return (
    <details className={thumb ? `${s.photoInfo} ${s.photoInfoThumb}` : s.photoInfo} name="credito-foto">
                    <summary aria-label={`Crédito da foto: ${name}`}>i</summary>
                    {photo.source === "unsplash" ? (
                      <span>
                        Foto de{" "}
                        <a href={photo.author_url} target="_blank" rel="noopener noreferrer">
                          {photo.author}
                        </a>{" "}
                        no{" "}
                        <a href={photo.page_url} target="_blank" rel="noopener noreferrer">
                          Unsplash
                        </a>
                      </span>
                    ) : (
                      <span>
                        Foto: {photo.author} ·{" "}
                        <a href={photo.page_url} target="_blank" rel="noopener noreferrer">
                          {photo.license}
                        </a>
                      </span>
                    )}
    </details>
  );
}
