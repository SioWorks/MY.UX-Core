import { Panel, Pill } from "@myux/kit";
import { type ReactNode, useLayoutEffect, useMemo, useRef } from "react";
import { useInfo } from "./info";
import { seen, way } from "./place";
import { lastWritten, parseLog, written } from "./read";

// THE TURNS, beside a log: how many of its slots are written, each turn by its first words —
// those on screen shaded, the last written lit — and the empty slots after it as one hollow row.

/** A prompt's first words, its marks taken off. */
export const firstWords = (text: string) =>
  text
    .split("\n")
    .find((l) => l.trim())
    ?.replace(/[*_`#>[\]]/g, "")
    .trim() ?? "";

export function TurnsPanel({
  filled,
  slots,
  children,
}: {
  filled: number;
  slots: number;
  children: ReactNode;
}) {
  return (
    <Panel className="logs-index" aria-label="Turns" order={2}>
      <div className="logs-index-head">
        Turns
        <Pill tone="ai">
          {filled} of {slots}
        </Pill>
      </div>
      {children}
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

/** The log's turns, listed by their first words; a press goes there. */
export function LogTurns({ path, text }: { path: string; text: string }) {
  const info = useInfo(path, text);
  const turns = useMemo(() => parseLog(text).turns, [text]);
  const on = seen.use();
  const to = way.use();
  const last = lastWritten(turns);
  const empty = turns.filter((t) => t.n > last).map((t) => t.n);
  const list = useRef<HTMLDivElement>(null);
  // the last turn written is in view when the log is opened, and when a turn is added
  useLayoutEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [path, last]);
  return (
    <TurnsPanel filled={info.filled} slots={turns.length}>
      <div className="logs-index-list" ref={list}>
        {turns
          .filter((t) => t.n <= last)
          .map((t) => (
            <button
              type="button"
              key={t.n}
              className={`logs-ix${on.has(t.n) ? " seen" : ""}`}
              aria-current={t.n === last ? "true" : undefined}
              disabled={!to}
              onClick={() => to?.go(t.n)}
            >
              <span className="n">{t.n}</span>
              <span className="w">{written(t) ? firstWords(t.prompt) || "—" : ""}</span>
              {t.prompt && !t.answer && (
                <span className="logs-row-state now">
                  <span className="mx-quiet">answer to come</span>
                </span>
              )}
            </button>
          ))}
        <Hollow from={empty[0]} to={empty.at(-1)} />
      </div>
    </TurnsPanel>
  );
}
