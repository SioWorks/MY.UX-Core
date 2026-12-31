import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, test } from "vitest";
import { KEYS, keyIn } from "../../src/main/github/secrets";

// THE COMMIT GUARD of this repository knows the same keys as MY.UX's own look before a commit: a shape
// added to one is missed here until the other has it too. No key here is one: each is put together
// from pieces, or the guard would refuse this file.

const GUARD = path.resolve(".githooks/pre-commit");
const pattern = /^pattern='(.+)'$/m.exec(readFileSync(GUARD, "utf8"))?.[1] ?? "";

/** The shapes in the guard's pattern: what stands between its strokes, those inside brackets left alone. */
function shapesIn(all: string): string[] {
  const shapes = [""];
  let deep = 0;
  let inSet = false;
  for (const sign of all) {
    if (inSet) inSet = sign !== "]";
    else if (sign === "[") inSet = true;
    else if (sign === "(") deep++;
    else if (sign === ")") deep--;
    if (sign === "|" && !deep && !inSet) shapes.push("");
    else shapes[shapes.length - 1] += sign;
  }
  return shapes;
}

const some = (n: number) => "aB3".repeat(Math.ceil(n / 3)).slice(0, n);
const MADE_UP = [
  `sk-${"ant"}-api03-${some(40)}`,
  `sk-${"proj"}-${some(40)}`,
  `AI${"za"}${some(35)}`,
  `gh${"p"}_${some(36)}`,
  `github_${"pat"}_${some(40)}`,
  `AK${"IA"}${"A1B2".repeat(4)}`,
  `xox${"b"}-1234567890-${some(12)}`,
  `sb${"p"}_${"a1f3".repeat(10)}`,
  `sb_${"secret"}_${some(24)}`,
  `sk_${"live"}_${some(24)}`,
  `verc${"el"}_${some(24)}`,
  `np${"m"}_${some(36)}`,
  `eyJ${some(20)}.eyJ${some(20)}.${some(20)}`,
  `-----BEGIN ${"RSA"} PRIVATE KEY-----`,
  `postgres:${"//"}garden:${some(12)}@db.example.com/beds`,
];

describe("the guard and MY.UX's own look", () => {
  it.each(MADE_UP.map((key) => [key.slice(0, 10), key]))("both know %s…", (_, key) => {
    expect(new RegExp(pattern).test(`key = ${key}`)).toBe(true);
    expect(keyIn(`key = ${key}`)).not.toBeNull();
  });

  it("have no shape that is not held against the other", () => {
    const known = (shape: RegExp) => MADE_UP.some((key) => shape.test(key));
    expect(KEYS.filter(([shape]) => !known(shape)).map(([, what]) => what)).toEqual([]);
    expect(shapesIn(pattern).filter((shape) => !known(new RegExp(shape)))).toEqual([]);
  });
});

describe("at a commit", { timeout: 30_000 }, () => {
  let root: string;
  const git = (...args: string[]) => spawnSync("git", args, { cwd: root, encoding: "utf8" });
  const commit = (name: string, words: string) => {
    writeFileSync(path.join(root, name), words);
    git("add", name);
    return git("commit", "-q", "-m", name);
  };
  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), "my-ux-guard-test-"));
    git("init", "-q");
    // a copy of the guard: turned on as the README says, whatever the computer's own settings are
    mkdirSync(path.join(root, ".githooks"));
    copyFileSync(GUARD, path.join(root, ".githooks", "pre-commit"));
    for (const [key, value] of [
      ["user.name", "S"],
      ["user.email", "s@example.com"],
      ["commit.gpgsign", "false"],
      ["core.hooksPath", ".githooks"],
    ])
      git("config", key as string, value as string);
  });
  afterEach(() => rmSync(root, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 }));

  test("a file with a key in it is refused, by name and line; a word that only looks like one goes through", () => {
    const plain = commit("plain.md", "[Plans](docs/task-management-and-scheduling.md)\n");
    expect(plain.stderr).toBe("");
    expect(plain.status).toBe(0);
    const key = MADE_UP.find((made) => made.startsWith("np")) ?? "";
    const held = commit("held.md", `one\ntoken: ${key}\n`);
    expect(held.status).not.toBe(0);
    expect(held.stderr).toContain("held.md  (line 2)");
    // what it says goes to a screen, and into logs: never the key itself
    expect(held.stderr).not.toContain(key);
  });
});
