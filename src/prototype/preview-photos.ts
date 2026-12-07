/**
 * Photos used only by the destination preview in the form (06/12/2026, tech lead): a postcard can need a
 * different framing from the place's own photo (the preview card is tall; guide and place pages are 16:10).
 * Wikimedia Commons, copied to /fotos/previa as WebP (outside the folders data:photos:local cleans up), and
 * credited on /creditos next to the place photos.
 */
export type PreviewPhotoOverride = { url: string; width: number; height: number; author: string; license: string; page_url: string };

export const PREVIEW_PHOTO_OVERRIDES: Record<string, Record<string, PreviewPhotoOverride>> = {
  florianopolis: {
    // Portrait, the tower in the middle: fits the tall card (the night photo of the place was cut at the sides).
    "ponte-hercilio-luz": {
      url: "/fotos/previa/ponte-hercilio-luz-floripa21-33-960.webp",
      width: 960,
      height: 1200,
      author: "Yuripires95",
      license: "CC BY-SA 4.0",
      page_url: "https://commons.wikimedia.org/wiki/File:Floripa21-33.jpg",
    },
  },
};
