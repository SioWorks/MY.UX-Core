// THE DIAL'S SHAPE: every note a spoke on a ring, the brains side by side, the newest note of each
// first. A brain has room by how many notes it holds; the one chosen opens wide, the others draw
// together. A spoke's length is the root of its words, measured by the note in the middle of them
// all: one log of thirty thousand words does not make every other note a stub. Pure: `Dial.tsx`
// draws it, the checks measure it.

/** A note as the dial needs it. */
export type RoundNote = { path: string; words: number; changed: number; outside: boolean };
/** A brain and its notes, the newest first. */
export type RoundBrain = { name: string; notes: readonly RoundNote[] };

export type Spoke = {
  note: RoundNote;
  /** Where it stands, in radians, 0 at three o'clock. */
  at: number;
  /** How far it reaches from the ring. */
  far: number;
};
export type Sector = {
  brain: string;
  from: number;
  to: number;
  spokes: Spoke[];
  /** How wide its spokes are drawn. */
  wide: number;
  /** Its older notes, for which there is no room. */
  left: number;
};

/** The dial's side, where the spokes begin, the brains' ring, and the longest and the shortest spoke — in the drawing's own points. */
export const SIDE = 368;
export const RING = 92;
export const TRACK = 75;
export const LONGEST = 74;
const SHORTEST = 18;
/** Between two brains, in radians. */
const GAP = 0.13;
/** The least room for a spoke, in points on the screen; and the widest one, on the dial. */
const LEAST = 3.4;
const WIDEST = 9;
/** What the brain chosen gains, and the others give. */
const OPENED = 2.4;
const DRAWN = 0.62;
/** No brain is smaller than this share of the ring. */
const SMALLEST = 0.05;

const TURN = 2 * Math.PI;

/** Four times the note in the middle reaches this far; what is longer still draws near to 1. */
const FAR = 0.86;
/** How long each note is among these, 0 to 1: the longer note always the longer spoke. */
function lengthsBy(words: readonly number[]): (of: number) => number {
  const sorted = [...words].sort((a, b) => a - b);
  const full = 4 * Math.max(1, sorted[Math.floor(sorted.length / 2)] ?? 1);
  return (of) => {
    const by = Math.sqrt(of / full);
    return by <= 1 ? FAR * by : 1 - (1 - FAR) / by;
  };
}

/** The brains round the dial, `across` as many points on the screen. A brain without notes has no place on it. */
export function roundOf(
  brains: readonly RoundBrain[],
  across: number,
  chosen: string | null = null,
): Sector[] {
  const there = brains.filter((b) => b.notes.length);
  const all = there.reduce((n, b) => n + b.notes.length, 0);
  const opened = there.length > 1 && there.some((b) => b.name === chosen);
  const share = there.map(
    (b) =>
      Math.max(b.notes.length + 2, all * SMALLEST) *
      (opened ? (b.name === chosen ? OPENED : DRAWN) : 1),
  );
  const sum = share.reduce((n, s) => n + s, 0);
  const room = TURN - GAP * there.length;
  const long = lengthsBy(there.flatMap((b) => b.notes.map((n) => n.words)));
  const least = (LEAST * SIDE) / Math.max(1, across) / RING;
  let from = -Math.PI / 2 + GAP / 2;
  return there.map((b, i) => {
    const to = from + (room * (share[i] ?? 0)) / sum;
    const drawn = b.notes.slice(0, Math.max(1, Math.floor((to - from) / least)));
    const step = (to - from) / drawn.length;
    const start = from;
    from = to + GAP;
    return {
      brain: b.name,
      from: start,
      to,
      wide: Math.min(WIDEST, step * RING * 0.62),
      left: b.notes.length - drawn.length,
      spokes: drawn.map((note, j) => ({
        note,
        at: start + (j + 0.5) * step,
        far: SHORTEST + (LONGEST - SHORTEST) * long(note.words),
      })),
    };
  });
}

/** How far a spoke makes way for the one pointed at, `by` places from it, in radians. */
export function yields(by: number, step: number): number {
  if (!by) return 0;
  return Math.sign(by) * Math.min(step, 0.04) * Math.exp(1 - Math.abs(by));
}

/** What a point on the dial stands at, measured from its middle: a note, or a brain on the ring. */
export function pointedAt(
  x: number,
  y: number,
  sectors: readonly Sector[],
): { note: string } | { brain: string } | null {
  const far = Math.hypot(x, y);
  if (far < TRACK - 12 || far > RING + LONGEST + 18) return null;
  const round = (a: number) => (((a + Math.PI / 2) % TURN) + TURN) % TURN;
  const at = round(Math.atan2(y, x));
  const sector = sectors.find((s) => at >= round(s.from) - 0.03 && at <= round(s.to - 1e-9) + 0.03);
  if (!sector) return null;
  if (far < RING - 7) return { brain: sector.brain };
  const near = sector.spokes.reduce<Spoke | null>(
    (best, s) => (!best || Math.abs(round(s.at) - at) < Math.abs(round(best.at) - at) ? s : best),
    null,
  );
  return near && { note: near.note.path };
}

/** How bright a note is by the days since it changed: today in full, a month old faint. */
export function brightness(days: number): number {
  if (days < 1) return 1;
  if (days < 2) return 0.88;
  if (days < 7) return 0.7;
  return days < 14 ? 0.52 : 0.36;
}
