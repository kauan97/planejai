/**
 * "2026-12-27" in the reader's language ("dom, 27 dez"). Creating an Intl.DateTimeFormat costs far more than using it:
 * the calendar writes dozens of days per tap, so each format is created once (INP on slow phones, 27/12/2026).
 */
const formats = new Map<string, Intl.DateTimeFormat>();

export function formatDay(iso: string, locale: string, options: Intl.DateTimeFormatOptions): string {
  const key = `${locale}|${JSON.stringify(options)}`;
  let format = formats.get(key);
  if (!format) formats.set(key, (format = new Intl.DateTimeFormat(locale, { timeZone: "UTC", ...options })));
  return format.format(new Date(`${iso}T12:00:00Z`)).replace(/\./g, "");
}
