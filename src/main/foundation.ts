import { lstat } from "node:fs/promises";
import type { FoundationFile } from "../shared/bridge";
import { importPath, linksIn } from "../shared/links";
import { Refused, within } from "./guard";
import { readNote, saveNote } from "./notes";

// THE FOUNDATION: what an AI reads before anything, at the top of the home.
// Claude Code loads CLAUDE.md, and CLAUDE.local.md, by itself; every AI reads
// AGENTS.md — Claude Code too, but only where there is no CLAUDE.md. Each brings
// in more with `@` lines, which Claude Code follows four deep.

/** What an AI reads first, at the top of the home. */
export const ROOTS = ["CLAUDE.md", "CLAUDE.local.md", "AGENTS.md"];

/** How deep Claude Code follows `@` imports. */
const DEPTH = 4;

/** What a new foundation holds: the rules in AGENTS.md, for every AI; CLAUDE.md brings them to Claude. */
export const AGENTS = `# AGENTS.md

The rules for any AI that works in this folder. Claude Code reads them through \`CLAUDE.md\`.

## This folder

A MY.UX home, made of plain files.

- \`brains/\` — the notes, a folder for each brain. A note is a markdown file.
- \`parts/\` — the parts added to MY.UX.
- \`my.ux.json\` — MY.UX's choices for this home.

## Notes

- A link between notes is a path from the note it stands in: \`[colours](Ideas/colours.md)\`.
- Names every system can hold: none of \`: ? * " < > | / \\\`, and no dot at the start.
`;
export const CLAUDE = "@AGENTS.md\n";

const wordsIn = (text: string) => text.match(/\S+/g)?.length ?? 0;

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
  const outside = (path: string, by: string, depth: number) => {
    if (seen.has(path)) return;
    seen.add(path);
    out.push({ path, inside: false, there: false, words: null, by, depth });
  };
  async function visit(path: string, by: string | null, depth: number): Promise<void> {
    if (seen.has(path)) return;
    let full: string;
    try {
      full = await within(home, path);
    } catch {
      if (by) outside(path, by, depth);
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
      if (target === null) outside(link.target, path, depth + 1);
      else await visit(target, path, depth + 1);
    }
  }
  for (const root of ROOTS) {
    if (await isThere(await within(home, root))) await visit(root, null, 0);
  }
  return out;
}

/** The files of the foundation that are there, inside the home: where `@` imports count. */
export async function foundationSet(home: string): Promise<Set<string>> {
  const files = await readFoundation(home);
  return new Set(files.filter((f) => f.inside && f.there).map((f) => f.path));
}

/** Makes a foundation where there is none: AGENTS.md with the home's own rules, CLAUDE.md bringing them in. */
export async function makeFoundation(home: string): Promise<string[]> {
  for (const root of ROOTS) {
    if (await isThere(await within(home, root))) throw new Refused("exists");
  }
  await saveNote(home, "AGENTS.md", AGENTS, null);
  await saveNote(home, "CLAUDE.md", CLAUDE, null);
  return ["CLAUDE.md", "AGENTS.md"];
}
