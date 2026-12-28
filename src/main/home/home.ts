import { randomUUID } from "node:crypto";
import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { app, type BrowserWindow, dialog } from "electron";
import { type AiChoice, isModel, isUse, USES } from "../../shared/ai";
import type { Choices, HomeResult, HomeState, Look, Mode } from "../../shared/bridge";
import {
  colouredOf,
  coloursIn,
  holdsColour,
  movedColours,
  withColour,
  withoutColour,
} from "../../shared/colours";
import { deckIn } from "../../shared/deck";
import { movedOrder, namesIn, ordersIn, withOrder, withoutOrdered } from "../../shared/order";
import { isSafeName, namesOf, Refused, within } from "../disk/guard";
import { readKept } from "../disk/kept";
import { shownPath } from "../disk/shown";
import { swapIn } from "../disk/swap";
import { makeFoundation } from "../notes/foundation";
import { BRAINS } from "../notes/notes";

// THE HOME FOLDER: one folder that holds everything a person makes, in the
// open — `brains/`, `parts/`, `my.ux.json`. This computer remembers only where
// it is, in the program's own place; everything else is in the home.

export const PARTS = "parts";
export const MARK = "my.ux.json";

/** The form of `my.ux.json` this MY.UX writes and reads. */
export const FORMAT = 1;

/** What belongs to this computer only. */
type Computer = { home?: string };

function computerFile(): string {
  return path.join(app.getPath("userData"), "computer.json");
}

async function readComputer(): Promise<Computer> {
  // none yet, or unreadable: this computer knows no home
  const raw = await readKept(computerFile()).catch(() => null);
  if (raw && typeof raw === "object" && "home" in raw && typeof raw.home === "string") {
    return { home: raw.home };
  }
  return {};
}

async function writeComputer(computer: Computer): Promise<void> {
  const file = computerFile();
  await mkdir(path.dirname(file), { recursive: true });
  await swapIn(`${file}.${randomUUID()}.myux-tmp`, file, `${JSON.stringify(computer, null, 2)}\n`);
}

/** The format of the home at `folder`: a number, or null when it is not a home. */
async function formatOf(folder: string): Promise<number | null> {
  try {
    const raw = JSON.parse(await readFile(path.join(folder, MARK), "utf8")) as unknown;
    if (raw && typeof raw === "object" && "format" in raw && typeof raw.format === "number") {
      return raw.format;
    }
  } catch {
    // no mark, or not one of ours
  }
  return null;
}

/** A home's two folders, made again if a copy left them out — git keeps no empty folder. */
async function furnish(folder: string): Promise<void> {
  await mkdir(path.join(folder, BRAINS), { recursive: true });
  await mkdir(path.join(folder, PARTS), { recursive: true });
}

const ready = (folder: string): HomeState => ({
  state: "ready",
  path: folder,
  name: path.basename(folder),
  shown: shownPath(folder, app.getPath("home"), process.platform),
});

/** This computer's home folder, ready to use, if it has one. */
export async function readyHome(): Promise<string | null> {
  const state = await currentHome();
  return state.state === "ready" ? state.path : null;
}

export async function currentHome(): Promise<HomeState> {
  const { home } = await readComputer();
  if (!home) return { state: "none" };
  const format = await formatOf(home);
  if (format === null || format > FORMAT) return { state: "missing", path: home };
  await furnish(home);
  return ready(home);
}

async function settle(folder: string): Promise<HomeResult> {
  await furnish(folder);
  await writeComputer({ home: folder });
  return { ok: true, home: ready(folder) };
}

/** This computer forgets where its home is. The folder is not touched. */
export async function disconnectHome(): Promise<HomeState> {
  await writeComputer({});
  return { state: "none" };
}

/** Makes a new home where the person chooses. A folder that holds other things is never written into. */
export async function makeHome(win: BrowserWindow | null): Promise<HomeResult> {
  const options = {
    title: "Make a new home",
    buttonLabel: "Make home",
    defaultPath: path.join(app.getPath("documents"), "MY.UX"),
    properties: ["createDirectory" as const],
  };
  const chosen = win
    ? await dialog.showSaveDialog(win, options)
    : await dialog.showSaveDialog(options);
  if (chosen.canceled || !chosen.filePath) return { ok: false, reason: "canceled" };
  const folder = chosen.filePath;
  try {
    const info = await stat(folder);
    if (!info.isDirectory() || (await readdir(folder)).length > 0) {
      return { ok: false, reason: "not-empty" };
    }
  } catch {
    await mkdir(folder, { recursive: true });
  }
  await writeFile(path.join(folder, MARK), `${JSON.stringify({ format: FORMAT }, null, 2)}\n`, {
    flag: "wx",
  });
  await makeFoundation(folder);
  return settle(folder);
}

/** Opens a home that already exists: a folder holding `my.ux.json`. */
export async function openHome(win: BrowserWindow | null): Promise<HomeResult> {
  const options = { title: "Open a home", properties: ["openDirectory" as const] };
  const chosen = win
    ? await dialog.showOpenDialog(win, options)
    : await dialog.showOpenDialog(options);
  const folder = chosen.filePaths[0];
  if (chosen.canceled || !folder) return { ok: false, reason: "canceled" };
  const format = await formatOf(folder);
  if (format === null) return { ok: false, reason: "not-a-home" };
  if (format > FORMAT) return { ok: false, reason: "newer" };
  return settle(folder);
}

/** The whole of `my.ux.json`, as it stands. */
async function readMark(home: string): Promise<Record<string, unknown>> {
  const raw = JSON.parse(await readFile(path.join(home, MARK), "utf8")) as unknown;
  return raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
}

const MODES: readonly Mode[] = ["system", "light", "dark"];

/** The look of a home that has chosen none. */
const FIRST_LOOK: Look = {
  palette: "iris",
  mode: "system",
  picture: null,
  soft: 0.25,
  quiet: 0.45,
};

const share = (v: unknown, otherwise: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : otherwise;

/** A look as written, or null when it is not one: a palette's name every system can hold, a mode, a picture in `look/` or none, and two shares. What it does not say keeps the first look's. */
export function lookOf(value: unknown): Look | null {
  if (!value || typeof value !== "object") return null;
  const { palette, mode, picture, soft, quiet } = value as Record<string, unknown>;
  if (typeof palette !== "string" || palette.length > 40 || !isSafeName(palette)) return null;
  if (!MODES.includes(mode as Mode)) return null;
  const pictured = typeof picture === "string" && isPicturePath(picture) ? picture : null;
  return {
    palette,
    mode: mode as Mode,
    picture: pictured,
    soft: share(soft, FIRST_LOOK.soft),
    quiet: share(quiet, FIRST_LOOK.quiet),
  };
}

/** The folder in the home that keeps the picture behind. */
export const LOOK = "look";

/** And in it, the one for the person's own pictures. */
export const PROFILE = `${LOOK}/profile`;

/** A home-relative path to a picture right in this folder: one safe name, a picture's ending. */
function isPictureIn(folder: string, relative: string): boolean {
  if (!relative.startsWith(`${folder}/`)) return false;
  const name = relative.slice(folder.length + 1);
  return !name.includes("/") && isSafeName(name) && /\.(jpe?g|png|webp)$/i.test(name);
}
export const isPicturePath = (relative: string) => isPictureIn(LOOK, relative);
export const isProfilePath = (relative: string) => isPictureIn(PROFILE, relative);

const profileIn = (value: unknown): string | null =>
  typeof value === "string" && isProfilePath(value) ? value : null;

const idsIn = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : [];

/** The model each use was given; one this MY.UX does not know is left out, and stays in the file. */
function modelsIn(value: unknown): AiChoice {
  const said = (typeof value === "object" && value !== null ? value : {}) as AiChoice;
  return Object.fromEntries(USES.map((u) => [u.id, said[u.id]]).filter(([, m]) => isModel(m)));
}

/** The person's choices that travel with the home: which parts are switched off, which modules are added, the look, the person's own picture, the model each use of an AI asks, the colours given to files and folders, the order given to what is in a folder, and the pieces of the deck. */
export async function readChoices(home: string): Promise<Choices> {
  // a choice asked before this question is in the answer
  await writing;
  const mark = await readMark(home);
  return {
    off: idsIn(mark.off),
    added: idsIn(mark.added),
    look: lookOf(mark.look) ?? FIRST_LOOK,
    profile: profileIn(mark.profile),
    ai: modelsIn(mark.ai),
    colours: coloursIn(mark.colours),
    order: ordersIn(mark.order),
    deck: deckIn(mark.deck),
  };
}

/** The writes to `my.ux.json`, one after another in the order they were asked: two at once could each read the file before the other wrote it, and the earlier one could land last. */
let writing: Promise<unknown> = Promise.resolve();

type Mark = Record<string, unknown>;

/** Writes `my.ux.json` with one thing changed — worked out from what it holds when its turn comes — keeping everything else; swapped in whole, after every write asked before it. Null: nothing changes, nothing is written. */
function writeMark(home: string, change: (mark: Mark) => Mark | null): Promise<void> {
  const run = writing.then(async () => {
    const mark = await readMark(home);
    const changed = change(mark);
    if (!changed) return;
    const file = path.join(home, MARK);
    const aside = `${file}.${randomUUID()}.myux-tmp`;
    await swapIn(aside, file, `${JSON.stringify({ ...mark, ...changed }, null, 2)}\n`);
  });
  writing = run.catch(() => undefined);
  return run;
}

/** Keeps the look in `my.ux.json`. */
export async function setLook(home: string, look: unknown): Promise<Choices> {
  const checked = lookOf(look);
  if (!checked) throw new Refused("name");
  await writeMark(home, () => ({ look: checked }));
  return readChoices(home);
}

/** Keeps which of the pictures in `look/profile/` is the person's own, in `my.ux.json`; null, none. No picture is touched. A key of its own, not one of the look's: a MY.UX that does not know it leaves it where it stands. */
export async function setProfile(home: string, picture: unknown): Promise<Choices> {
  const chosen = profileIn(picture);
  if (picture !== null && !chosen) throw new Refused("name");
  if (chosen && !(await isThere(await within(home, chosen)))) throw new Refused("missing");
  await writeMark(home, () => ({ profile: chosen ?? undefined }));
  return readChoices(home);
}

/** A list of names with this one in it, or without. */
const withId = (ids: string[], id: string, there: boolean): string[] => {
  const rest = ids.filter((other) => other !== id);
  return there ? [...rest, id].sort() : rest;
};

/** Switches a part on or off in `my.ux.json`, keeping everything else it holds. */
export async function switchPart(home: string, id: string, on: boolean): Promise<Choices> {
  if (!isSafeName(id)) throw new Refused("name");
  await writeMark(home, (mark) => ({ off: withId(idsIn(mark.off), id, !on) }));
  return readChoices(home);
}

/** Notes a module as added to the home, or taken out, in `my.ux.json`. */
export async function addModule(home: string, id: string, on: boolean): Promise<Choices> {
  if (!isSafeName(id)) throw new Refused("name");
  await writeMark(home, (mark) => ({ added: withId(idsIn(mark.added), id, on) }));
  return readChoices(home);
}

/** Gives a use of an AI its model, in `my.ux.json`. */
export async function setModel(home: string, use: unknown, model: unknown): Promise<Choices> {
  if (!isUse(use) || !isModel(model)) throw new Refused("name");
  await writeMark(home, (mark) => ({
    ai: { ...(typeof mark.ai === "object" ? mark.ai : {}), [use]: model },
  }));
  return readChoices(home);
}

/** Gives a note, or a folder inside a brain, its colours in `my.ux.json`, or takes them away. The file itself is not touched. */
export async function setColour(home: string, at: string, given: unknown): Promise<Choices> {
  const names = namesOf(at);
  const colourable = names[0] === BRAINS && names.length > 2 ? true : /\.md$/i.test(at);
  if (!colourable) throw new Refused("name");
  if (!(await isThere(await within(home, at)))) throw new Refused("missing");
  await writeMark(home, (mark) => ({ colours: withColour(mark.colours, at, colouredOf(given)) }));
  return readChoices(home);
}

const isThere = (full: string) =>
  stat(full).then(
    () => true,
    () => false,
  );

/** Puts what is in a folder of the brains in an order, in `my.ux.json`; null, A to Z again. No file is touched. */
export async function setOrder(home: string, folder: string, names: unknown): Promise<Choices> {
  if (namesOf(folder)[0] !== BRAINS || namesOf(folder).length < 2) throw new Refused("name");
  if (!(await isThere(await within(home, folder)))) throw new Refused("missing");
  const safe = names === null ? null : namesIn(names).filter(isSafeName);
  await writeMark(home, ({ order }) => ({ order: held(withOrder(order, folder, safe)) }));
  return readChoices(home);
}

/** Puts these pieces on the deck, in `my.ux.json`; what is none is not written. */
export async function setDeck(home: string, pieces: unknown): Promise<Choices> {
  if (!Array.isArray(pieces)) throw new Refused("name");
  const deck = deckIn(pieces);
  await writeMark(home, () => ({ deck: deck.length ? deck : undefined }));
  return readChoices(home);
}

/** What was given to files and folders, as it is written: nothing, where nothing is given. */
const held = (given: Mark): Mark | undefined => (Object.keys(given).length ? given : undefined);

/** Changes the colours and the order together, in one write, each only where it holds something of these paths. */
function changeGiven(
  home: string,
  paths: string[],
  colours: (value: unknown) => Mark,
  order: (value: unknown) => Mark,
): Promise<void> {
  return writeMark(home, (mark) => {
    const change: Mark = {};
    if (paths.some((p) => holdsColour(mark.colours, p))) change.colours = colours(mark.colours);
    const placed = order(mark.order);
    if (JSON.stringify(placed) !== JSON.stringify(ordersIn(mark.order)))
      change.order = held(placed);
    return Object.keys(change).length ? change : null;
  });
}

/** After a move or a new name inside MY.UX: the colours go along, and the place where it stands. Written only when there are any. */
export function moveGiven(home: string, from: string, to: string): Promise<void> {
  return changeGiven(
    home,
    [from, to],
    (colours) => movedColours(colours, from, to),
    (order) => movedOrder(order, from, to),
  );
}

/** A note renamed outside MY.UX and known again: its colours and its place go along — only when it is gone from its old place and there at the new one. What it was given under its new name stays. */
export async function followGiven(home: string, from: string, to: string): Promise<Choices> {
  const [was, now] = [await within(home, from).catch(() => null), await within(home, to)];
  if ((was === null || !(await isThere(was))) && (await isThere(now)))
    await changeGiven(
      home,
      [from],
      (colours) =>
        holdsColour(colours, to) ? withoutColour(colours, from) : movedColours(colours, from, to),
      (order) => movedOrder(order, from, to),
    );
  return readChoices(home);
}

/** What went to the bin is coloured no more, and has no place. */
export function dropGiven(home: string, at: string): Promise<void> {
  return changeGiven(
    home,
    [at],
    (colours) => withoutColour(colours, at),
    (order) => withoutOrdered(order, at),
  );
}
