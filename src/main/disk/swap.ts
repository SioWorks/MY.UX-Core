import { spawn } from "node:child_process";
import { chmod, rename, rm, stat, writeFile } from "node:fs/promises";

// A FILE WRITTEN IN WHOLE: written beside itself, then swapped in by one rename,
// so a reader never meets half a file. On Windows a file just written may be
// held for a moment — by a virus scanner, the search indexer, another reader —
// and the swap is refused; it is tried again, a little later each time, for
// about two and a half seconds. Nowhere else. Who may read and write the file stays as it was, and on
// a Mac what the Finder keeps with it: its coloured tags.

const HELD = new Set(["EPERM", "EACCES", "EBUSY"]);

/**
 * Does something with a file or a folder; on Windows, where it is held for a moment, once more, a little
 * later each time. `isHeld` tells such a no from any other.
 */
export async function onceFree(
  work: () => Promise<void>,
  {
    platform = process.platform,
    isHeld = (error) => HELD.has((error as NodeJS.ErrnoException)?.code ?? ""),
  }: { platform?: NodeJS.Platform; isHeld?: (error: unknown) => boolean } = {},
): Promise<void> {
  for (let wait = 10; ; wait *= 2) {
    try {
      return await work();
    } catch (error) {
      if (platform !== "win32" || !isHeld(error) || wait > 1280) throw error;
      await new Promise((done) => setTimeout(done, wait));
    }
  }
}

type Ways = {
  platform?: NodeJS.Platform;
  move?: typeof rename;
  /** Asked before each try: throws when the file is no longer what this write was based on. */
  still?: () => Promise<void>;
};

/** Moves a file or a folder; on Windows, one held for a moment is tried again. */
export const moveHeld = (
  from: string,
  to: string,
  { platform, move = rename, still }: Ways = {},
): Promise<void> =>
  onceFree(
    async () => {
      await still?.();
      await move(from, to);
    },
    { platform },
  );

/**
 * On a Mac, a copy of `file` as `aside`, with all the Finder keeps with it. Only the Mac's own `cp`, a part
 * of every one, brings that along: Node's ways to copy leave it behind. Whether there is a copy now; without
 * one the file is written all the same.
 */
async function copied(file: string, aside: string): Promise<boolean> {
  const is = await new Promise<boolean>((done) => {
    spawn("/bin/cp", ["--", file, aside], { stdio: "ignore" })
      .on("error", () => done(false))
      .on("close", (code) => done(code === 0));
  });
  // half a copy is none
  if (!is) await rm(aside, { force: true });
  return is;
}

/** Writes `bytes` beside `file` as `aside`, then swaps it in whole; the aside file is never left behind. */
export async function swapIn(
  aside: string,
  file: string,
  bytes: string | Uint8Array,
  ways: Ways = {},
): Promise<void> {
  // Windows keeps the rights elsewhere, and takes them from the folder
  const platform = ways.platform ?? process.platform;
  const had = platform === "win32" ? null : await stat(file).catch(() => null);
  const mode = had ? had.mode & 0o777 : undefined;
  try {
    const isCopy = platform === "darwin" && had !== null && (await copied(file, aside));
    // a copy of one that may only be read is no more to be written
    if (isCopy && mode !== undefined) await chmod(aside, mode | 0o200);
    // made no more open than it will be, for not a moment
    await writeFile(aside, bytes, { flag: isCopy ? "w" : "wx", mode });
    // the computer takes from a new file what it gives nobody; a disk that knows no rights has none to keep
    if (mode !== undefined) await chmod(aside, mode).catch(() => undefined);
    await moveHeld(aside, file, ways);
  } catch (error) {
    await rm(aside, { force: true });
    throw error;
  }
}
