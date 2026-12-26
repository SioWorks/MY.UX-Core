// THE COLOURS A PERSON GIVES A FILE OR A FOLDER: one for its background, one for its name, from the
// same eight. Kept in the home's `my.ux.json` by path, so they travel with it; the files themselves
// are never touched. Pure: the engine keeps them by this, the window shows them by it.

/** The eight, in the order they are offered. */
export const COLOURS = [
  { id: "red", name: "Red" },
  { id: "orange", name: "Orange" },
  { id: "yellow", name: "Yellow" },
  { id: "green", name: "Green" },
  { id: "teal", name: "Teal" },
  { id: "blue", name: "Blue" },
  { id: "violet", name: "Violet" },
  { id: "pink", name: "Pink" },
] as const;
export type ColourId = (typeof COLOURS)[number]["id"];

/** What a file or folder was given; neither, and it looks as every other. */
export type Coloured = { background?: ColourId; text?: ColourId };
/** By home-relative path. */
export type Colours = Record<string, Coloured>;

const isColour = (value: unknown): value is ColourId => COLOURS.some((c) => c.id === value);

/** What was given, as far as it is one of the eight. */
export function colouredOf(value: unknown): Coloured {
  if (typeof value !== "object" || value === null) return {};
  const { background, text } = value as Record<string, unknown>;
  return {
    ...(isColour(background) ? { background } : {}),
    ...(isColour(text) ? { text } : {}),
  };
}

type Held = Record<string, unknown>;
const entries = (value: unknown): [string, unknown][] =>
  typeof value === "object" && value !== null && !Array.isArray(value) ? Object.entries(value) : [];

/** The colours as written in `my.ux.json`; what this MY.UX does not know is left out, and stays in the file. */
export function coloursIn(value: unknown): Colours {
  return Object.fromEntries(
    entries(value)
      .map(([path, given]): [string, Coloured] => [path, colouredOf(given)])
      .filter(([, given]) => given.background || given.text),
  );
}

/** With this file or folder given these; given nothing, it is named no more. In the paths' order, so git shows what changed. */
export function withColour(value: unknown, path: string, given: Coloured): Held {
  const rest = entries(value).filter(([p]) => p !== path);
  if (given.background || given.text) rest.push([path, given]);
  return Object.fromEntries(rest.sort(([a], [b]) => (a < b ? -1 : 1)));
}

const at = (path: string, top: string) => path === top || path.startsWith(`${top}/`);

/** Without this file, or this folder and all in it. */
export function withoutColour(value: unknown, path: string): Held {
  return Object.fromEntries(entries(value).filter(([p]) => !at(p, path)));
}

/** After a move or a new name: what was given goes along, a folder's with all that is in it. What was left behind at the new place by something long gone is no colour of this one. */
export function movedColours(value: unknown, from: string, to: string): Held {
  const all = entries(value);
  const moved = all
    .filter(([p]) => at(p, from))
    .map(([p, given]): [string, unknown] => [to + p.slice(from.length), given]);
  const rest = all.filter(([p]) => !at(p, from) && !at(p, to));
  return Object.fromEntries([...rest, ...moved].sort(([a], [b]) => (a < b ? -1 : 1)));
}

/** Whether anything is given at this place, or in it. */
export const holdsColour = (value: unknown, path: string): boolean =>
  entries(value).some(([p]) => at(p, path));
