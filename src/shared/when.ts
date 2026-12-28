// WHEN SOMETHING CHANGED, as it is said on the deck: today by its hour, then by the day. Pure.

const DAY = 24 * 60 * 60 * 1000;
/** How many midnights lie between a moment and now. */
export function daysAgo(then: number, now: number): number {
  const midnight = (at: number) => new Date(at).setHours(0, 0, 0, 0);
  return Math.max(0, Math.round((midnight(now) - midnight(then)) / DAY));
}

const day = (at: number, form: Intl.DateTimeFormatOptions) =>
  new Date(at).toLocaleDateString(undefined, form);

/** "17:12", "yesterday", "Sat", "6 Dec"; `whole`, by itself: "today, 17:12", "Sat, 26 Dec". */
export function when(at: number, now: number, whole = false): string {
  const days = daysAgo(at, now);
  const hour = new Date(at).toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  if (days === 0) return whole ? `today, ${hour}` : hour;
  const date = { day: "numeric", month: "short" } as const;
  if (whole) return days === 1 ? `yesterday, ${hour}` : day(at, { weekday: "short", ...date });
  return days === 1 ? "yesterday" : day(at, days < 7 ? { weekday: "short" } : date);
}
