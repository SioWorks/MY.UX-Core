import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PALETTES, type Tokens } from "../../src/kit/palettes";

// THE LOOK, measured: in every palette, light and dark, every ink against every
// ground it stands on reaches 4.5 : 1 (WCAG's contrast for ordinary text) —
// a meaning on its own soft tint too, and the writing on the palette's fill.
// Change a colour in palettes/ and this says whether it still reads.

const luminance = (hex: string): number => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string): number => {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
/** color-mix(in srgb, colour p, base), as the look lays a tint. */
const mix = (colour: string, base: string, p: number): string =>
  `#${[1, 3, 5]
    .map((i) =>
      Math.round(
        Number.parseInt(colour.slice(i, i + 2), 16) * p +
          Number.parseInt(base.slice(i, i + 2), 16) * (1 - p),
      )
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;

const GROUNDS = ["ground", "frame", "card", "nest", "raised"] as const;
const INKS = ["ink", "text", "dim", "faint", "accentText", "good", "now", "needs"] as const;
const KEYS = Object.keys(PALETTES[0]?.light ?? {}).sort();

describe("the palettes", () => {
  it("are five, Iris first, each with the same roles in light and in dark", () => {
    expect(PALETTES.map((p) => p.id)).toEqual(["iris", "cobalt", "glacier", "rose", "graphite"]);
    for (const p of PALETTES) {
      expect(Object.keys(p.light).sort()).toEqual(KEYS);
      expect(Object.keys(p.dark).sort()).toEqual(KEYS);
      for (const value of [...Object.values(p.light), ...Object.values(p.dark)]) {
        expect(value).toMatch(/^#[0-9a-f]{6}$/);
      }
      expect(p.name && p.idea && p.why).toBeTruthy();
    }
  });

  it("give green, amber and red the same meaning in every one", () => {
    for (const mode of ["light", "dark"] as const) {
      const first = PALETTES[0]?.[mode] as Tokens;
      for (const p of PALETTES) {
        expect([p[mode].good, p[mode].now, p[mode].needs]).toEqual([
          first.good,
          first.now,
          first.needs,
        ]);
      }
    }
  });
});

for (const p of PALETTES) {
  for (const mode of ["light", "dark"] as const) {
    describe(`${p.name}, ${mode}: what is written reads`, () => {
      const t = p[mode];
      for (const ground of GROUNDS) {
        it(`every ink on ${ground}`, () => {
          for (const ink of INKS) {
            expect(contrast(t[ink], t[ground]), ink).toBeGreaterThanOrEqual(4.5);
          }
        });
      }
      it("a meaning on its own tint, over a card and inside one", () => {
        for (const m of ["good", "now", "needs", "accentText"] as const) {
          for (const base of ["card", "nest"] as const) {
            expect(
              contrast(t[m], mix(t[m], t[base], 0.14)),
              `${m} over ${base}`,
            ).toBeGreaterThanOrEqual(4.5);
          }
        }
      });
      it("a changed line on its colour, and what stood there before, struck through", () => {
        for (const base of ["card", "nest"] as const) {
          for (const kind of ["good", "now", "needs"] as const) {
            const line = mix(t[kind], t[base], 0.11);
            for (const ink of ["ink", "text", "dim"] as const)
              expect(contrast(t[ink], line), `${ink} on ${kind}`).toBeGreaterThanOrEqual(4.5);
          }
          // the words that are gone, and the new ones beside them, on a changed line
          const changed = mix(t.now, t[base], 0.11);
          expect(contrast(t.needs, changed)).toBeGreaterThanOrEqual(4.5);
          expect(contrast(t.text, mix(t.now, changed, 0.16))).toBeGreaterThanOrEqual(4.5);
        }
      });
      it("the buttons, and the writing on the palette's fill", () => {
        expect(contrast(t.pillInk, t.pill)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(t.ink, t.soft)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(t.accentInk, t.accent)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(t.accentInk, t.accent2)).toBeGreaterThanOrEqual(4.5);
      });
    });
  }
}

describe("the look's values", () => {
  const css = readFileSync(new URL("../../src/kit/look.css", import.meta.url), "utf8");
  it("has its faces, corners, spaces and three speeds — and names no colour of its own", () => {
    for (const name of [
      "face-text",
      "face-label",
      "radius",
      "radius-frame",
      "space-4",
      "fast",
      "move",
      "breath",
    ]) {
      expect(css).toContain(`--mx-${name}:`);
    }
    expect(css.replace(/\/\*[\s\S]*?\*\//g, "")).not.toMatch(/#[0-9a-fA-F]{3,6}\b/);
  });
});
