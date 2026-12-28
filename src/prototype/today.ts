/**
 * Today in the traveler's calendar, as YYYY-MM-DD. `toISOString()` alone gives the UTC day: after 21h in Brazil it is
 * already tomorrow, and "amanhã" was read one day late.
 */
export const localToday = (now = new Date()): string => new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())).toISOString().slice(0, 10);
