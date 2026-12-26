import cobalt from "../../palettes/cobalt.json";
import glacier from "../../palettes/glacier.json";
import graphite from "../../palettes/graphite.json";
import iris from "../../palettes/iris.json";
import rose from "../../palettes/rose.json";
import type { Look, Mode } from "../shared/bridge";
import { eightIn } from "./eight";
import { paletteFrom } from "./ladder";

// THE PALETTES: every colour MY.UX shows comes from one of these files, in
// palettes/ at the top of the repository — one file each, a light and a dark
// version in it. They share one ladder of roles, so any of them fits every
// screen; green, amber and red mean the same in all of them. Change a colour
// in its file and the program follows; tests/unit/look.test.ts measures every
// pairing again (docs/the-look.md).

export type Tokens = typeof iris.light;
export type Palette = {
  id: string;
  name: string;
  /** What it stands for, in a word. */
  idea: string;
  /** Why it looks as it does. */
  why: string;
  order: number;
  light: Tokens;
  dark: Tokens;
};

const FILES: Record<string, Omit<Palette, "id">> = { iris, cobalt, glacier, rose, graphite };

/** Every palette, in its order: Iris first. */
export const PALETTES: Palette[] = Object.entries(FILES)
  .map(([id, file]) => ({ id, ...file }))
  .sort((a, b) => a.order - b.order);

export const DEFAULT_LOOK: Look = {
  palette: "iris",
  mode: "system",
  picture: null,
  soft: 0.25,
  quiet: 0.45,
};

/** Auto: the palette built from the picture's colour. */
export const AUTO = "auto";

/** The palette of an id, or the first when there is none of that name. */
export function paletteOf(id: string): Palette {
  return PALETTES.find((p) => p.id === id) ?? (PALETTES[0] as Palette);
}

/** Light or dark as shown: the person's choice, or the computer's when they leave it to it. */
export function shownMode(mode: Mode): "light" | "dark" {
  if (mode !== "system") return mode;
  return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

const varOf = (key: string) => `--mx-${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`;

/** The colours a look shows: its palette's — or, on Auto, the ladder's from the picture's hue; Iris's when there is no hue to take. */
export function tokensOf(look: Look, mode: "light" | "dark", autoHue: number | null): Tokens {
  if (look.palette === AUTO && autoHue !== null) return paletteFrom(autoHue)[mode];
  return paletteOf(look.palette)[mode];
}

/** The look last laid, and the hue Auto took: a part may show a page in either mode of it. */
let laid: { look: Look; hue: number | null } = { look: DEFAULT_LOOK, hue: null };

/** The colours of the look as laid now, in light or in dark — whatever the window shows. */
export function tokensNow(mode: "light" | "dark"): Tokens {
  return tokensOf(laid.look, mode, laid.hue);
}

/** The colours as the look's values, for an element of its own: a note's page shown light or dark. */
export function varsOf(tokens: Tokens): Record<string, string> {
  return Object.fromEntries(Object.entries(tokens).map(([key, value]) => [varOf(key), value]));
}

/** The name of the event sent whenever a look is laid. */
export const LOOK_LAID = "myux:look";

/** Lays a look on the page: the colours as the look's values; light or dark, and the palette, marked on <html>. */
export function applyLook(look: Look, autoHue: number | null = null): void {
  laid = { look, hue: autoHue };
  const mode = shownMode(look.mode);
  const root = document.documentElement;
  for (const [key, value] of Object.entries(tokensOf(look, mode, autoHue))) {
    root.style.setProperty(varOf(key), value);
  }
  for (const [name, value] of eightIn(mode)) root.style.setProperty(name, value);
  root.dataset.mode = mode;
  root.dataset.palette = look.palette === AUTO ? AUTO : paletteOf(look.palette).id;
  root.style.colorScheme = mode;
  window.dispatchEvent(new Event(LOOK_LAID));
}

/** Calls back whenever the computer turns light or dark; returns how to stop. */
export function onSystemMode(change: () => void): () => void {
  const query = matchMedia("(prefers-color-scheme: dark)");
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
}

/**
 * The picture's colour: a small copy is read, greys,
 * near-blacks and near-whites are skipped, every other pixel votes for its hue
 * by how vivid it is, and the strongest hue wins. Null for a picture with no colour.
 */
export function hueOfPicture(
  image: CanvasImageSource & { width: number; height: number },
): number | null {
  const canvas = document.createElement("canvas");
  canvas.width = 96;
  canvas.height = 54;
  const g = canvas.getContext("2d", { willReadFrequently: true });
  if (!g) return null;
  g.drawImage(image, 0, 0, 96, 54);
  const { data } = g.getImageData(0, 0, 96, 54);
  const votes = new Array<number>(36).fill(0);
  for (let i = 0; i < data.length; i += 4) {
    const r = (data[i] ?? 0) / 255;
    const gr = (data[i + 1] ?? 0) / 255;
    const b = (data[i + 2] ?? 0) / 255;
    const top = Math.max(r, gr, b);
    const low = Math.min(r, gr, b);
    const light = (top + low) / 2;
    const vivid = top === low ? 0 : (top - low) / (1 - Math.abs(2 * light - 1));
    if (vivid < 0.25 || light < 0.12 || light > 0.9) continue;
    let hue =
      top === r
        ? ((gr - b) / (top - low)) % 6
        : top === gr
          ? (b - r) / (top - low) + 2
          : (r - gr) / (top - low) + 4;
    hue = (hue * 60 + 360) % 360;
    const at = Math.floor(hue / 10);
    votes[at] = (votes[at] ?? 0) + vivid;
  }
  const most = Math.max(...votes);
  return most > 0 ? votes.indexOf(most) * 10 + 5 : null;
}
