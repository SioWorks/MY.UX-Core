import { lstat } from "node:fs/promises";
import path from "node:path";
import type { FoundationFile } from "../../shared/bridge";
import { importPath, linksIn } from "../../shared/links";
import { Refused, within } from "../disk/guard";
import { readNote, saveNote } from "./notes";

// THE FOUNDATION: what an AI reads before anything, at the top of the home.
// Claude Code loads CLAUDE.md, and CLAUDE.local.md, by itself; every AI reads
// AGENTS.md — Claude Code too, but only where there is no CLAUDE.md. Each brings
// in more with `@` lines, which Claude Code follows four deep.

/** What an AI reads first, at the top of the home. */
export const ROOTS = ["CLAUDE.md", "CLAUDE.local.md", "AGENTS.md"];

/** How deep Claude Code follows `@` imports. */
const DEPTH = 4;

/** What a new foundation holds: the rules in AGENTS.md, for every AI, in the person's own voice — they are the person's from the start; CLAUDE.md brings them to Claude. */
export const AGENTS = `# AGENTS.md

My rules for any AI that works in this folder. Claude Code reads them through \`CLAUDE.md\`.

## This folder

My home in MY.UX, made of plain files.

- \`brains/\` — my notes, a folder for each brain. A note is a markdown file.
- \`parts/\` — what the parts of MY.UX keep for themselves, a folder for each.
- \`my.ux.json\` — what I chose in MY.UX for this home.

## Notes

- Link notes by their path, from the note the link stands in: \`[colours](Ideas/colours.md)\`.
- Give files names every system can hold: none of \`: ? * " < > | / \\\`, and no dot at the start.
`;
export const CLAUDE = "@AGENTS.md\n";

/** How many words a text holds, counted the same everywhere: what stands between two blanks. */
export const wordsIn = (text: string) => text.match(/\S+/g)?.length ?? 0;

async function isThere(full: string): Promise<boolean> {
  try {
    await lstat(full);
    return true;
  } catch {
    return false;
  }
}

/**
 * The foundation, in the order it is read: each root that is there, and
 * what it brings in, depth first. A file is named once, by the first that
 * brings it in. What lies outside the home, or where MY.UX may not go, is
 * named as written and never opened.
 */
export async function readFoundation(home: string): Promise<FoundationFile[]> {
  const out: FoundationFile[] = [];
  const seen = new Set<string>();
  /** One that cannot be read: outside the home, or its folder gone with all in it. */
  const named = (path: string, by: string | null, depth: number, inside = false) => {
    if (seen.has(path)) return;
    seen.add(path);
    out.push({ path, inside, there: false, words: null, by, depth });
  };
  async function visit(path: string, by: string | null, depth: number): Promise<void> {
    if (seen.has(path)) return;
    let full: string;
    try {
      full = await within(home, path);
    } catch (error) {
      const gone = error instanceof Refused && error.reason === "missing";
      named(path, by, depth, gone);
      return;
    }
    seen.add(path);
    const there = await isThere(full);
    let text: string | null = null;
    if (there) {
      try {
        text = (await readNote(home, path)).text;
      } catch {
        // there, but not a note MY.UX opens: named, not read
      }
    }
    out.push({ path, inside: true, there, words: text === null ? null : wordsIn(text), by, depth });
    if (text === null || depth >= DEPTH) return;
    for (const link of linksIn(text, true)) {
      if (link.kind !== "import") continue;
      const target = importPath(path, link.target);
      if (target === null) named(link.target, path, depth + 1);
      else await visit(target, path, depth + 1);
    }
  }
  for (const root of ROOTS) if (await isThere(path.join(home, root))) await visit(root, null, 0);
  return out;
}

/** The files of the foundation that are there, inside the home: where `@` imports count. */
export async function foundationSet(home: string): Promise<Set<string>> {
  const files = await readFoundation(home);
  return new Set(files.filter((f) => f.inside && f.there).map((f) => f.path));
}

/** Makes a foundation where there is none: AGENTS.md with the home's own rules, CLAUDE.md bringing them in. A CLAUDE.local.md of the person's own stands beside it as it is. */
export async function makeFoundation(home: string): Promise<string[]> {
  for (const root of ["AGENTS.md", "CLAUDE.md"]) {
    if (await isThere(path.join(home, root))) throw new Refused("exists");
  }
  await saveNote(home, "AGENTS.md", AGENTS, null);
  await saveNote(home, "CLAUDE.md", CLAUDE, null);
  return ["CLAUDE.md", "AGENTS.md"];
}
