import type { Tokens } from "./palettes";

// THE LADDER: the rule every palette is built on, as code — so Auto can build
// a palette from any picture's colour that reads as well as the five in
// palettes/ do. Colours are authored in OKLCH, where equal steps look equal;
// the palette's colour is set as light as white writing on it allows, and as
// writing as dark (light) or as light (dark) as reading on every surface needs.
// Every pairing reaches 4.5 : 1 (tests/unit/ladder.test.ts).

type Mode = "light" | "dark";

/** OKLCH to linear sRGB. */
function linear(L: number, C: number, h: number): [number, number, number] {
  const a = C * Math.cos((h * Math.PI) / 180);
  const b = C * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}
const fits = (rgb: number[]) => rgb.every((v) => v >= -0.0001 && v <= 1.0001);
const encode = (v: number) => {
  const c = Math.min(1, Math.max(0, v));
  return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
};

/** An OKLCH colour as #rrggbb, its chroma lowered until the screen can show it. */
export function oklch(L: number, C: number, h: number): string {
  let c = C;
  let rgb = linear(L, c, h);
  while (!fits(rgb) && c > 0) {
    c -= 0.002;
    rgb = linear(L, Math.max(0, c), h);
  }
  return `#${rgb
    .map((v) =>
      Math.round(encode(v) * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

const channels = (hex: string) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
const luminance = (hex: string) => {
  const [r, g, b] = channels(hex).map((c) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** WCAG's contrast between two colours. */
export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** color-mix(in srgb, colour p, base), as the look lays a tint. */
export function mix(colour: string, base: string, p: number): string {
  const c = channels(colour);
  const b = channels(base);
  return `#${c
    .map((v, i) =>
      Math.round(v * p + (b[i] ?? 0) * (1 - p))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

/** The steps of lightness, the same in every palette. */
const STEPS: Record<Mode, Record<string, number>> = {
  light: {
    ground: 0.93,
    frame: 0.966,
    card: 0.996,
    nest: 0.955,
    raised: 1,
    line: 0.905,
    lineStrong: 0.85,
    ink: 0.19,
    text: 0.28,
    dim: 0.41,
    faint: 0.475,
    pill: 0.2,
    pillInk: 0.99,
    soft: 0.925,
  },
  dark: {
    ground: 0.18,
    frame: 0.205,
    card: 0.24,
    nest: 0.275,
    raised: 0.305,
    line: 0.32,
    lineStrong: 0.38,
    ink: 0.965,
    text: 0.895,
    dim: 0.79,
    faint: 0.725,
    pill: 0.95,
    pillInk: 0.19,
    soft: 0.31,
  },
};

/** The meanings, the same in every palette: done, waiting, needs you. */
const MEANINGS: Record<Mode, Record<"good" | "now" | "needs", [number, number, number]>> = {
  light: { good: [0.465, 0.13, 152], now: [0.485, 0.11, 66], needs: [0.5, 0.18, 25] },
  dark: { good: [0.8, 0.15, 152], now: [0.82, 0.135, 75], needs: [0.73, 0.16, 22] },
};

/** A hue too near a meaning's is turned away from it, so the palette's colour never reads as one. */
export function awayFromMeanings(hue: number): number {
  const h = ((hue % 360) + 360) % 360;
  for (const m of [152, 70, 24]) {
    const d = ((h - m + 540) % 360) - 180;
    if (Math.abs(d) < 20) return (m + (d < 0 ? -20 : 20) + 360) % 360;
  }
  return h;
}

/** How vivid its colour is. */
const CHROMA = 0.19;

/** One mode of a palette built on the ladder, from a hue. */
function build(hue: number, mode: Mode): Tokens {
  const neutral = mode === "dark" ? 0.012 : 0.006;
  const out: Record<string, string> = {};
  for (const [key, l] of Object.entries(STEPS[mode])) {
    const tint = ["ink", "text", "dim", "faint", "pillInk"].includes(key) ? neutral * 0.8 : neutral;
    out[key] = oklch(l, key === "pill" && mode === "light" ? neutral * 2 : tint, hue);
  }
  const c = mode === "dark" ? CHROMA * 0.92 : CHROMA;
  let fill = mode === "dark" ? 0.6 : 0.57;
  while (contrast("#ffffff", oklch(fill, c, hue)) < 4.6) fill -= 0.005;
  out.accent = oklch(fill, c, hue);
  out.accent2 = oklch(fill - 0.12, c, hue + 10);
  const surfaces = ["ground", "frame", "card", "nest", "raised"].map((k) => out[k] as string);
  const tc = mode === "dark" ? Math.min(0.14, c) : c * 0.9;
  let tl = mode === "dark" ? 0.8 : 0.5;
  const reads = () => {
    const ink = oklch(tl, tc, hue);
    return Math.min(
      ...surfaces.flatMap((s) => [contrast(ink, s), contrast(ink, mix(ink, s, 0.14))]),
    );
  };
  while (reads() < 4.6) tl += mode === "dark" ? 0.005 : -0.005;
  out.accentText = oklch(tl, tc, hue);
  out.accentInk = "#ffffff";
  for (const [key, [l, ch, h]] of Object.entries(MEANINGS[mode])) out[key] = oklch(l, ch, h);
  return out as Tokens;
}

type Built = { light: Tokens; dark: Tokens };
/** Those built already, by hue: Auto's is asked for at every drawing of the bar. */
const built = new Map<number, Built>();

/** A whole palette, light and dark, from one hue — Auto's, from a picture. */
export function paletteFrom(hue: number): Built {
  const h = awayFromMeanings(hue);
  const there = built.get(h);
  if (there) return there;
  const palette = { light: build(h, "light"), dark: build(h, "dark") };
  built.set(h, palette);
  return palette;
}

/** A name's own hue, the same on every computer: FNV-1a over its letters, round the colour wheel. */
function hueOfName(name: string): number {
  let h = 0x811c9dc5;
  for (const ch of name) {
    h ^= ch.codePointAt(0) ?? 0;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h % 360;
}

const named = new Map<string, NameColour>();

/** A colour of a name's own — a brain's — in light and dark: a fill white writing reads on, and its colour for writing on the page. */
export type NameColour = Record<"light" | "dark", { fill: string; text: string }>;

/** The colour a name is shown in: its hue, turned away from the meanings, on the same ladder as every palette — so it reads as they do. */
export function colourOfName(name: string): NameColour {
  const kept = named.get(name);
  if (kept) return kept;
  const { light, dark } = paletteFrom(hueOfName(name));
  const colour = {
    light: { fill: light.accent, text: light.accentText },
    dark: { fill: dark.accent, text: dark.accentText },
  };
  named.set(name, colour);
  return colour;
}
