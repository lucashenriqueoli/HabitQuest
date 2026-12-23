/** Data de hoje (AAAA-MM-DD) no fuso informado. O relógio do aparelho não interfere. */
export const todayIn = (timeZone: string, now = new Date()): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);

export const weekdayOf = (date: string): number => new Date(`${date}T00:00:00Z`).getUTCDay();

const previousDay = (date: string): string => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
};

/** Dias seguidos com algo feito. Hoje ainda em branco não quebra a sequência. */
export function streak(doneDates: string[], today: string): number {
  const done = new Set(doneDates);
  let day = done.has(today) ? today : previousDay(today);
  let count = 0;
  while (done.has(day)) {
    count++;
    day = previousDay(day);
  }
  return count;
}
