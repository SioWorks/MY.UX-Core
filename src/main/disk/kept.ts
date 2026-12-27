import { readFile } from "node:fs/promises";

// WHAT THIS COMPUTER KEEPS for MY.UX, read: a file that is not there, or holds no JSON, is
// nothing yet. One that is there and cannot be read — held for a moment by another program — is
// tried again, and then said: taken for nothing, the next write would wipe all it holds.

const TRIES = [20, 60, 180, 540];

/** What a file of the program's own holds, or null when there is none. */
export async function readKept(file: string, read = readFile): Promise<unknown> {
  for (const wait of [...TRIES, null]) {
    try {
      return JSON.parse(await read(file, "utf8")) as unknown;
    } catch (error) {
      if (error instanceof SyntaxError) return null;
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      if (wait === null) throw error;
      await new Promise((done) => setTimeout(done, wait));
    }
  }
  return null;
}
