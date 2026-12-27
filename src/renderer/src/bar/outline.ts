// THE BAR'S OUTLINE, in numbers alone: one frame, round at its ends, and what pours out of it — the
// dip that holds the place you are in, or an open menu. One line runs round both, so that a menu is
// the frame itself, come down, and never a card beside it.

/** The frame: where it begins — behind the middle of the round picture — how high it is, how round. */
export const FRAME = { left: 10, high: 60, round: 30 };
/** How the pour leaves the frame, and how round it ends. */
const NECK = 24;
const FOOT = 26;
/** The dip under the place you are in. */
export const DIP = { w: 92, h: 12 };

/** What pours out: its left edge, its width, how far down it comes. */
export type Pour = { x: number; w: number; h: number };

/** Where a pour this wide may stand in a bar this wide, wanted with its middle here: clear of the picture and of the round end. */
export function standAt(middle: number, w: number, wide: number): { x: number; w: number } {
  const from = FRAME.left + FRAME.round + NECK + (wide < 760 ? 0 : 30);
  const to = wide - FRAME.round - NECK - 4;
  const fits = Math.min(w, to - from);
  return { x: Math.max(from, Math.min(middle - fits / 2, to - fits)), w: fits };
}

const n = (value: number) => Math.round(value * 100) / 100;

/** The outline of the whole, for its ground; and of the pour alone, for its light. */
export function outline(end: number, pour: Pour): { body: string; light: string } {
  const { left, high, round: r } = FRAME;
  const right = Math.max(end, left + 2 * r);
  const [x1, x2] = [pour.x, pour.x + pour.w];
  // folded over it, the frame takes the pour back in before its end passes
  const past = x2 + NECK + r - right;
  const h = pour.h * Math.max(0, Math.min(1, 1 - past / 40));
  const start = `M${left + r},0 H${n(right - r)} A${r},${r} 0 0 1 ${n(right)},${r} A${r},${r} 0 0 1 ${n(right - r)},${high}`;
  const close = `H${left + r} A${r},${r} 0 0 1 ${left},${r} A${r},${r} 0 0 1 ${left + r},0Z`;
  if (h < 0.6) return { body: `${start} ${close}`, light: "" };
  const foot = Math.min(FOOT, h / 2, pour.w / 2);
  const neck = Math.min(NECK, h - foot, h * 0.62);
  const down = [
    `C${n(x2 + neck * 0.22)},${high} ${n(x2)},${n(high + neck * 0.33)} ${n(x2)},${n(high + neck)}`,
    `V${n(high + h - foot)}`,
    `Q${n(x2)},${n(high + h)} ${n(x2 - foot)},${n(high + h)}`,
    `H${n(x1 + foot)}`,
    `Q${n(x1)},${n(high + h)} ${n(x1)},${n(high + h - foot)}`,
    `V${n(high + neck)}`,
    `C${n(x1)},${n(high + neck * 0.33)} ${n(x1 - neck * 0.22)},${high} ${n(x1 - neck)},${high}`,
  ].join(" ");
  return {
    body: `${start} H${n(x2 + neck)} ${down} ${close}`,
    light: `M${n(x2 + neck)},${high} ${down}`,
  };
}

/** A number on a spring: it goes where it is wanted, a little past, and rests there. */
export class Spring {
  at: number;
  to: number;
  private speed = 0;
  constructor(
    value: number,
    private readonly pull: number,
    private readonly drag: number,
  ) {
    this.at = value;
    this.to = value;
  }
  rest(): void {
    this.at = this.to;
    this.speed = 0;
  }
  /** On by so many seconds; whether it still moves. */
  step(seconds: number): boolean {
    // small steps: a spring worked out in large ones flies off
    for (let left = seconds; left > 0; left -= 0.008) {
      const part = Math.min(left, 0.008);
      this.speed += ((this.to - this.at) * this.pull - this.speed * this.drag) * part;
      this.at += this.speed * part;
    }
    if (Math.abs(this.to - this.at) > 0.1 || Math.abs(this.speed) > 4) return true;
    this.rest();
    return false;
  }
}
