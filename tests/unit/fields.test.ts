import { describe, expect, test } from "vitest";
import { fieldsOf } from "../../src/parts/toolbox/fields";

// A FIELD FOR EVERY WEIGHT: the whole room filled, each surface as large as its thing weighs, none over
// another, and none a needle where it need not be.

const weights = [2107, 1837, 1232, 1074, 269, 238, 97, 69, 1];
const things = weights.map((weight, of) => ({ of, weight }));

describe("fields by weight", () => {
  for (const [w, h] of [
    [650, 370],
    [300, 146],
    [130, 700],
  ] as const) {
    const fields = fieldsOf(things, w, h);
    test(`${w} by ${h}: each as large as it weighs, inside the room`, () => {
      expect(fields.map((f) => f.of)).toEqual(things.map((t) => t.of));
      const all = weights.reduce((a, b) => a + b, 0);
      for (const f of fields) {
        expect((f.w * f.h) / (w * h)).toBeCloseTo((weights[f.of] ?? 0) / all, 6);
        expect(f.x).toBeGreaterThanOrEqual(-1e-6);
        expect(f.y).toBeGreaterThanOrEqual(-1e-6);
        expect(f.x + f.w).toBeLessThanOrEqual(w + 1e-6);
        expect(f.y + f.h).toBeLessThanOrEqual(h + 1e-6);
      }
    });

    test(`${w} by ${h}: none over another, the heavy ones near to squares`, () => {
      for (const [i, a] of fields.entries())
        for (const b of fields.slice(i + 1)) {
          const over =
            Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 1e-6 &&
            Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 1e-6;
          expect(over, `${a.of} and ${b.of}`).toBe(false);
        }
      for (const f of fields.slice(0, 4)) expect(Math.max(f.w / f.h, f.h / f.w)).toBeLessThan(3.5);
    });
  }

  test("what weighs nothing has none, and no room has none at all", () => {
    expect(fieldsOf([{ of: "a", weight: 0 }], 10, 10)).toEqual([]);
    expect(fieldsOf(things, 0, 10)).toEqual([]);
    expect(fieldsOf([], 10, 10)).toEqual([]);
    expect(fieldsOf([{ of: "a", weight: 3 }], 20, 10)).toEqual([
      { of: "a", x: 0, y: 0, w: 20, h: 10 },
    ]);
  });
});
