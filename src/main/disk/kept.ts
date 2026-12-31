import { readFile } from "node:fs/promises";

// WHAT THIS COMPUTER KEEPS for MY.UX, read: a file that is not there, or holds no JSON, is
// nothing yet. One that is there and cannot be read — held for a moment by another program — is
// tried again, and then said: taken for nothing, the next write would wipe all it holds.

const TRIES = [20, 60, 180, 540];

/** The text of a file, asked for again while it is held; null when there is none. */
export async function readHeld(file: string, read = readFile): Promise<string | null> {
  for (const wait of [...TRIES, null]) {
    try {
      return await read(file, "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      if (wait === null) throw error;
      await new Promise((done) => setTimeout(done, wait));
    }
  }
  return null;
}

/** What a file of the program's own holds, or null when there is none. */
export async function readKept(file: string, read = readFile): Promise<unknown> {
  const text = await readHeld(file, read);
  try {
    return text === null ? null : (JSON.parse(text) as unknown);
  } catch {
    return null;
  }
}
