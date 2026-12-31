import { Panel, Pill, type ToldChange } from "@myux/kit";
import { type ReactNode, useLayoutEffect, useMemo, useRef, useState } from "react";
import { changedIn, type InTurn, SAID } from "./changed";
import { Dial } from "./Dial";
import { useInfo } from "./info";
import { folded, foldTurns, seen, way } from "./place";
import { lastWritten, parseLog, written } from "./read";

// THE TURNS, beside a log: how many of its slots are written; the session as a dial, its words in
// and out; each turn by its first words —
// those on screen shaded, the last written lit — and the empty slots after it as one hollow row.
// A press on its head folds the list away: the dial stays, and the links below have the room.

/** A prompt's first words, its marks taken off. */
export const firstWords = (text: string) =>
  text
    .split("\n")
    .find((l) => l.trim())
    ?.replace(/[*_`#>[\]]/g, "")
    .trim() ?? "";

function TurnsPanel({
  filled,
  slots,
  dial,
  children,
}: {
  filled: number;
  slots: number;
  dial: ReactNode;
  children: ReactNode;
}) {
  const away = folded.use();
  return (
    <Panel className={`logs-index${away ? " folded" : ""}`} aria-label="Turns" order={2}>
      <button
        type="button"
        className="logs-index-head"
        aria-expanded={!away}
        title={away ? "Show the turns" : "Fold the turns"}
        onClick={() => foldTurns(!away)}
      >
        <svg className="logs-index-fold" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="m6 9 6 6 6-6"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        Turns
        <Pill tone="ai">
          {filled} of {slots}
        </Pill>
      </button>
      {dial}
      {!away && children}
    </Panel>
  );
}

/** The empty slots after the last turn written: "12 – 40". */
export function Hollow({ from, to }: { from?: number; to?: number }) {
  if (from === undefined || to === undefined) return null;
  return (
    <div className="logs-ix hollow">
      <span className="n" />
      <span className="w">{from === to ? from : `${from} – ${to}`}</span>
    </div>
  );
}

/** A turn with something new in it since the log was last seen: its answer before its prompt. */
function ChangedDot({ in: { answer, prompt } }: { in: InTurn }) {
  const kind = answer ?? prompt;
  return (
    kind && (
      <span className={`logs-ix-changed ${kind}`}>
        <span className="mx-quiet">{SAID[kind]}</span>
      </span>
    )
  );
}

/** The log's turns, listed by their first words; a press goes there. */
export function LogTurns({
  path,
  text,
  changed,
}: {
  path: string;
  text: string;
  changed?: readonly ToldChange[];
}) {
  const info = useInfo(path, text);
  const turns = useMemo(() => parseLog(text).turns, [text]);
  const numbers = useMemo(() => turns.map((t) => t.n), [turns]);
  const on = seen.use();
  const to = way.use();
  const last = lastWritten(turns);
  const empty = turns.filter((t) => t.n > last).map((t) => t.n);
  /** The turn pointed at, on the dial or in the list: both light it. */
  const [at, setAt] = useState<number | null>(null);
  const list = useRef<HTMLDivElement>(null);
  // the last turn written is in view when the log is opened, and when a turn is added
  const away = folded.use();
  useLayoutEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [path, last, away]);
  return (
    <TurnsPanel
      filled={info.filled}
      slots={turns.length}
      dial={
        <Dial key={path} words={info.words} numbers={numbers} at={at} onAt={setAt} onGo={to?.go} />
      }
    >
      <div className="logs-index-list" ref={list}>
        {turns
          .filter((t) => t.n <= last)
          .map((t) => (
            <button
              type="button"
              key={t.n}
              className={`logs-ix${on.has(t.n) ? " seen" : ""}${t.n === at ? " at" : ""}`}
              aria-current={t.n === last ? "true" : undefined}
              disabled={!to}
              onClick={() => to?.go(t.n)}
              onPointerEnter={() => setAt(t.n)}
              onPointerLeave={() => setAt(null)}
              onFocus={() => setAt(t.n)}
              onBlur={() => setAt(null)}
            >
              <span className="n">{t.n}</span>
              <span className="w">{written(t) ? firstWords(t.prompt) || "—" : ""}</span>
              <ChangedDot in={changedIn(t, changed)} />
              {t.prompt && !t.answer && (
                <span className="logs-row-state now">
                  <span className="mx-quiet">no answer yet</span>
                </span>
              )}
            </button>
          ))}
        <Hollow from={empty[0]} to={empty.at(-1)} />
      </div>
    </TurnsPanel>
  );
}
