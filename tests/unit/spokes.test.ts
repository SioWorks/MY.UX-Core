import { describe, expect, test } from "vitest";
import type { Words } from "../../src/parts/logs/read";
import { INMOST, LONGEST, RING, SIDE, shapeOf, slotAt } from "../../src/parts/logs/spokes";

// THE DIAL'S SHAPE: every slot its place on the ring; one scale for both sides, the longer always
// the longer; a word still to be seen, the middle free, two spokes never on each other; and the
// place a pointer stands at found again.

const EMPTY: Words = [0, 0];
const LOGS: Words[][] = [
  [[20, 262], [182, 492], [3, 458], [135, 0], ...Array<Words>(36).fill(EMPTY)],
  Array.from({ length: 50 }, (_, i): Words => [(i * 37) % 330, (i * 211) % 1600]),
  // longer asked than answered; a session far past its forty slots; one turn alone
  [[900, 12], [700, 4], ...Array<Words>(38).fill(EMPTY)],
  Array.from({ length: 140 }, (_, i): Words => [1 + (i % 400), 1 + ((i * 97) % 900)]),
  [[1, 1]],
];

describe("the spokes", () => {
  test("stay on the drawing, and leave the middle to its numbers", () => {
    for (const words of LOGS)
      for (const s of shapeOf(words).spokes) {
        expect(RING + s.out + 1).toBeLessThanOrEqual(SIDE / 2);
        expect(s.out).toBeLessThanOrEqual(LONGEST + 1e-9);
        expect(s.in).toBeLessThanOrEqual(INMOST + 1e-9);
      }
  });
  test("are one scale: more words, a longer spoke, asked or answered", () => {
    const { spokes, wide } = shapeOf([[100, 400], [400, 100], [25, 1600], ...(LOGS[0] ?? [])]);
    expect(spokes[0]?.out).toBeCloseTo(spokes[1]?.in ?? 0);
    expect(spokes[2]?.out).toBeCloseTo(2 * (spokes[0]?.out ?? 0));
    expect(wide.in).toBeLessThanOrEqual(wide.out);
  });
  test("show one word, and nothing where nothing was said", () => {
    const { spokes } = shapeOf([[1, 1600], [5, 0], EMPTY]);
    expect(spokes[0]?.in).toBeGreaterThan(1);
    expect(spokes[1]).toMatchObject({ out: 0 });
    expect(spokes[2]).toMatchObject({ in: 0, out: 0 });
  });
  test("carry their turns' own numbers, where one is missing too", () => {
    const words: Words[] = [[1, 1], EMPTY, [2, 2]];
    expect(shapeOf(words).spokes.map((s) => s.n)).toEqual([1, 2, 3]);
    expect(shapeOf(words, [1, 3, 4]).spokes.map((s) => s.n)).toEqual([1, 3, 4]);
  });
  test("have room between them, also where the prompts end", () => {
    for (const words of LOGS.slice(0, 3)) {
      const { spokes, wide } = shapeOf(words);
      const step = (spokes[1]?.at ?? 0) - (spokes[0]?.at ?? 0);
      const inmost = Math.max(...spokes.map((s) => s.in));
      expect(step * RING - wide.out).toBeGreaterThan(1);
      expect(step * (RING - inmost) - wide.in).toBeGreaterThan(0.5);
    }
  });
});

test("the slot a pointer stands at", () => {
  for (const words of LOGS)
    for (const { n, at } of shapeOf(words).spokes)
      for (const far of [RING - 12, RING, RING + 40])
        expect(slotAt(far * Math.cos(at), far * Math.sin(at), words.length)).toBe(n);
  // in the middle, outside, and in the gap at the top
  expect(slotAt(0, 0, 40)).toBeNull();
  expect(slotAt(SIDE, 0, 40)).toBeNull();
  expect(slotAt(0, -RING, 40)).toBeNull();
});
