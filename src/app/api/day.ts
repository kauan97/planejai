/**
 * The calendar day every daily counter in D1 is written under: Brasília (UTC−3, no DST since 2019), so "hoje" in the
 * admin panel is the tech lead's day and matches the day headers of Roteiros criados.
 */
const BRT_OFFSET_MS = 3 * 3_600_000;

export const brDay = (now = new Date(), daysBack = 0): string => new Date(now.getTime() - BRT_OFFSET_MS - daysBack * 86_400_000).toISOString().slice(0, 10);
