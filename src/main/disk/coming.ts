import { randomUUID } from "node:crypto";
import { lstat, readdir, rm } from "node:fs/promises";
import path from "node:path";

// A FOLDER ON ITS WAY: what comes is put together at the side, under a hidden name, and moved into its
// place when all of it is here. The name says which program it belongs to. So a start that finds one
// can tell what a computer that went out left behind from what another MY.UX is fetching just now.

const COMING = /^\.[0-9a-f]{8}(?:\.(\d{1,10}))?\.myux-coming$/;
/** Nothing is on its way for so long. Its program's number may be another one's by now, and MY.UX up to 0.3.5 wrote none. */
const LEFT_MS = 24 * 60 * 60_000;

/** A name for one: hidden, so that nothing takes it for what it will be. */
export const comingName = (program = process.pid): string =>
  `.${randomUUID().slice(0, 8)}.${program}.myux-coming`;

/** Whether a program of this number runs on this computer. */
function runs(program: number): boolean {
  try {
    // asks, and ends nothing
    process.kill(program, 0);
    return true;
  } catch (error) {
    // one of somebody else's runs as well
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}

/** Takes one away, whole. */
export const clear = (folder: string): Promise<void> =>
  rm(folder, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });

/** Clears away what was left half done in a folder, and nothing that may still be on its way. */
export async function clearComing(room: string): Promise<void> {
  for (const name of await readdir(room).catch((): string[] => [])) {
    const [is, program] = COMING.exec(name) ?? [];
    if (!is) continue;
    const full = path.join(room, name);
    const since = await lstat(full).then(
      (s) => Date.now() - s.mtimeMs,
      () => 0,
    );
    if ((program && !runs(Number(program))) || since > LEFT_MS) await clear(full);
  }
}
