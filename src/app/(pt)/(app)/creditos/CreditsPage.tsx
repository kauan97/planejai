import { LISTED_IDS, DESTINATIONS } from "@/data/destinations";
import type { Lang } from "@/i18n/lang";
import { uiOf } from "@/i18n/server";
import { loadDestination } from "@/prototype/data";
import { placeById } from "@/prototype/engine";
import { TICKET_SIGHTS } from "@/prototype/ticket-list";
import { TICKET_PHOTO_CREDITS } from "@/prototype/ticket-photos";
import { PREVIEW_PHOTO_OVERRIDES } from "@/prototype/preview-photos";
import s from "../toolStyles";

type Credit = { placeId: string; name: string; photo: { author: string; page_url: string; license: string } };

/**
 * Every source and every photo credit, in one page linked from the footer: the screens stay clean and the
 * licenses are respected (ODbL credit in the footer; CC BY/BY-SA photos credited here and one tap away on
 * each photo). Static: built from the runtime data of the listed destinations.
 */
export async function CreditsPage({ lang }: { lang: Lang }) {
  const C = uiOf(lang).credits;
  const groups = await Promise.all(
    LISTED_IDS.map(async (id) => {
      const data = await loadDestination(id);
      const photos = [...Object.entries(data.photos), ...Object.entries(PREVIEW_PHOTO_OVERRIDES[id] ?? {}).map(([placeId, photo]) => [`${placeId}-previa`, photo, placeId] as const)]
        .map(([key, photo, placeId = key]): Credit => ({ placeId: key, name: placeById(id, placeId)?.name ?? placeId, photo }))
        // The photos of the ticket cards on the home, credited under the sight's destination.
        .concat(TICKET_SIGHTS.flatMap((t) => (t.destino === id && TICKET_PHOTO_CREDITS[t.id] ? [{ placeId: `${t.id}-ingresso`, name: t.name, photo: TICKET_PHOTO_CREDITS[t.id]! }] : [])))
        .sort((a, b) => a.name.localeCompare(b.name, "pt"));
      return { id, name: DESTINATIONS[id].name, photos };
    }),
  );
  return (
    <article className={`${s.narrow} ${s.stackLg} ${s.creditsPage}`}>
      <header className={s.stackSm}>
        <h1 className={s.h2}>{C.title}</h1>
        <p className={s.muted}>{C.intro}</p>
      </header>
      <section className={s.stackSm}>
        <h2 className={s.h3}>{C.dataTitle}</h2>
        <ul className={s.creditsList}>
          <li>
            <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">
              {C.osm}
            </a>
          </li>
          <li>
            <a href="https://overturemaps.org" target="_blank" rel="noopener">
              {C.overture}
            </a>
          </li>
          <li>
            <a href="https://docs.foursquare.com/data-products/docs/fsq-places-open-source" target="_blank" rel="noopener">
              {C.foursquare}
            </a>
          </li>
          <li>
            <a href="https://openfreemap.org" target="_blank" rel="noopener">
              {C.tiles}
            </a>
          </li>
          <li>
            <a href="https://www.wikidata.org" target="_blank" rel="noopener">
              {C.wikidata}
            </a>
          </li>
          <li>
            <a href="https://power.larc.nasa.gov" target="_blank" rel="noopener">
              {C.climate}
            </a>
          </li>
          <li>{C.sunset}</li>
          <li>{C.places}</li>
        </ul>
        <p className={`${s.small} ${s.muted}`}>{C.prices}</p>
      </section>
      <section className={s.stackSm}>
        <h2 className={s.h3}>{C.photosTitle}</h2>
        <p className={`${s.small} ${s.muted}`}>{C.photosIntro}</p>
        {groups.map((g) => (
          <details key={g.id} className={s.creditsGroup}>
            <summary>
              {g.name} <span className={s.muted}>({g.photos.length})</span>
            </summary>
            {g.photos.length ? (
              <ul className={s.creditsList}>
                {g.photos.map(({ placeId, name, photo }) => (
                  <li key={placeId}>
                    {name}, {C.photoBy} {photo.author} ·{" "}
                    <a href={photo.page_url} target="_blank" rel="noopener noreferrer">
                      {photo.license}
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={s.muted}>{C.noPhotos}</p>
            )}
          </details>
        ))}
      </section>
    </article>
  );
}
