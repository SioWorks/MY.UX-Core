import { randomUUID } from "node:crypto";
import { lstat, mkdir, readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import type { Hit, Note, NoteEntry, Pointer } from "../shared/bridge";
import { linksIn, resolve } from "../shared/links";
import { clashes, isSafeName, NOTE_LIMIT, Refused, textOf, versionOf, within } from "./guard";
import { swapIn } from "./swap";

// NOTES, SAFELY: reading, listing and saving the notes in a home's brains,
// every path through the guards.

/** A brain is a folder in the home's `brains/`. */
export const BRAINS = "brains";

const MAX_DEPTH = 32;

function isNoteName(name: string): boolean {
  return name.toLowerCase().endsWith(".md");
}

async function exists(full: string): Promise<boolean> {
  try {
    await lstat(full);
    return true;
  } catch {
    return false;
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
  const full = await within(home, `${BRAINS}/${name}`);
  if (await exists(full)) throw new Refused("exists");
  if (clashes(name, await listBrains(home))) throw new Refused("same-name");
  await mkdir(full);
  return name;
}

/** Every note and folder in one brain. Hidden names and shortcuts are left out. */
export async function listNotes(home: string, brain: string): Promise<NoteEntry[]> {
  const top = `${BRAINS}/${brain}`;
  const full = await within(home, top);
  if (!(await stat(full)).isDirectory()) throw new Refused("missing");
  const found: NoteEntry[] = [];
  async function walk(dir: string, relative: string, depth: number): Promise<void> {
    if (depth > MAX_DEPTH) return;
    const entries = await readdir(dir, { withFileTypes: true });
    for (const e of entries) {
      if (!isSafeName(e.name) || e.isSymbolicLink()) continue;
      const here = `${relative}/${e.name}`;
      if (e.isDirectory()) {
        found.push({ path: here, kind: "folder" });
        await walk(path.join(dir, e.name), here, depth + 1);
      } else if (e.isFile() && isNoteName(e.name)) {
        const { mtimeMs } = await stat(path.join(dir, e.name));
        found.push({ path: here, kind: "note", changed: Math.round(mtimeMs) });
      }
    }
  }
  await walk(full, top, 0);
  return found.sort((a, b) => a.path.localeCompare(b.path));
}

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

/**
 * Saves a note, naming the version it was read at — null for a new note. A
 * note that changed since is refused, never written over. The text is written
 * beside the note and swapped in, so a crash never leaves half a note.
 */
export async function saveNote(
  home: string,
  relative: string,
  text: string,
  basedOn: string | null,
): Promise<{ version: string }> {
  if (!isNoteName(relative)) throw new Refused("not-a-note");
  const full = await within(home, relative);
  const folder = path.dirname(full);
  const name = path.basename(full);
  const bytes = new TextEncoder().encode(text);
  textOf(bytes);

  if (basedOn === null) {
    if (await exists(full)) throw new Refused("exists");
    if (clashes(name, await readdir(folder))) throw new Refused("same-name");
  } else {
    let current: Buffer;
    try {
      current = await readFile(full);
    } catch {
      throw new Refused("missing");
    }
    if (versionOf(current) !== basedOn) throw new Refused("changed");
  }

  await swapIn(path.join(folder, `.${name}.${randomUUID()}.myux-tmp`), full, bytes);
  return { version: versionOf(bytes) };
}

/** Every note of the home: those at its top — the foundation among them — then every brain's. */
export async function allNotes(home: string): Promise<string[]> {
  const out: string[] = (await readdir(home, { withFileTypes: true }))
    .filter((e) => e.isFile() && isNoteName(e.name) && isSafeName(e.name))
    .map((e) => e.name)
    .sort((a, b) => a.localeCompare(b));
  for (const brain of await listBrains(home)) {
    for (const entry of await listNotes(home, brain))
      if (entry.kind === "note") out.push(entry.path);
  }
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

/** Every place where the words stand, in a note's name or text — at most sixty, three in one note. */
export async function searchNotes(home: string, query: string): Promise<Hit[]> {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  const notes = await allNotes(home);
  // a note whose name holds the words comes first; then the places in text
  const named: Hit[] = notes
    .map((path) => ({ path, line: 0, text: (path.split("/").pop() ?? "").replace(/\.md$/i, "") }))
    .filter((hit) => hit.text.toLowerCase().includes(q));
  const inText: Hit[] = [];
  for (const path of notes) {
    if (named.length + inText.length >= SEARCH_LIMIT) break;
    const text = await readableText(home, path);
    if (text === null) continue;
    let inNote = 0;
    const lines = text.split("\n");
    for (let i = 0; i < lines.length && inNote < PER_NOTE; i++) {
      const line = lines[i] ?? "";
      const at = line.toLowerCase().indexOf(q);
      if (at < 0) continue;
      const start = Math.max(0, at - 40);
      inText.push({
        path,
        line: i + 1,
        text: (start ? "…" : "") + line.slice(start, start + 140).trim(),
      });
      inNote++;
    }
  }
  return [...named, ...inText].slice(0, SEARCH_LIMIT);
}

/** Every note that links to this one: a path or a name that leads to it — or, from a file of the foundation in `imports`, an `@` import. */
export async function pointedFrom(
  home: string,
  relative: string,
  imports: ReadonlySet<string> = new Set(),
): Promise<Pointer[]> {
  await within(home, relative);
  const notes = await allNotes(home);
  const found: Pointer[] = [];
  for (const path of notes) {
    if (path === relative) continue;
    const text = await readableText(home, path);
    if (text === null) continue;
    for (const link of linksIn(text, imports.has(path))) {
      if (resolve(path, link, notes) === relative) found.push({ path, line: link.line });
    }
  }
  return found;
}
