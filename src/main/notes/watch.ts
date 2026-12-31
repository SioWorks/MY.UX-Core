import { accessSync, constants, type FSWatcher, watch } from "node:fs";
import { lstat } from "node:fs/promises";
import path from "node:path";
import { BORROWED } from "../../shared/borrowed";
import { type Change, MARK } from "../../shared/bridge";
import { GITHUB } from "../../shared/github";
import { SKILLS } from "../../shared/skills";
import { isSafeName } from "../disk/guard";
import { BRAINS } from "./notes";

// THE WATCH: the whole home folder is watched, not single files — an editor
// that saves by renaming a new file over the old one leaves a watch on a file
// looking at nothing. Every change in the brains, the skills, what was borrowed
// and the person's choices is told, from MY.UX, from an AI, from git. `github/` is
// left out: with its tools installed one repository holds thousands of folders,
// and Linux watches each. Where the computer cannot say what changed — so much at
// once that Windows lost count — or the watch broke off, that is told as well:
// a change without a path, and everybody looks anew.

const SETTLE_MS = 120;
/** How long after it broke off the watch begins again: a little later each time, never later than the last. */
const AGAIN_MS = [1_000, 5_000, 30_000];

/** Anything may have changed. */
const ANYTHING: Change = { path: "", exists: true };

let watcher: FSWatcher | null = null;
let again: NodeJS.Timeout | undefined;
const pending = new Map<string, NodeJS.Timeout>();

/** The home-relative path of a change, or null when it is nothing the window shows. */
function changeOf(filename: string): string | null {
  const names = filename.split(path.sep);
  if (!names.every(isSafeName)) return null;
  // at the top of the home: a note — the foundation among them — and the person's choices
  if (names.length === 1)
    return filename === MARK || filename.toLowerCase().endsWith(".md") ? filename : null;
  if (![BRAINS, SKILLS, BORROWED].includes(names[0] ?? "")) return null;
  return names.join("/");
}

/** Whether a path of the home, as the system writes it, lies in `github/`. */
const inGitHub = (filename: string) =>
  filename === GITHUB || filename.startsWith(GITHUB + path.sep);

/** Linux watches folder by folder, and one that this person may not read ends the whole watch: such a one is left out. */
function isClosed(full: string): boolean {
  try {
    accessSync(full, constants.R_OK);
    return false;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "EACCES";
  }
}

type Ways = { watching?: typeof watch; waits?: readonly number[] };

/** Tells every change in the home, until `stopWatching`. A watch that cannot begin, or breaks off, begins again a while later. */
export function watchHome(
  home: string,
  tell: (change: Change) => void,
  { watching = watch, waits = AGAIN_MS }: Ways = {},
): void {
  stopWatching();
  const linux = process.platform === "linux";
  const ignore = (filename: string) =>
    inGitHub(filename) || (linux && isClosed(path.join(home, filename)));
  let broke = 0;

  /** Tells it once it has settled. */
  function settle(relative: string, say: () => void): void {
    clearTimeout(pending.get(relative));
    pending.set(
      relative,
      setTimeout(() => {
        pending.delete(relative);
        say();
      }, SETTLE_MS),
    );
  }
  const anything = () => settle(ANYTHING.path, () => tell(ANYTHING));

  function begin(): void {
    try {
      const mine = watching(home, { recursive: true, ignore }, (_event, filename) => {
        broke = 0;
        if (!filename) return anything();
        const relative = changeOf(filename.toString());
        if (!relative) return;
        settle(relative, () => {
          lstat(path.join(home, filename.toString())).then(
            () => tell({ path: relative, exists: true }),
            () => tell({ path: relative, exists: false }),
          );
        });
      });
      watcher = mine;
      mine.on("error", (error) => watcher === mine && brokeOff(error));
      // something may have changed while nobody watched
      if (broke) anything();
    } catch (error) {
      brokeOff(error);
    }
  }
  function brokeOff(error: unknown): void {
    if (!broke) console.error(error);
    watcher?.close();
    watcher = null;
    again = setTimeout(begin, waits[Math.min(broke, waits.length - 1)]);
    broke++;
  }
  begin();
}

export function stopWatching(): void {
  clearTimeout(again);
  watcher?.close();
  watcher = null;
  for (const timer of pending.values()) clearTimeout(timer);
  pending.clear();
}
