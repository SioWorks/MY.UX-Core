import { type KeyboardEvent, type MouseEvent, useMemo } from "react";
import { figure, type Words } from "./read";
import { RING, SIDE, type Spoke, shapeOf, slotAt } from "./spokes";

// THE DIAL, over the turns: the words of the session, in and out. In its middle the sums — or, at
// the turn pointed at, on the dial or in the list, its own numbers. A press goes there. What is
// typed into the box grows in it at once; a slot not written is a dot. With the keys: left and right
// go from turn to turn, Enter goes there.

const HALF = SIDE / 2;
const word = (n: number) => (n === 1 ? "word" : "words");

/** One spoke, from the ring outwards or inwards, its round ends within its length. */
function Line({ spoke, side, wide }: { spoke: Spoke; side: "in" | "out"; wide: number }) {
  const way = side === "out" ? 1 : -1;
  const [cos, sin] = [Math.cos(spoke.at), Math.sin(spoke.at)];
  const from = RING + way * (1 + wide / 2);
  const to = from + way * Math.max(0.1, spoke[side] - wide);
  return (
    <line
      className={side}
      x1={HALF + from * cos}
      y1={HALF + from * sin}
      x2={HALF + to * cos}
      y2={HALF + to * sin}
      strokeWidth={wide}
      pathLength={1}
    />
  );
}

export function Dial({
  words,
  numbers,
  at,
  onAt,
  onGo,
}: {
  words: Words[];
  /** The number of each slot's turn. */
  numbers: readonly number[];
  /** The turn pointed at. */
  at: number | null;
  onAt: (n: number | null) => void;
  onGo?: (n: number) => void;
}) {
  const { spokes, wide } = useMemo(() => shapeOf(words, numbers), [words, numbers]);
  const sum = (side: 0 | 1) => words.reduce((n, w) => n + w[side], 0);
  const [prompt, answer] = (at !== null && words[numbers.indexOf(at)]) || [sum(0), sum(1)];
  if (!sum(0) && !sum(1)) return null;

  /** The written turn under the pointer. */
  const under = (e: MouseEvent) => {
    const box = e.currentTarget.getBoundingClientRect();
    const slot = slotAt(
      ((e.clientX - box.left) / box.width) * SIDE - HALF,
      ((e.clientY - box.top) / box.height) * SIDE - HALF,
      words.length,
    );
    if (slot === null) return null;
    const [asked, answered] = words[slot - 1] ?? [0, 0];
    return asked || answered ? (numbers[slot - 1] ?? null) : null;
  };
  const said = words.flatMap(([a, b], i) => (a || b ? [numbers[i] ?? i + 1] : []));
  const last = said.at(-1) ?? 1;
  const keys = (e: KeyboardEvent) => {
    const from = at === null ? said.length - 1 : said.indexOf(at);
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    const next =
      e.key === "Home" ? said[0] : e.key === "End" ? last : step && said[from + (at ? step : 0)];
    if (next) onAt(next);
    else if (e.key === "Enter" && at !== null) onGo?.(at);
    else return;
    e.preventDefault();
  };
  return (
    <div
      className={`logs-dial${at === null ? "" : " at"}`}
      role="slider"
      tabIndex={0}
      aria-label="The words of each turn"
      aria-valuemin={said[0]}
      aria-valuemax={last}
      aria-valuenow={at ?? last}
      aria-valuetext={`${at === null ? "All turns" : `Turn ${at}`}: ${figure(prompt)} ${word(prompt)} in, ${figure(answer)} out`}
      onKeyDown={keys}
      onBlur={() => onAt(null)}
      onPointerMove={(e) => onAt(under(e))}
      onPointerLeave={() => onAt(null)}
      onClick={(e) => {
        const n = under(e);
        if (n !== null) onGo?.(n);
      }}
    >
      <svg viewBox={`0 0 ${SIDE} ${SIDE}`} aria-hidden="true">
        {spokes.map((s) =>
          s.in || s.out ? (
            <g
              key={s.n}
              className={s.n === at ? "lit" : undefined}
              style={{ animationDelay: `${Math.min(s.n, 40) * 14}ms` }}
            >
              {s.out > 0 && <Line spoke={s} side="out" wide={wide.out} />}
              {s.in > 0 && <Line spoke={s} side="in" wide={wide.in} />}
            </g>
          ) : (
            <circle
              key={s.n}
              cx={HALF + RING * Math.cos(s.at)}
              cy={HALF + RING * Math.sin(s.at)}
              r={1.4}
            />
          ),
        )}
        <g className="logs-dial-said">
          {at !== null && (
            <text className="turn" x={HALF} y={HALF - 19}>
              Turn {at}
            </text>
          )}
          <text className="sum" x={HALF} y={HALF + 2}>
            {figure(answer)}
          </text>
          <text className="name" x={HALF} y={HALF + 14}>
            out
          </text>
          <text className="less" x={HALF} y={HALF + 31}>
            {figure(prompt)} in
          </text>
        </g>
      </svg>
    </div>
  );
}
