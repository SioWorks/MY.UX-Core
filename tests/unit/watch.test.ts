import { EventEmitter } from "node:events";
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  type watch,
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

/** A watch that is told by hand what the computer says. */
function byHand() {
  type Heard = (event: string, filename: string | null) => void;
  const begun: { hear: Heard; watcher: EventEmitter & { close(): void } }[] = [];
  let refuse = 0;
  const watching = ((_folder: string, _options: object, hear: Heard) => {
    if (refuse-- > 0) throw Object.assign(new Error("no right"), { code: "EACCES" });
    const watcher = Object.assign(new EventEmitter(), { close: () => undefined });
    begun.push({ hear, watcher });
    return watcher;
  }) as unknown as typeof watch;
  return { begun, watching, refuseNext: (n: number) => (refuse = n) };
}
const ANYTHING = { path: "", exists: true };

test("a change the computer cannot name is told as anything, and the person's choices are told", async () => {
  const told: Change[] = [];
  const { begun, watching } = byHand();
  writeFileSync(path.join(home, "my.ux.json"), "{}");
  watchHome(home, (change) => told.push(change), { watching });
  begun[0]?.hear("change", null);
  begun[0]?.hear("change", null);
  begun[0]?.hear("change", "my.ux.json");
  begun[0]?.hear("change", "notes.txt");
  await vi.waitFor(() => expect(told).toHaveLength(2), { timeout: 8000 });
  expect(told).toEqual(expect.arrayContaining([ANYTHING, { path: "my.ux.json", exists: true }]));
}, 10_000);

test("a watch that cannot begin, or breaks off, begins again, and everything is looked at anew", async () => {
  const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
  const told: Change[] = [];
  const { begun, watching, refuseNext } = byHand();
  refuseNext(2);
  // never thrown: whoever opens a home goes on
  watchHome(home, (change) => told.push(change), { watching, waits: [5, 10] });
  expect(begun).toHaveLength(0);
  await vi.waitFor(() => expect(told).toEqual([ANYTHING]), { timeout: 8000 });
  expect(begun).toHaveLength(1);

  begun[0]?.watcher.emit("error", new Error("broke off"));
  await vi.waitFor(() => expect(told).toEqual([ANYTHING, ANYTHING]), { timeout: 8000 });
  expect(begun).toHaveLength(2);

  // stopped, it stays so
  begun[1]?.watcher.emit("error", new Error("broke off"));
  stopWatching();
  await new Promise((done) => setTimeout(done, 100));
  expect(begun).toHaveLength(2);
  quiet.mockRestore();
}, 20_000);

test.skipIf(process.platform === "win32" || process.getuid?.() === 0)(
  "a folder that may not be read does not keep the rest from being watched",
  async () => {
    const closed = path.join(home, "lost+found");
    mkdirSync(closed);
    chmodSync(closed, 0);
    const told: Change[] = [];
    watchHome(home, (change) => told.push(change));
    try {
      await vi.waitFor(
        () => {
          writeFileSync(path.join(home, "brains", "Garden", "plan.md"), "beans\n");
          expect(told.map((c) => c.path)).toContain("brains/Garden/plan.md");
        },
        { timeout: 8000, interval: 300 },
      );
    } finally {
      chmodSync(closed, 0o755);
    }
  },
  10_000,
);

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
