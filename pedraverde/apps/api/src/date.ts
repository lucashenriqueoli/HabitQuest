/** Data de hoje (AAAA-MM-DD) no fuso informado. O relógio do aparelho não interfere. */
export const todayIn = (timeZone: string, now = new Date()): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);

export const weekdayOf = (date: string): number => new Date(`${date}T00:00:00Z`).getUTCDay();
