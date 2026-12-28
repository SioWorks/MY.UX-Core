import { describe, expect, test } from "vitest";
import {
  brightness,
  LONGEST,
  pointedAt,
  RING,
  type RoundBrain,
  roundOf,
  SIDE,
  TRACK,
  yields,
} from "../../src/parts/desk/round";
import { daysAgo } from "../../src/shared/when";

// THE DIAL'S SHAPE: every note its place on the ring, brain by brain; the longer note always the
// longer spoke, and one very long one makes no stubs of the rest; no two on each other, however many;
// and what a pointer stands at found again.

const brain = (name: string, words: number[]): RoundBrain => ({
  name,
  notes: words.map((w, i) => ({ path: `${name}/${i}`, words: w, changed: 0, outside: false })),
});
const HOMES: Record<string, RoundBrain[]> = {
  "a few": [
    brain("Garden", [1100, 840, 210, 0]),
    brain("House", [560, 380]),
    brain("Kitchen", [980]),
  ],
  "one note": [brain("Garden", [12])],
  "one brain far larger": [
    brain(
      "Notes",
      Array.from({ length: 900 }, (_, i) => (i * 137) % 5000),
    ),
    brain("Ideas", [4, 9]),
  ],
  "many brains": Array.from({ length: 14 }, (_, i) => brain(`Brain ${i}`, [100 * i, 50, 7000 * i])),
};
const full = (sectors: ReturnType<typeof roundOf>) =>
  sectors.reduce((n, s) => n + s.to - s.from, 0);

describe.each(Object.entries(HOMES))("%s", (_, brains) => {
  test.each([366, 184])("stands on the ring without one spoke on another, %i points wide", (px) => {
    for (const chosen of [null, brains[0]?.name ?? null]) {
      const sectors = roundOf(brains, px, chosen);
      expect(full(sectors)).toBeLessThanOrEqual(2 * Math.PI);
      let before = Number.NEGATIVE_INFINITY;
      for (const s of sectors) {
        expect(s.from).toBeGreaterThan(before);
        before = s.to;
        expect(s.spokes.length + s.left).toBe(brains.find((b) => b.name === s.brain)?.notes.length);
        const step = (s.to - s.from) / s.spokes.length;
        expect(s.wide).toBeLessThan(step * RING);
        if (s.left) expect((step * RING * px) / SIDE).toBeGreaterThanOrEqual(3.4 - 1e-9);
        for (const k of s.spokes) {
          expect(k.at).toBeGreaterThan(s.from);
          expect(k.at).toBeLessThan(s.to);
          expect(RING + k.far).toBeLessThanOrEqual(RING + LONGEST);
        }
      }
    }
  });
  test("a pointer finds each note, and each brain on the ring", () => {
    const sectors = roundOf(brains, 366);
    for (const s of sectors) {
      const middle = (s.from + s.to) / 2;
      expect(pointedAt(TRACK * Math.cos(middle), TRACK * Math.sin(middle), sectors)).toEqual({
        brain: s.brain,
      });
      for (const k of s.spokes) {
        const r = RING + k.far / 2;
        expect(pointedAt(r * Math.cos(k.at), r * Math.sin(k.at), sectors)).toEqual({
          note: k.note.path,
        });
      }
    }
    expect(pointedAt(0, 0, sectors)).toBeNull();
    expect(pointedAt(SIDE, 0, sectors)).toBeNull();
  });
});

test("a longer note is a longer spoke, and one log of thirty thousand words leaves the others theirs", () => {
  const spokes = roundOf([brain("Notes", [500, 800, 1700, 3000, 30_000, 600, 700])], 366)[0]
    ?.spokes;
  const far = (words: number) => spokes?.find((s) => s.note.words === words)?.far ?? 0;
  const sorted = [500, 600, 700, 800, 1700, 3000, 30_000].map(far);
  expect(sorted).toEqual([...sorted].sort((a, b) => a - b));
  expect(new Set(sorted).size).toBe(7);
  expect(far(500)).toBeGreaterThan(LONGEST / 2);
});

test("the brain chosen opens wide, the others draw together", () => {
  const brains = HOMES["a few"] ?? [];
  const wide = (chosen: string | null) =>
    roundOf(brains, 366, chosen).map((s) => Math.round((s.to - s.from) * 100));
  const [before, after] = [wide(null), wide("House")];
  expect(after[1]).toBeGreaterThan((before[1] ?? 0) * 1.5);
  expect(after[0]).toBeLessThan(before[0] ?? 0);
  // a brain without notes has no place there, and choosing it changes nothing
  expect(roundOf([...brains, brain("Empty", [])], 366, "Empty")).toEqual(roundOf(brains, 366));
  expect(roundOf([], 366)).toEqual([]);
});

test("the spokes beside the one pointed at make way, never past their neighbour", () => {
  for (const step of [0.01, 0.05, 0.4]) {
    expect(yields(0, step)).toBe(0);
    let before = step;
    for (let by = 1; by < 8; by++) {
      expect(yields(-by, step)).toBeCloseTo(-yields(by, step));
      expect(yields(by, step)).toBeLessThanOrEqual(before);
      before = yields(by, step);
    }
  }
});

test("days are counted by midnights, and a note grows fainter with them", () => {
  const now = new Date(2027, 2, 24, 0, 30).getTime();
  const hours = (n: number) => now - n * 60 * 60 * 1000;
  expect(daysAgo(hours(0.2), now)).toBe(0);
  expect(daysAgo(hours(1), now)).toBe(1);
  expect(daysAgo(hours(25), now)).toBe(2);
  // over the night the clocks change
  expect(daysAgo(new Date(2027, 2, 27, 12).getTime(), new Date(2027, 2, 29, 12).getTime())).toBe(2);
  // a clock that went back: never less than today
  expect(daysAgo(now + 1e9, now)).toBe(0);
  const all = [0, 1, 3, 9, 40].map(brightness);
  expect(all).toEqual([...all].sort((a, b) => b - a));
  expect(all.at(-1)).toBeGreaterThan(0.3);
});
