import { Panel, usePart, type Year } from "@myux/kit";
import { type PointerEvent, useEffect, useMemo, useState } from "react";
import { some } from "./words";

/** A day as GitHub names it, at its noon, so that no clock moves it to another. */
const at = (day: string) => new Date(`${day}T12:00:00`);
const inWords = (day: string) =>
  at(day).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });

/** The person's year on GitHub: a mark for every day, a column for every week, the fuller the more was done. */
export function YearOf({ round }: { round: number }) {
  const { github: asked } = usePart();
  const [year, setYear] = useState<Year | null>(null);
  const [over, setOver] = useState<number | null>(null);
  useEffect(() => {
    void round;
    let gone = false;
    void asked?.year().then((r) => {
      if (!gone) setYear(r.ok ? r.value : null);
    });
    return () => {
      gone = true;
    };
  }, [asked, round]);
  const told = useMemo(() => {
    if (!year?.count) return null;
    const sums = Array<number>(7).fill(0);
    for (const { day, count } of year.days) {
      const weekday = at(day).getDay();
      sums[weekday] = (sums[weekday] ?? 0) + count;
    }
    const most = sums.indexOf(Math.max(...sums));
    const one = year.days.find(({ day }) => at(day).getDay() === most);
    // a month stands over the week its first day is in, where the one before leaves it the room
    const months: { week: number; name: string }[] = [];
    year.days.forEach(({ day }, i) => {
      const week = Math.floor(i / 7);
      if (day.endsWith("-01") && week - (months.at(-1)?.week ?? -9) > 2)
        months.push({ week, name: at(day).toLocaleDateString(undefined, { month: "short" }) });
    });
    return {
      months,
      most: one ? `Most on ${at(one.day).toLocaleDateString("en", { weekday: "long" })}s` : "",
    };
  }, [year]);
  if (!year || !told) return null;

  const day = over === null ? undefined : year.days[over];
  const look = (e: PointerEvent) => {
    const { i } = (e.target as HTMLElement).dataset;
    setOver(i === undefined ? null : Number(i));
  };
  return (
    <Panel className="github-year" aria-label="Your year">
      <h2 title="Commits, requests and what you looked at, as GitHub counts them, in all your repositories">
        <span>
          <b>{some(year.count, "contribution", "contributions")}</b> in the last twelve months
        </span>
        <small>{day ? `${inWords(day.day)}: ${day.count.toLocaleString()}` : told.most}</small>
      </h2>
      <div
        className="github-days"
        role="img"
        aria-label={`${some(year.count, "contribution", "contributions")} in the last twelve months. ${told.most}.`}
        onPointerOver={look}
        onPointerLeave={() => setOver(null)}
      >
        {year.days.map((d, i) => (
          <i key={d.day} className="github-day" data-i={i} data-level={d.level} />
        ))}
      </div>
      <div className="github-months" aria-hidden="true">
        {told.months.map((m) => (
          <span key={m.week} style={{ gridColumnStart: m.week + 1 }}>
            {m.name}
          </span>
        ))}
      </div>
    </Panel>
  );
}
