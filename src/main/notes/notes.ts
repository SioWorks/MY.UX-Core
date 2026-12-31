import { randomUUID } from "node:crypto";
import { mkdir, readdir, readFile, realpath, stat } from "node:fs/promises";
import path from "node:path";
import type { Hit, Note, NoteEntry } from "../../shared/bridge";
import {
  clashes,
  isSafeName,
  isThere,
  NOTE_LIMIT,
  Refused,
  textOf,
  versionOf,
  within,
} from "../disk/guard";
import { swapIn } from "../disk/swap";

// NOTES, SAFELY: reading, listing and saving the notes in a home's brains,
// every path through the guards.

/** A brain is a folder in the home's `brains/`. */
export const BRAINS = "brains";

const MAX_DEPTH = 32;

function isNoteName(name: string): boolean {
  return name.toLowerCase().endsWith(".md");
}

/** The looks at the disk that are under way, by what they look at, and the one that follows each. */
const looks = new Map<string, { now: Promise<unknown>; next?: Promise<unknown> }>();

/**
 * One change on disk makes several parts of the window ask the same at once. Asked while a look is
 * under way, they all share the one that follows it — never the one under way, for what it has
 * passed already may have changed since: nobody is told what is older than the question.
 */
export function oneLook<T>(what: string, look: () => Promise<T>): Promise<T> {
  const there = looks.get(what);
  if (there) {
    there.next ??= there.now.catch(() => undefined).then(() => begin());
    return there.next as Promise<T>;
  }
  return begin();
  function begin(): Promise<T> {
    const now = look();
    const mine: { now: Promise<unknown>; next?: Promise<unknown> } = { now };
    looks.set(what, mine);
    const over = () => {
      if (looks.get(what) === mine && !mine.next) looks.delete(what);
    };
    now.then(over, over);
    return now;
  }
}

/** The brains of a home, A to Z. Hidden folders and shortcuts are left out. */
export async function listBrains(home: string): Promise<string[]> {
  const entries = await readdir(path.join(home, BRAINS), { withFileTypes: true });
  return entries
    .filter((e) => e.isDirectory() && isSafeName(e.name))
    .map((e) => e.name)
    .sort((a, b) => a.localeCompare(b));
}

/** Makes a new, empty brain — never over one that exists, or one that differs only in capitals. */
export async function makeBrain(home: string, name: string): Promise<string> {
  if (!isSafeName(name)) throw new Refused("name");
  const full = await within(home, `${BRAINS}/${name}`);
  if (await isThere(full)) throw new Refused("exists");
  if (clashes(name, await listBrains(home))) throw new Refused("same-name");
  await mkdir(full);
  return name;
}

/** A folder that went meanwhile, or that this person may not read, holds nothing and takes nothing from the others; any other no stands. */
function passOver(error: unknown): [] {
  const code = (error as NodeJS.ErrnoException)?.code ?? "";
  if (error instanceof Refused || ["ENOENT", "ENOTDIR", "EACCES", "EPERM"].includes(code))
    return [];
  throw error;
}

/** When a note last changed; null when it went since it was listed, nothing when the computer does not say. */
const changedAt = (full: string): Promise<number | null | undefined> =>
  stat(full).then(
    ({ mtimeMs }) => Math.round(mtimeMs),
    (error: NodeJS.ErrnoException) => (error.code === "ENOENT" ? null : undefined),
  );

/** Every note and folder in one brain, in order; `dated`, each note with when it last changed. */
async function lookThrough(home: string, brain: string, dated: boolean): Promise<NoteEntry[]> {
  const top = `${BRAINS}/${brain}`;
  const full = await within(home, top);
  const info = await stat(full).catch(() => null);
  if (!info?.isDirectory()) throw new Refused("missing");
  const found: NoteEntry[] = [];
  async function walk(dir: string, relative: string, depth: number): Promise<void> {
    if (depth > MAX_DEPTH) return;
    const reading = readdir(dir, { withFileTypes: true });
    const entries = await (depth === 0 ? reading : reading.catch(passOver));
    await Promise.all(
      entries.map(async (e) => {
        if (!isSafeName(e.name) || e.isSymbolicLink()) return;
        const here = `${relative}/${e.name}`;
        if (e.isDirectory()) {
          found.push({ path: here, kind: "folder" });
          await walk(path.join(dir, e.name), here, depth + 1);
        } else if (e.isFile() && isNoteName(e.name)) {
          const changed = dated ? await changedAt(path.join(dir, e.name)) : undefined;
          if (changed !== null) found.push({ path: here, kind: "note", changed });
        }
      }),
    );
  }
  await walk(full, top, 0);
  return found.sort((a, b) => a.path.localeCompare(b.path));
}

/** Every note and folder in one brain. Hidden names and shortcuts are left out. */
export const listNotes = (home: string, brain: string): Promise<NoteEntry[]> =>
  oneLook(`${home}\n${brain}`, () => lookThrough(home, brain, true));

/** A note's text and the fingerprint it was read at. */
export async function readNote(home: string, relative: string): Promise<Note> {
  if (!isNoteName(relative)) throw new Refused("not-a-note");
  const full = await within(home, relative);
  let info: Awaited<ReturnType<typeof stat>>;
  try {
    info = await stat(full);
  } catch {
    throw new Refused("missing");
  }
  if (!info.isFile()) throw new Refused("not-a-note");
  if (info.size > NOTE_LIMIT) throw new Refused("too-large");
  const bytes = await readFile(full);
  return { path: relative, text: textOf(bytes), version: versionOf(bytes) };
}

/** The saves, one after another in the order they were asked: of two based on the same version, the second meets the first's words and is refused. */
let saving: Promise<unknown> = Promise.resolve();

/** Does something with a note between two saves, never within one: a note that moves while it is saved would stand in both places. */
export function betweenSaves<T>(work: () => Promise<T>): Promise<T> {
  const run = saving.then(work);
  saving = run.catch(() => undefined);
  return run;
}

/** The mark some programs put before a text's first letter; it is no letter, and is kept as it was. */
const BOM = new Uint8Array([0xef, 0xbb, 0xbf]);
const hasBom = (bytes: Uint8Array) => BOM.every((b, i) => bytes[i] === b);

/**
 * Saves a note, naming the version it was read at — null for a new note. A
 * note that changed since is refused, never written over: it is looked at
 * again right before the swap, each time the swap is tried. The text is
 * written beside the note and swapped in, so a crash never leaves half a note.
 */
export function saveNote(
  home: string,
  relative: string,
  text: string,
  basedOn: string | null,
  ways: Pick<NonNullable<Parameters<typeof swapIn>[3]>, "platform" | "move"> = {},
): Promise<{ version: string }> {
  return betweenSaves(() => saveNow(home, relative, text, basedOn, ways));
}

async function saveNow(
  home: string,
  relative: string,
  text: string,
  basedOn: string | null,
  ways: Parameters<typeof saveNote>[4],
): Promise<{ version: string }> {
  if (!isNoteName(relative)) throw new Refused("not-a-note");
  // a shortcut to another note of the home stays one: what it leads to is written
  const asked = await within(home, relative);
  const full = basedOn === null ? asked : await realpath(asked).catch(() => asked);
  if (!isNoteName(full)) throw new Refused("not-a-note");
  const folder = path.dirname(full);
  const name = path.basename(full);
  let bytes = new TextEncoder().encode(text);
  textOf(bytes);

  /** Refuses when the disk no longer holds what this save was based on. */
  const still = async () => {
    if (basedOn === null) {
      if (await isThere(full)) throw new Refused("exists");
      return;
    }
    let current: Buffer;
    try {
      current = await readFile(full);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") throw new Refused("missing");
      throw error;
    }
    if (versionOf(current) !== basedOn) throw new Refused("changed");
    if (hasBom(current) && !hasBom(bytes)) bytes = new Uint8Array([...BOM, ...bytes]);
  };
  await still();
  if (basedOn === null && clashes(name, await readdir(folder))) throw new Refused("same-name");

  const aside = path.join(folder, `.${name}.${randomUUID()}.myux-tmp`);
  await swapIn(aside, full, bytes, { ...ways, still });
  return { version: versionOf(bytes) };
}

/** Every note of the home: those at its top — the foundation among them — then every brain's. The list is one for all who ask: it is read, never changed. */
export const allNotes = (home: string): Promise<string[]> => oneLook(home, () => nameAll(home));

async function nameAll(home: string): Promise<string[]> {
  const out: string[] = (await readdir(home, { withFileTypes: true }))
    .filter((e) => e.isFile() && isNoteName(e.name) && isSafeName(e.name))
    .map((e) => e.name)
    .sort((a, b) => a.localeCompare(b));
  const brains = await Promise.all(
    (await listBrains(home)).map((brain) => lookThrough(home, brain, false).catch(passOver)),
  );
  for (const entry of brains.flat()) if (entry.kind === "note") out.push(entry.path);
  return out;
}

/** A note's text, or null when it cannot be read as one — too large, not text: such notes are passed over. */
async function readableText(home: string, relative: string): Promise<string | null> {
  try {
    return (await readNote(home, relative)).text;
  } catch {
    return null;
  }
}

const SEARCH_LIMIT = 60;
const PER_NOTE = 3;
/** How many notes are read at a time. */
const AT_ONCE = 8;

/** Words as they are looked for: capitals or small are one, and so are the two ways a letter such as ä is written on disk — whole, or as its letter and its dots. */
const plain = (text: string) => text.normalize("NFC").toLowerCase();

/** Every place where the words stand, in a note's name or text — at most sixty, three in one note. */
export async function searchNotes(home: string, query: string): Promise<Hit[]> {
  const q = plain(query.trim());
  if (q.length < 2) return [];
  const notes = await allNotes(home);
  // a note whose name holds the words comes first; then the places in text
  const named: Hit[] = notes
    .map((path) => ({ path, line: 0, text: (path.split("/").pop() ?? "").replace(/\.md$/i, "") }))
    .filter((hit) => plain(hit.text).includes(q));
  const inText: Hit[] = [];
  for (let from = 0; from < notes.length; from += AT_ONCE) {
    if (named.length + inText.length >= SEARCH_LIMIT) break;
    const some = notes.slice(from, from + AT_ONCE);
    const texts = await Promise.all(some.map((path) => readableText(home, path)));
    for (const [i, path] of some.entries()) inText.push(...placesIn(path, texts[i] ?? "", q));
  }
  return [...named, ...inText].slice(0, SEARCH_LIMIT);
}

/** The first places in a note's text where the words stand. */
function placesIn(path: string, text: string, q: string): Hit[] {
  const found: Hit[] = [];
  const lines = text.normalize("NFC").split("\n");
  for (let i = 0; i < lines.length && found.length < PER_NOTE; i++) {
    const line = lines[i] ?? "";
    const at = line.toLowerCase().indexOf(q);
    if (at < 0) continue;
    const start = Math.max(0, at - 40);
    found.push({
      path,
      line: i + 1,
      text: (start ? "…" : "") + line.slice(start, start + 140).trim(),
    });
  }
  return found;
}
