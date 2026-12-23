import type { Words } from "./read";

// A LOG'S SHAPE, small: one mark for each slot, in order — as tall as its answer is long, a
// short one for a prompt still waiting for its answer, a dot for a slot not written. Every log
// is drawn on the same scale, so two logs can be told apart at a glance; a narrow list squeezes
// it rather than scrolling. Drawn in currentColor.

/** An answer this long, in words, fills the strip's height. */
const FULL = 1600;
const HEIGHT = 18;
/** At most this wide; a slot at most four points. */
const WIDE = 200;

export function Strip({ words }: { words: Words[] }) {
  const step = Math.min(4, WIDE / Math.max(1, words.length));
  const width = step * words.length;
  return (
    <svg
      className="logs-strip"
      width={width}
      height={HEIGHT}
      viewBox={`0 0 ${width} ${HEIGHT}`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {words.map(([prompt, answer], i) => {
        const x = i * step;
        if (!prompt && !answer)
          return (
            <circle
              key={x}
              cx={x + step / 2}
              cy={HEIGHT - 1.5}
              r={0.8}
              fill="currentColor"
              opacity={0.35}
            />
          );
        const h = answer ? Math.max(2, Math.min(1, answer / FULL) * (HEIGHT - 1)) : 3;
        return (
          <rect
            key={x}
            x={x + 0.5}
            y={HEIGHT - h}
            width={Math.max(1, step - 1.2)}
            height={h}
            rx={0.8}
            fill="currentColor"
            opacity={answer ? 0.9 : 0.4}
          />
        );
      })}
    </svg>
  );
}
