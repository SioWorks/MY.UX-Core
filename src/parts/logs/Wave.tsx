import type { CSSProperties } from "react";
import { LINE, reach, waveOf } from "./heights";
import type { LogInfo, Said } from "./read";

// A LOG AS A WAVE (heights.ts): one shape, where it is only to be known again; or a bar for each turn,
// where each can be pointed at and pressed. A slot not written is a dot.

export function Wave({ log: { words, filled } }: { log: LogInfo }) {
  const { up, down, end } = waveOf(words, filled);
  return (
    <svg className="logs-wave" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <path className="up" d={up} />
      <path className="down" d={down} />
      {end < 99 && <path className="rest" d={`M${end + 1},${LINE}H100`} />}
    </svg>
  );
}

export function Bars({
  log,
  at,
  onAt,
  onOpen,
}: {
  log: LogInfo;
  at: Said | null;
  onAt: (said: Said | null) => void;
  onOpen: (said: Said) => void;
}) {
  return (
    // the turns are named to a reader by the line under them; the keys open the log itself
    <div className="logs-bars" aria-hidden="true" onPointerLeave={() => onAt(null)}>
      {log.words.map((words, i) => {
        const said = log.said.find((s) => s.slot === i);
        const { up, down } = reach(words);
        return (
          <button
            key={i}
            type="button"
            tabIndex={-1}
            className={said ? (said === at ? "lit" : undefined) : "empty"}
            disabled={!said}
            style={{ "--up": up, "--down": down, "--i": i } as CSSProperties}
            onPointerEnter={() => onAt(said ?? null)}
            onClick={() => said && onOpen(said)}
          >
            <i />
            <s />
          </button>
        );
      })}
    </div>
  );
}
