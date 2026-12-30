import { type FSWatcher, watch } from "node:fs";
import { lstat } from "node:fs/promises";
import path from "node:path";
import { BORROWED } from "../../shared/borrowed";
import type { Change } from "../../shared/bridge";
import { GITHUB } from "../../shared/github";
import { SKILLS } from "../../shared/skills";
import { isSafeName } from "../disk/guard";
import { BRAINS } from "./notes";

// THE WATCH: the whole home folder is watched, not single files — an editor
// that saves by renaming a new file over the old one leaves a watch on a file
// looking at nothing. Every change in the brains, the skills and what was
// borrowed is told to the window, from MY.UX, from an AI, from git. `github/` is
// left out: with its tools installed one repository holds thousands of folders,
// and Linux watches each.

const SETTLE_MS = 120;

let watcher: FSWatcher | null = null;
const pending = new Map<string, NodeJS.Timeout>();

/** The home-relative path of a change, or null when it is nothing the window shows. */
function changeOf(filename: string): string | null {
  const names = filename.split(path.sep);
  if (!names.every(isSafeName)) return null;
  // a note at the top of the home — the foundation among them
  if (names.length === 1)
    return names[0]?.toLowerCase().endsWith(".md") ? (names[0] ?? null) : null;
  if (![BRAINS, SKILLS, BORROWED].includes(names[0] ?? "")) return null;
  return names.join("/");
}

/** Whether a path of the home, as the system writes it, lies in `github/`. */
const inGitHub = (filename: string) =>
  filename === GITHUB || filename.startsWith(GITHUB + path.sep);

export function watchHome(home: string, tell: (change: Change) => void): void {
  stopWatching();
  watcher = watch(home, { recursive: true, ignore: inGitHub }, (_event, filename) => {
    if (!filename) return;
    const relative = changeOf(filename.toString());
    if (!relative) return;
    clearTimeout(pending.get(relative));
    pending.set(
      relative,
      setTimeout(() => {
        pending.delete(relative);
        lstat(path.join(home, filename.toString())).then(
          () => tell({ path: relative, exists: true }),
          () => tell({ path: relative, exists: false }),
        );
      }, SETTLE_MS),
    );
  });
  watcher.on("error", () => stopWatching());
}

export function stopWatching(): void {
  watcher?.close();
  watcher = null;
  for (const timer of pending.values()) clearTimeout(timer);
  pending.clear();
}
