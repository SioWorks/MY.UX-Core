import type { Words } from "./read";

// A LOG AS A WAVE: turn after turn, the answer up, the question down, as sound is drawn. Every log on
// one scale, so that two can be told apart at a glance. Pure: `Wave.tsx` draws it, the checks measure it.

/** An answer, and a question, this long in words fill their side; a longer one is no higher. */
const FULL: Words = [260, 1200];
/** The drawing is 100 by 100; answers stand on this line, questions hang under it. */
export const LINE = 69;
const GAP = 1.5;
/** One word is still to be seen. */
const LEAST = 0.05;

/** How far a turn reaches down and up, 0 to 1; nothing where nothing was said. */
export function reach([asked, answered]: Words): { down: number; up: number } {
  const of = (n: number, full: number) => n && Math.max(LEAST, Math.min(1, Math.sqrt(n / full)));
  return { down: of(asked, FULL[0]), up: of(answered, FULL[1]) };
}

const n = (value: number) => Math.round(value * 100) / 100;
/** From point to point without a corner. */
function smooth(points: readonly [number, number][]): string {
  return points
    .map(([x, y], i) => {
      const before = points[i - 1];
      if (!before) return `L${n(x)},${n(y)}`;
      const middle = n((before[0] + x) / 2);
      return `C${middle},${n(before[1])} ${middle},${n(y)} ${n(x)},${n(y)}`;
    })
    .join(" ");
}

/** The two halves of the wave, and where on the way through the log it ends, 0 to 100: after the last turn written, a slot left empty before it lying flat. */
export function waveOf(words: readonly Words[]): { up: string; down: string; end: number } {
  const slots = Math.max(1, words.length);
  const last = words.findLastIndex(([asked, answered]) => asked || answered) + 1;
  const end = (last / slots) * 100;
  const turns = words.slice(0, last).map((w, i) => ({ x: ((i + 0.5) / slots) * 100, ...reach(w) }));
  if (!turns.length) return { up: "", down: "", end: 0 };
  const [top, foot] = [LINE - GAP / 2, LINE + GAP / 2];
  const up = turns.map(({ x, up: r }): [number, number] => [x, top - r * (top - 2)]);
  const down = turns.map(({ x, down: r }): [number, number] => [x, foot + r * (98 - foot)]);
  const half = (points: [number, number][], base: number) =>
    `M0,${base} ${smooth([[0, base], ...points, [end, base]])} Z`;
  return { up: half(up, top), down: half(down, foot), end };
}
