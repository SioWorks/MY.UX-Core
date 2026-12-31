import { describe, expect, it } from "vitest";
import { awayFromMeanings, colourOfName, contrast, mix, paletteFrom } from "../../src/kit/ladder";
import { PALETTES } from "../../src/kit/palettes";

// THE LADDER, measured: a palette built from any hue — Auto's, from a picture —
// reads as well as the five in palettes/, light and dark, every pairing.

const GROUNDS = ["ground", "frame", "card", "nest", "raised"] as const;
const INKS = ["ink", "text", "dim", "faint", "accentText", "good", "now", "needs"] as const;

describe("a palette from any hue", () => {
  for (let hue = 0; hue < 360; hue += 15) {
    it(`reads at ${hue}°, light and dark`, () => {
      const p = paletteFrom(hue);
      for (const mode of ["light", "dark"] as const) {
        const t = p[mode];
        for (const g of GROUNDS) {
          for (const ink of INKS) {
            expect(contrast(t[ink], t[g]), `${mode} ${ink} on ${g}`).toBeGreaterThanOrEqual(4.5);
          }
        }
        for (const m of ["good", "now", "needs", "accentText"] as const) {
          for (const base of ["card", "nest"] as const) {
            expect(
              contrast(t[m], mix(t[m], t[base], 0.14)),
              `${mode} ${m} tint`,
            ).toBeGreaterThanOrEqual(4.5);
          }
        }
        expect(contrast(t.pillInk, t.pill)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(t.accentInk, t.accent)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(t.accentInk, t.accent2)).toBeGreaterThanOrEqual(4.5);
      }
    });
  }

  it("is built once for a hue: the bar asks for it at every drawing", () => {
    expect(paletteFrom(205)).toBe(paletteFrom(205));
    expect(paletteFrom(205)).not.toBe(paletteFrom(215));
  });

  it("has the same roles as the palettes in their files, and their meanings", () => {
    const p = paletteFrom(200);
    const iris = PALETTES[0];
    if (!iris) throw new Error("no palettes");
    expect(Object.keys(p.light).sort()).toEqual(Object.keys(iris.light).sort());
    expect([p.dark.good, p.dark.now, p.dark.needs]).toEqual([
      iris.dark.good,
      iris.dark.now,
      iris.dark.needs,
    ]);
  });

  it("turns a hue away from a meaning's, so the palette's colour never reads as done, waiting or needs you", () => {
    expect(awayFromMeanings(150)).toBe(132);
    expect(awayFromMeanings(160)).toBe(172);
    expect(awayFromMeanings(60)).toBe(50);
    expect(awayFromMeanings(25)).toBe(44);
    expect(awayFromMeanings(290)).toBe(290);
  });
});

describe("a name's own colour — a brain's", () => {
  const names = [
    "Sessions",
    "Work",
    "Ideas",
    "Rules",
    "Trading",
    "Winter wheat",
    "日記",
    "a",
    "Ä long name of a brain",
  ];
  it("is the same for the same name, and white writing reads on its fill, light and dark", () => {
    for (const name of names) {
      const c = colourOfName(name);
      expect(colourOfName(name)).toEqual(c);
      for (const mode of ["light", "dark"] as const) {
        expect(contrast("#ffffff", c[mode].fill)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
  it("gives different names different colours", () => {
    const fills = new Set(names.map((n) => colourOfName(n).dark.fill));
    expect(fills.size).toBeGreaterThan(names.length - 2);
  });
});
