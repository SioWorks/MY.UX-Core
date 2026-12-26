import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";

// The copy to work in beside the running one: made with what is not committed, brought over once,
// whole or not at all.

const SCRIPT = path.resolve("scripts/beside.mjs");
let root: string;
let main: string;
let copy: string;

const run = (command: string, args: string[], cwd: string) =>
  spawnSync(command, args, { cwd, encoding: "utf8" });
const git = (...args: string[]) =>
  run("git", ["-c", "user.name=S", "-c", "user.email=s@example.com", ...args], main).stdout.trim();
const beside = (...more: string[]) => run(process.execPath, [SCRIPT, copy, ...more], main);
const read = (at: string, name: string) => readFileSync(path.join(at, name), "utf8");
const write = (at: string, name: string, words: string) =>
  writeFileSync(path.join(at, name), words);

beforeEach(() => {
  root = realpathSync(mkdtempSync(path.join(tmpdir(), "my-ux-beside-test-")));
  main = path.join(root, "main");
  copy = path.join(root, "copy");
  run("git", ["init", "-q", "-b", "main", main], root);
  for (const [key, value] of [
    ["user.name", "S"],
    ["user.email", "s@example.com"],
    ["core.autocrlf", "false"],
  ])
    git("config", key as string, value as string);
  write(main, "one.txt", "one\n");
  write(main, "gone.txt", "gone\n");
  write(main, ".gitignore", "node_modules/\n");
  mkdirSync(path.join(main, "node_modules"));
  write(main, "node_modules/tool.js", "tool\n");
  git("add", "-A");
  git("commit", "-q", "-m", "First");
});
afterEach(() => rmSync(root, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 }));

test("made with what is not committed; brought over in turn, new, changed and gone; nothing committed or staged here", () => {
  write(main, "one.txt", "one, not committed\n");
  write(main, "new.txt", "new\n");
  const first = git("rev-parse", "HEAD");
  expect(beside().stderr).toBe("");
  expect(read(copy, "one.txt")).toBe("one, not committed\n");
  expect(read(copy, "new.txt")).toBe("new\n");
  expect(read(copy, "node_modules/tool.js")).toBe("tool\n");

  write(copy, "new.txt", "new, worked on\n");
  write(copy, "more.txt", "more\n");
  rmSync(path.join(copy, "gone.txt"));
  // what goes on here meanwhile, elsewhere, stays
  write(main, "aside.txt", "mine\n");
  expect(read(main, "new.txt")).toBe("new\n");
  expect(beside("--bring").stdout).toContain("Brought over.");
  expect(read(main, "new.txt")).toBe("new, worked on\n");
  expect(read(main, "more.txt")).toBe("more\n");
  expect(existsSync(path.join(main, "gone.txt"))).toBe(false);
  expect(read(main, "one.txt")).toBe("one, not committed\n");
  expect(read(main, "aside.txt")).toBe("mine\n");

  write(copy, "more.txt", "more, again\n");
  beside("--bring");
  expect(read(main, "more.txt")).toBe("more, again\n");
  expect(beside("--bring").stdout).toContain("Nothing changed there.");
  expect(git("rev-parse", "HEAD")).toBe(first);
  expect(git("diff", "--cached", "--name-only")).toBe("");
  expect(read(main, "node_modules/tool.js")).toBe("tool\n");
  expect(git("branch", "--list")).toBe("* main");
});

test("changed here in the same place meanwhile, nothing of it is brought", () => {
  beside();
  write(copy, "one.txt", "one, there\n");
  write(copy, "more.txt", "more\n");
  write(main, "one.txt", "one, here\n");
  const done = beside("--bring");
  expect(done.status).toBe(1);
  expect(done.stderr).toContain("one.txt");
  expect(read(main, "one.txt")).toBe("one, here\n");
  expect(existsSync(path.join(main, "more.txt"))).toBe(false);
  // and a folder that is there is not taken for a new copy
  expect(beside().status).toBe(1);
});
