import { describe, expect, test } from "vitest";
import { LINE, reach, waveOf } from "../../src/parts/logs/heights";

// A LOG AS A WAVE: more words reach further, nothing said is nothing drawn, no turn leaves the drawing,
// and the wave ends where the log does.

const numbers = (d: string) =>
  [...d.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])] as const);

describe("a turn", () => {
  test("nothing said reaches nowhere; one word is seen; more reach further, up to the edge", () => {
    expect(reach([0, 0])).toEqual({ down: 0, up: 0 });
    const ups = [1, 40, 400, 1200, 90_000].map((n) => reach([0, n]).up);
    expect(ups[0]).toBeGreaterThan(0.03);
    expect([...ups].sort((a, b) => a - b)).toEqual(ups);
    expect(ups.slice(-2)).toEqual([1, 1]);
    // the same words are the same height in every log; a question fills its side sooner
    expect(reach([200, 0]).down).toBeGreaterThan(reach([0, 200]).up);
  });
});

describe("a log", () => {
  test("no turn: no wave", () => {
    expect(waveOf([], 0)).toEqual({ up: "", down: "", end: 0 });
    expect(waveOf([[0, 0]], 0)).toEqual({ up: "", down: "", end: 0 });
  });

  test("answers above the line, questions under it, within the drawing, as far as it is written", () => {
    const words = Array.from({ length: 40 }, (_, i): [number, number] =>
      i < 10 ? [i * 300, 5000 - i * 500] : [0, 0],
    );
    const { up, down, end } = waveOf(words, 10);
    expect(end).toBe(25);
    for (const [x, y] of numbers(up)) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(25);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThan(LINE);
    }
    for (const [, y] of numbers(down)) {
      expect(y).toBeGreaterThan(LINE);
      expect(y).toBeLessThanOrEqual(100);
    }
    expect(waveOf([[1, 1]], 1).end).toBe(100);
  });
});
