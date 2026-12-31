import { useEffect, useState } from "react";

// THE CLOCK, looked at every 15 seconds. Whoever asks says what of it they show, and is drawn anew
// only when that changes: the greeting three times a day, the bar's time once a minute.

const LOOK_MS = 15_000;

function useClock(said: (now: Date) => string): string {
  const [now, setNow] = useState(() => said(new Date()));
  useEffect(() => {
    const timer = setInterval(() => setNow(said(new Date())), LOOK_MS);
    return () => clearInterval(timer);
  }, [said]);
  return now;
}

const greetingAt = (now: Date): string => {
  const hour = now.getHours();
  if (hour < 5 || hour >= 18) return "Good evening";
  return hour < 12 ? "Good morning" : "Good afternoon";
};
const dayOf = (now: Date): string => now.toDateString();
const minuteOf = (now: Date): string => `${dayOf(now)} ${now.getHours()}:${now.getMinutes()}`;

/** Good morning, afternoon or evening, by the clock. */
export const useGreeting = (): string => useClock(greetingAt);
/** The day it is: another one after midnight. */
export const useDay = (): string => useClock(dayOf);
/** The minute it is. */
export const useMinute = (): string => useClock(minuteOf);
