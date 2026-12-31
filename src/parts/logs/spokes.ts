import type { Words } from "./read";

// THE DIAL'S SHAPE: a session as a clock — a place on the ring for every slot of the log, from the
// top round; the answer's words a spoke outwards, the prompt's one inwards, both on one scale. A
// spoke's length is the root of its words: three words stay to be seen beside sixteen hundred,
// and the longest is still the longest. Pure: `Dial.tsx` draws it, the checks measure it.

/** The dial's side, the ring's radius, and the longest spoke outwards and inwards — inwards the middle stays free for its numbers — in the drawing's own points. */
export const SIDE = 244;
export const RING = 66;
export const LONGEST = 54;
export const INMOST = 30;
/** The gap at the top, where the session begins and ends, in radians. */
const GAP = 0.16;
/** The room between two spokes, and how thin one may get. */
const AIR = 1.6;
const THIN = 1.2;

export type Spoke = {
  /** Its turn's number. */
  n: number;
  /** Where it stands on the ring, in radians, 0 at three o'clock. */
  at: number;
  /** How far it reaches from the ring; 0 where nothing was said. */
  out: number;
  in: number;
};
export type Shape = { spokes: Spoke[]; wide: { out: number; in: number } };

const turnOf = (slots: number) => (2 * Math.PI - GAP) / Math.max(1, slots);

/** `numbers`: each slot's turn, where they are not simply counted on from 1 — a turn may be missing. */
export function shapeOf(words: readonly Words[], numbers?: readonly number[]): Shape {
  const step = turnOf(words.length);
  // one scale for both sides, as large as either side has room for
  const longest = (side: 0 | 1) => Math.sqrt(Math.max(1, ...words.map((w) => w[side])));
  const scale = Math.min(LONGEST / longest(1), INMOST / longest(0));
  const reach = (n: number) => Math.sqrt(n) * scale;
  const inmost = longest(0) * scale;
  // inwards the places draw together: a prompt's spoke is as wide as there is room where it ends
  const wide = {
    out: Math.max(THIN, Math.min(7, step * RING - AIR)),
    in: Math.max(THIN, Math.min(7, step * (RING - inmost) - AIR / 2)),
  };
  return {
    wide,
    spokes: words.map(([prompt, answer], i) => ({
      n: numbers?.[i] ?? i + 1,
      at: GAP / 2 + (i + 0.5) * step - Math.PI / 2,
      // never shorter than it is wide: a word is a dot, not nothing
      out: answer ? Math.max(wide.out, reach(answer)) : 0,
      in: prompt ? Math.max(wide.in, reach(prompt)) : 0,
    })),
  };
}

/** The slot a point stands at, measured from the middle; null away from the ring and in the gap. */
export function slotAt(x: number, y: number, slots: number): number | null {
  const far = Math.hypot(x, y);
  if (far < RING - INMOST - 4 || far > RING + LONGEST + 4) return null;
  const round = (Math.atan2(y, x) + Math.PI / 2 + 2 * Math.PI) % (2 * Math.PI);
  const n = Math.floor((round - GAP / 2) / turnOf(slots)) + 1;
  return n >= 1 && n <= slots ? n : null;
}
