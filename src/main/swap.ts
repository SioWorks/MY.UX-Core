import { rename, rm, writeFile } from "node:fs/promises";

// A FILE WRITTEN IN WHOLE: written beside itself, then swapped in by one rename,
// so a reader never meets half a file. On Windows a file just written may be
// held for a moment — by a virus scanner, the search indexer, another reader —
// and the swap is refused; it is tried again, a little later each time, for
// about two and a half seconds. Nowhere else.

const HELD = new Set(["EPERM", "EACCES", "EBUSY"]);

type Ways = {
  platform?: NodeJS.Platform;
  move?: typeof rename;
  /** Asked before each try: throws when the file is no longer what this write was based on. */
  still?: () => Promise<void>;
};

/** Moves a file or a folder; on Windows, one held for a moment is tried again. */
export async function moveHeld(
  from: string,
  to: string,
  { platform = process.platform, move = rename, still }: Ways = {},
): Promise<void> {
  for (let wait = 10; ; wait *= 2) {
    await still?.();
    try {
      await move(from, to);
      return;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code ?? "";
      if (platform !== "win32" || !HELD.has(code) || wait > 1280) throw error;
      await new Promise((done) => setTimeout(done, wait));
    }
  }
}

/** Writes `bytes` beside `file` as `aside`, then swaps it in whole; the aside file is never left behind. */
export async function swapIn(
  aside: string,
  file: string,
  bytes: string | Uint8Array,
  ways: Ways = {},
): Promise<void> {
  try {
    await writeFile(aside, bytes, { flag: "wx" });
    await moveHeld(aside, file, ways);
  } catch (error) {
    await rm(aside, { force: true });
    throw error;
  }
}
