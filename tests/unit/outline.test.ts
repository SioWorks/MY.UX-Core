import { describe, expect, test } from "vitest";
import { DIP, FRAME, outline, Spring, standAt } from "../../src/renderer/src/bar/outline";

// The bar's outline in numbers: a menu always stands inside the bar it comes out of, one line runs
// round both, and a spring comes to rest where it is wanted.

/** The narrowest the bar becomes: the smallest window's 640 points, its frame taken off. */
const NARROWEST = 588;

describe("the bar's outline", () => {
  test("a menu stands under its place, and always inside the bar, clear of the picture", () => {
    for (let wide = NARROWEST; wide <= 2600; wide += 37)
      for (const wanted of [400, 460])
        for (let middle = 0; middle <= wide; middle += 41) {
          const { x, w } = standAt(middle, wanted, wide);
          expect(x).toBeGreaterThanOrEqual(FRAME.left + FRAME.round);
          expect(x + w).toBeLessThanOrEqual(wide - FRAME.round);
          expect(w).toBeGreaterThan(390);
        }
    // with room on both sides, right under it
    const { x, w } = standAt(700, 400, 1400);
    expect(x + w / 2).toBe(700);
  });

  test("the frame alone, with its dip, and with a menu: one closed line, and the pour's own light", () => {
    const alone = outline(1400, { x: 300, w: DIP.w, h: 0 });
    expect(alone.light).toBe("");
    for (const h of [DIP.h, 40, 320]) {
      const { body, light } = outline(1400, { x: 300, w: 400, h });
      expect(body.match(/M/g)).toHaveLength(1);
      expect(body.endsWith("Z")).toBe(true);
      expect(body).toContain(`V${FRAME.high + h - Math.min(26, h / 2)}`);
      // the light runs along the same line
      expect(body).toContain(light.slice(light.indexOf(" ") + 1));
      expect(`${body}${light}`).not.toMatch(/NaN|Infinity/);
    }
  });

  test("folded over a menu, the frame takes it back in before its end passes", () => {
    const pour = { x: 300, w: 92, h: 12 };
    expect(outline(300, pour).light).toBe("");
    expect(outline(300, pour).body).toBe(outline(300, { ...pour, h: 0 }).body);
    // never narrower than its own round ends
    expect(outline(0, pour).body).not.toContain("H-");
  });

  test("a spring comes to rest where it is wanted, however seldom it is drawn", () => {
    for (const seconds of [0.004, 0.016, 0.04]) {
      const spring = new Spring(0, 170, 21);
      spring.to = 500;
      let drawn = 0;
      let furthest = 0;
      while (spring.step(seconds) && drawn < 2000) {
        drawn += 1;
        furthest = Math.max(furthest, spring.at);
      }
      expect(spring.at).toBe(500);
      expect(drawn * seconds).toBeLessThan(1.2);
      expect(furthest).toBeLessThan(530);
    }
  });
});
