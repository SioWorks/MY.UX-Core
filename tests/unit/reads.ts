import promises from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import path from "node:path";
import { onTestFinished, vi } from "vitest";

// WHICH NOTES ARE OPENED, for a check of how much is read: the engine reads each by `readFile`.

/** From now on, until the test ends: the files of this home opened since it was asked last, by their paths in it. `first` is done before each is read, and may refuse it. */
export function readsOf(home: string, first?: (at: string) => void): () => string[] {
  const { readFile } = promises;
  let opened: string[] = [];
  const spy = vi.spyOn(promises, "readFile").mockImplementation((async (
    ...asked: Parameters<typeof readFile>
  ) => {
    const at = path.relative(home, String(asked[0])).split(path.sep).join("/");
    if (!at.startsWith("..")) {
      opened.push(at);
      first?.(at);
    }
    return readFile(...asked);
  }) as typeof readFile);
  syncBuiltinESMExports();
  onTestFinished(() => {
    spy.mockRestore();
    syncBuiltinESMExports();
  });
  return () => {
    const now = opened.sort();
    opened = [];
    return now;
  };
}
