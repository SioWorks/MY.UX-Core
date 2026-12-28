import { daysAgo } from "@myux/kit";
import {
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useId,
  useMemo,
} from "react";
import {
  brightness,
  pointedAt,
  RING,
  type RoundBrain,
  roundOf,
  SIDE,
  TRACK,
  yields,
} from "./round";
import { brainStyle } from "./Spine";

// THE DESK AS A DIAL: every note a spoke, as long as it is written, bright when it was changed lately;
// a green dot at one changed outside. Its middle says what the tile puts there. A note is pressed and
// opens; a brain on the ring is pressed and opens wide; the middle pressed, all stand as before. With
// the keys: left and right go from note to note, Enter opens it, Esc lets go.

const HALF = SIDE / 2;
const degrees = (radians: number) => `rotate(${((radians * 180) / Math.PI).toFixed(3)}deg)`;
/** A name's place on the ring, its middle at three o'clock; below, it runs the other way, so that it is read upright. */
const NAME = [
  `M0,${-(TRACK - 4.2)} A${TRACK - 4.2},${TRACK - 4.2} 0 0 1 0,${TRACK - 4.2}`,
  `M0,${TRACK + 4.4} A${TRACK + 4.4},${TRACK + 4.4} 0 0 0 0,${-(TRACK + 4.4)}`,
];
/** How much of the ring a letter takes. */
const LETTER = 9.4;

export function Dial({
  brains,
  across,
  chosen,
  at,
  dark,
  names,
  said,
  children,
  onAt,
  onChoose,
  onOpen,
}: {
  brains: readonly RoundBrain[];
  /** How large it is drawn, in points. */
  across: number;
  /** The brain that is open wide. */
  chosen: string | null;
  /** The note pointed at. */
  at: string | null;
  dark: boolean;
  /** The brains' names stand on the ring. */
  names: boolean;
  /** What its middle says, in words, for a reader. */
  said: string;
  children: ReactNode;
  onAt: (path: string | null) => void;
  onChoose: (brain: string | null) => void;
  onOpen: (path: string) => void;
}) {
  const id = useId();
  const sectors = useMemo(() => roundOf(brains, across, chosen), [brains, across, chosen]);
  const now = Date.now();
  const all = sectors.flatMap((s) => s.spokes.map((k) => k.note.path));

  const under = (e: { currentTarget: Element; clientX: number; clientY: number }) => {
    const box = e.currentTarget.getBoundingClientRect();
    return pointedAt(
      ((e.clientX - box.left) / box.width) * SIDE - HALF,
      ((e.clientY - box.top) / box.height) * SIDE - HALF,
      sectors,
    );
  };
  /** It leans a little towards the pointer. */
  const lean = (e: PointerEvent<HTMLElement>, much = 9) => {
    const box = e.currentTarget.getBoundingClientRect();
    const { style } = e.currentTarget;
    style.setProperty(
      "--x",
      `${(((e.clientX - box.left) / box.width - 0.5) * much).toFixed(2)}deg`,
    );
    style.setProperty(
      "--y",
      `${((0.5 - (e.clientY - box.top) / box.height) * much).toFixed(2)}deg`,
    );
  };
  const keys = (e: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    const from = at === null ? -1 : all.indexOf(at);
    if (step) onAt(all[from < 0 ? 0 : (from + step + all.length) % all.length] ?? null);
    else if (e.key === "Enter" && at !== null) onOpen(at);
    else if (e.key === "Escape" && (at !== null || chosen !== null)) {
      onAt(null);
      onChoose(null);
    } else return;
    e.preventDefault();
  };

  return (
    <div
      className="desk-dial"
      role="slider"
      tabIndex={0}
      aria-label="The notes, brain by brain"
      aria-valuemin={1}
      aria-valuemax={Math.max(1, all.length)}
      aria-valuenow={at === null ? 1 : all.indexOf(at) + 1}
      aria-valuetext={said}
      onKeyDown={keys}
      onBlur={() => onAt(null)}
      onPointerMove={(e) => {
        lean(e);
        const there = under(e);
        onAt(there && "note" in there ? there.note : null);
      }}
      onPointerLeave={(e) => {
        e.currentTarget.style.setProperty("--x", "0deg");
        e.currentTarget.style.setProperty("--y", "0deg");
        onAt(null);
      }}
      onClick={(e) => {
        const there = under(e);
        if (there && "note" in there) onOpen(there.note);
        else onChoose(there && there.brain !== chosen ? there.brain : null);
      }}
    >
      <svg viewBox={`${-HALF} ${-HALF} ${SIDE} ${SIDE}`} aria-hidden="true">
        <defs>
          {NAME.map((d, i) => (
            <path key={d} id={`${id}${i}`} d={d} fill="none" />
          ))}
        </defs>
        {sectors.map((s) => {
          const [long, middle] = [(s.to - s.from) * TRACK, (s.from + s.to) / 2];
          const lit = s.spokes.findIndex((k) => k.note.path === at);
          const step = (s.to - s.from) / Math.max(1, s.spokes.length);
          const below = Math.sin(middle) > 0.12;
          return (
            <g
              key={s.brain}
              className={`desk-dial-brain${chosen !== null && chosen !== s.brain ? " off" : ""}`}
              data-brain={s.brain}
              style={brainStyle(s.brain, dark)}
            >
              <circle
                className="ring"
                r={TRACK}
                style={{
                  transform: degrees(s.from + 0.05),
                  strokeDasharray: `${Math.max(0.1, long - 0.1 * TRACK).toFixed(2)} 999`,
                }}
              />
              {names && (
                <g style={{ transform: degrees(middle) }}>
                  <text className={long > s.brain.length * LETTER + 8 ? undefined : "none"}>
                    <textPath href={`#${id}${below ? 1 : 0}`} startOffset="50%">
                      {s.brain}
                    </textPath>
                  </text>
                </g>
              )}
              {s.spokes.map((k, i) => (
                <g
                  key={k.note.path}
                  className={i === lit ? "spoke lit" : "spoke"}
                  style={
                    {
                      transform: degrees(k.at + (lit < 0 ? 0 : yields(i - lit, step))),
                      animationDelay: `${Math.min(i, 40) * 12}ms`,
                    } as CSSProperties
                  }
                >
                  <line
                    x1={RING}
                    x2={RING + k.far}
                    pathLength={1}
                    style={{
                      strokeWidth: i === lit ? s.wide + 3 : s.wide,
                      opacity: brightness(daysAgo(k.note.changed, now)),
                    }}
                  />
                  {k.note.outside && <circle className="outside" cx={RING + k.far + 11} r={4.2} />}
                </g>
              ))}
              {s.left > 0 && (
                <g style={{ transform: degrees(s.to - 0.01) }}>
                  {[0, 1, 2].map((n) => (
                    <circle key={n} className="more" cx={RING + 4 + n * 6} r={1.5} />
                  ))}
                </g>
              )}
            </g>
          );
        })}
        {sectors.length === 0 && <circle className="ring none" r={TRACK} />}
      </svg>
      <div className="desk-dial-said">{children}</div>
    </div>
  );
}
