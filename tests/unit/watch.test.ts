import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { stopWatching, watchHome } from "../../src/main/notes/watch";
import type { Change } from "../../src/shared/bridge";

// The watch over a home: the brains and the notes at its top are told; `github/` is left out.

let home: string;
beforeEach(() => {
  home = realpathSync(mkdtempSync(path.join(tmpdir(), "my-ux-watch-")));
  mkdirSync(path.join(home, "brains", "Garden"), { recursive: true });
  mkdirSync(path.join(home, "github", "site", "src"), { recursive: true });
});
afterEach(() => {
  stopWatching();
  rmSync(home, { recursive: true, force: true });
});

test("a change in a brain and at the top is told, one in a repository is not", async () => {
  const told: Change[] = [];
  watchHome(home, (change) => told.push(change));
  // written again until it is heard: a watch may take a moment to begin
  await vi.waitFor(
    () => {
      writeFileSync(path.join(home, "github", "site", "README.md"), "# Site\n");
      writeFileSync(path.join(home, "github", "site", "src", "one.md"), "one\n");
      writeFileSync(path.join(home, "brains", "Garden", "plan.md"), "beans\n");
      writeFileSync(path.join(home, "AGENTS.md"), "# Rules\n");
      expect(told.map((c) => c.path)).toEqual(
        expect.arrayContaining(["brains/Garden/plan.md", "AGENTS.md"]),
      );
    },
    { timeout: 8000, interval: 300 },
  );
  expect(told.filter((c) => c.path.startsWith("github"))).toEqual([]);
}, 10_000);

// Linux alone watches folder by folder: there the repositories' folders would each take one of the
// system's watches. The system says how many this process holds.
test.runIf(process.platform === "linux")("on Linux no folder of a repository is watched", () => {
  const held = () =>
    readdirSync("/proc/self/fdinfo").reduce((n, fd) => {
      try {
        const info = readFileSync(`/proc/self/fdinfo/${fd}`, "utf8");
        return n + info.split("\n").filter((l) => l.startsWith("inotify ")).length;
      } catch {
        return n; // closed since it was listed
      }
    }, 0);
  for (let i = 0; i < 200; i++) mkdirSync(path.join(home, "github", "site", `folder-${i}`));
  const before = held();
  watchHome(home, () => undefined);
  const taken = held() - before;
  expect(taken).toBeGreaterThan(0);
  expect(taken).toBeLessThan(50);
});
