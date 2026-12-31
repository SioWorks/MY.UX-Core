import { type ToldChange, tellChanges } from "@myux/kit";
import { useState } from "react";

// WHAT CHANGED OUTSIDE, over a note opened after it: how much was added, changed and deleted, the
// way from place to place, and away with it before its time. Nothing is to be confirmed: the marks
// in the text (editor/marks.ts) go when the note is left.

const sign = (d: string) => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d={d}
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
const UP = sign("m6 15 6-6 6 6");
const DOWN = sign("m6 9 6 6 6-6");
const AWAY = sign("M7 7l10 10M17 7 7 17");

export function ChangedBar({
  told,
  onShow,
  onHide,
}: {
  /** None: the whole note is new. */
  told: readonly ToldChange[];
  onShow: (line: number) => void;
  onHide: () => void;
}) {
  // opened, the note shows the first
  const [at, setAt] = useState(0);
  const go = (by: number) => {
    const next = (at + by + told.length) % told.length;
    setAt(next);
    const place = told[next];
    if (place) onShow(place.line);
  };
  return (
    <section className="desk-changed" aria-label="Changed outside">
      <b>{told.length ? "Changed outside" : "Created outside"}</b>
      {tellChanges(told).map(({ kind, words }) => (
        <span key={words} className={`desk-changed-count ${kind}`}>
          {words}
        </span>
      ))}
      <span className="desk-changed-do">
        {told.length > 1 && (
          <>
            <button
              type="button"
              className="desk-changed-button"
              aria-label="The change before"
              onClick={() => go(-1)}
            >
              {UP}
            </button>
            <button
              type="button"
              className="desk-changed-button"
              aria-label="The next change"
              onClick={() => go(1)}
            >
              {DOWN}
            </button>
          </>
        )}
        <button
          type="button"
          className="desk-changed-button"
          aria-label="Hide the marks"
          title="Hide the marks"
          onClick={onHide}
        >
          {AWAY}
        </button>
      </span>
    </section>
  );
}
