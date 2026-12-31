import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { keepRepositories } from "../../src/main/github/fetching";
import { keepStanding, startReads, statusOf } from "../../src/main/github/standing";
import { type MadeUpGitHub, madeUpGitHub } from "../github/github";

// How a repository stands, and what is in it: git itself asked, on repositories fetched from a made-up
// GitHub into a scratch home.

test("git's status is read: its branch, every kind of change, names with spaces, counted as a commit takes them", () => {
  const said = [
    "# branch.oid 1a2b",
    "# branch.head main",
    "# branch.upstream origin/main",
    "# branch.ab +0 -0",
    "1 .M N... 100644 100644 100644 aa bb the plan.md",
    "1 D. N... 100644 000000 000000 aa 00 old name.md",
    "1 A. N... 000000 100644 100644 00 bb new name.md",
    // laid ready, and deleted since: there is nothing of it to commit
    "1 AD N... 000000 100644 000000 00 bb never mind.md",
    "u UU N... 100644 100644 100644 100644 aa bb cc both.md",
    "? a folder/one.md",
    // a repository of its own in this one
    "? another/",
    "",
  ].join("\0");
  expect(statusOf(said)).toEqual({
    on: "1a2b",
    branch: "main",
    upstream: "origin/main",
    changed: 5,
    files: ["both.md", "the plan.md", "old name.md", "new name.md", "a folder/one.md"],
  });
  expect(statusOf("# branch.oid (initial)\0# branch.head (detached)\0")).toMatchObject({
    on: "",
    branch: "",
    changed: 0,
  });
});

describe("a repository in the home", () => {
  let github: MadeUpGitHub;
  let root: string;
  let home: string;
  let repository: string;
  let standing: ReturnType<typeof keepStanding>;
  const write = (name: string, words: string) => {
    mkdirSync(path.dirname(path.join(repository, name)), { recursive: true });
    writeFileSync(path.join(repository, name), words);
  };
  const git = (...args: string[]) => github.git(repository, ...args);
  const commit = (words: string) => {
    git("add", "-A");
    git("commit", "-q", "-m", words);
  };
  const stand = () => standing.stand(home, "beans");
  const ask = () => standing.ask(home, "beans");

  beforeAll(async () => {
    github = await madeUpGitHub();
    for (const [name, value] of Object.entries(github.settings)) vi.stubEnv(name, value);
  });
  afterAll(async () => {
    vi.unstubAllEnvs();
    await github.close();
  });
  beforeEach(async () => {
    root = realpathSync(mkdtempSync(path.join(tmpdir(), "my-ux-standing-")));
    home = path.join(root, "home");
    repository = path.join(home, "github", "beans");
    mkdirSync(path.join(home, "parts"), { recursive: true });
    rmSync(path.join(github.root, "garden"), { recursive: true, force: true });
    github.put("garden/beans", { "README.md": "# Beans\n", "one.md": "one\n" });
    await keepRepositories(() => undefined).fetch(home, "garden/beans");
    standing = keepStanding();
  }, 20_000);
  afterEach(() => {
    github.now.answer = 0;
    github.now.slow = 0;
    rmSync(root, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });
  });

  test("just fetched, nothing waits; what GitHub has is not claimed before it was asked", async () => {
    expect(await stand()).toEqual({
      branch: null,
      last: git("rev-parse", "HEAD"),
      toCommit: 0,
      files: [],
      toPush: 0,
      there: null,
    });
    expect((await ask()).there).toMatchObject({ fresh: 0 });
    // kept, so that the next look has it too
    expect((await stand()).there).toMatchObject({ fresh: 0 });
  });

  test("what waits to be committed, and to be pushed, on any branch", async () => {
    write("one.md", "one, changed\n");
    write("a folder/two.md", "two\n");
    write("a folder/three.md", "three\n");
    rmSync(path.join(repository, "README.md"));
    const now = await stand();
    expect(now.toCommit).toBe(4);
    expect(now.files.sort()).toEqual([
      "README.md",
      "a folder/three.md",
      "a folder/two.md",
      "one.md",
    ]);
    expect(now.toPush).toBe(0);
    commit("On the main one");
    expect(await stand()).toMatchObject({ toCommit: 0, toPush: 1, branch: null });
    git("switch", "-q", "-c", "draft");
    write("four.md", "four\n");
    commit("On another");
    expect(await stand()).toMatchObject({ toPush: 2, branch: "draft" });
    git("switch", "-q", "main");
    expect(await stand()).toMatchObject({ toPush: 2, branch: null });
    git("push", "-q", "origin", "main", "draft");
    expect(await stand()).toMatchObject({ toPush: 0 });
    expect((await ask()).there).toMatchObject({ fresh: 0 });
  }, 20_000);

  test("a commit made and pushed at once by somebody else leaves nothing waiting, and is told all the same", async () => {
    const before = await ask();
    write("four.md", "four\n");
    commit("Made and pushed");
    git("push", "-q", "origin", "main");
    const now = await ask();
    expect(now).toMatchObject({ toCommit: 0, toPush: 0, there: { fresh: 0 } });
    expect(now.last).toBe(git("rev-parse", "HEAD"));
    expect(now.last).not.toBe(before.last);
  }, 20_000);

  test("looking and asking write nothing into the repository", async () => {
    const all = (at: string): string[] =>
      readdirSync(at, { recursive: true, encoding: "utf8" })
        .map((name) => `${name} ${statSync(path.join(at, name)).mtimeMs}`)
        .sort();
    // a file touched, so that git would like to note down that it looked
    write("one.md", "one\n");
    github.goOn("garden/beans", { "new.md": "new\n" });
    const before = all(repository);
    await stand();
    await ask();
    await standing.inside(home, "beans");
    expect(all(repository)).toEqual(before);
  });

  test("something new on GitHub is seen, and got; a file of one's own in the way stays as it is", async () => {
    github.goOn("garden/beans", { "one.md": "one, from there\n" });
    expect((await ask()).there).toMatchObject({ fresh: null });
    write("one.md", "one, mine\n");
    await expect(standing.newest(home, "beans")).rejects.toMatchObject({ reason: "in-the-way" });
    expect(readFileSync(path.join(repository, "one.md"), "utf8")).toBe("one, mine\n");
    // its commits are here by now, only not in the folder: so many
    expect((await stand()).there).toMatchObject({ fresh: 1 });
    git("checkout", "-q", "--", "one.md");
    // a hook of the repository's own is not run
    const mark = path.join(root, "ran");
    writeFileSync(
      path.join(repository, ".git", "hooks", "post-merge"),
      `#!/bin/sh\necho ran > "${mark}"\n`,
      { mode: 0o755 },
    );
    const now = await standing.newest(home, "beans");
    expect(now).toMatchObject({ toCommit: 0, toPush: 0, there: { fresh: 0 } });
    expect(readFileSync(path.join(repository, "one.md"), "utf8")).toMatch(/^one, from there\r?\n$/);
    expect(existsSync(mark)).toBe(false);
  }, 20_000);

  test("a file git leaves out is not written over by one of its name from GitHub", async () => {
    // left out on this computer alone: elsewhere somebody can commit one of that name
    write(".git/info/exclude", "*.local.md\n");
    write("plan.local.md", "my own plan\n");
    github.goOn("garden/beans", { "plan.local.md": "somebody's\n" });
    await expect(standing.newest(home, "beans")).rejects.toMatchObject({ reason: "in-the-way" });
    expect(readFileSync(path.join(repository, "plan.local.md"), "utf8")).toBe("my own plan\n");
  }, 20_000);

  test("where both sides went on, neither is touched", async () => {
    github.goOn("garden/beans", { "there.md": "there\n" });
    write("here.md", "here\n");
    commit("Here");
    const at = git("rev-parse", "HEAD");
    await expect(standing.newest(home, "beans")).rejects.toMatchObject({ reason: "apart" });
    expect(git("rev-parse", "HEAD")).toBe(at);
    expect(git("status", "--porcelain")).toBe("");
    expect(await stand()).toMatchObject({ toPush: 1, there: { fresh: 1 } });
  });

  test("GitHub not reached, or showing none: said, and what this computer knows still stands", async () => {
    write("here.md", "here\n");
    commit("Here");
    github.now.answer = 503;
    expect(await ask()).toMatchObject({ toPush: 1, there: { why: "offline" } });
    github.now.answer = 0;
    renameSync(
      path.join(github.root, "garden", "beans.git"),
      path.join(github.root, "garden", "elsewhere.git"),
    );
    expect(await ask()).toMatchObject({ toPush: 1, there: { why: "not-found" } });
  });

  test("while GitHub is waited for, the repository's folder is held by nobody", async () => {
    github.now.slow = 1200;
    const asked = ask();
    await vi.waitFor(() => expect(github.now.waiting).toBe(1), 15_000);
    // Windows refuses this while a program stands in the folder
    renameSync(repository, `${repository} (elsewhere)`);
    renameSync(`${repository} (elsewhere)`, repository);
    expect((await asked).there).toMatchObject({ fresh: 0 });
  }, 30_000);

  test("a folder that is no repository is not taken for the home around it", async () => {
    github.git(home, "init", "-q");
    rmSync(path.join(repository, ".git"), { recursive: true, force: true });
    await expect(stand()).rejects.toMatchObject({ reason: "no-history" });
    // half a repository: git would look for one above
    mkdirSync(path.join(repository, ".git"));
    await expect(stand()).rejects.toMatchObject({ reason: "git" });
    for (const name of ["peas", "../beans", ".."])
      await expect(standing.stand(home, name)).rejects.toMatchObject({ reason: "missing" });
  });

  test("opened: its commits, newest first, those that wait marked; its README", async () => {
    for (const n of [1, 2]) {
      write("n.md", `${n}\n`);
      commit(`Number ${n}`);
    }
    const inside = await standing.inside(home, "beans");
    expect(inside.commits.map((c) => [c.words, c.waits])).toEqual([
      ["Number 2", true],
      ["Number 1", true],
      ["The first", false],
    ]);
    expect(Date.parse(inside.commits[0]?.when ?? "")).toBeGreaterThan(Date.now() - 60_000);
    expect(inside.count).toBe(3);
    expect(inside.readme).toEqual({ name: "README.md", text: expect.stringMatching(/^# Beans/) });
    write("README.md", "x".repeat(50_000));
    expect((await standing.inside(home, "beans")).readme?.text).toHaveLength(20_000);
    rmSync(path.join(repository, "README.md"));
    expect((await standing.inside(home, "beans")).readme).toBeNull();
  });

  test("the home itself stands like a repository, without those it holds; and reads no more than its own", async () => {
    const own = (...args: string[]) => github.git(home, ...args);
    writeFileSync(path.join(home, "CLAUDE.md"), "@AGENTS.md\n");
    writeFileSync(path.join(home, "AGENTS.md"), "Rules.\n");
    writeFileSync(path.join(home, ".gitignore"), "/github/\n");
    await expect(standing.stand(home, ".")).rejects.toMatchObject({ reason: "missing" });
    own("init", "-q", "-b", "main");
    own("add", "-A");
    own("commit", "-q", "-m", "My home");
    github.put("garden/home", { "x.md": "x\n" });
    own("remote", "add", "origin", "https://github.com/garden/home");
    write("one.md", "changed in a repository\n");
    writeFileSync(path.join(home, "AGENTS.md"), "More rules.\n");
    expect(await standing.stand(home, ".")).toMatchObject({
      branch: null,
      toCommit: 1,
      files: ["AGENTS.md"],
      toPush: 1,
    });
    const inside = await standing.inside(home, ".");
    expect(inside.commits.map((c) => c.words)).toEqual(["My home"]);
    expect(inside.home).toEqual([]);
    expect(inside.reads.map((r) => [r.path, r.by])).toEqual([
      ["CLAUDE.md", "claude"],
      ["AGENTS.md", "every"],
    ]);
    // GitHub has another history under its name: it is asked, and says so
    expect((await standing.ask(home, ".")).there).toMatchObject({ fresh: null });
    expect(await standing.folder(home, ".")).toBe(realpathSync.native(home));
  });

  test("a repository without a commit yet stands, empty", async () => {
    rmSync(path.join(repository, ".git"), { recursive: true, force: true });
    git("init", "-q", "-b", "main");
    expect(await stand()).toMatchObject({ toCommit: 2, toPush: 0, branch: null, last: null });
    expect(await standing.inside(home, "beans")).toMatchObject({ commits: [], count: 0 });
  });
});

describe("what an AI reads that starts in a repository", () => {
  let home: string;
  let repository: string;
  const put = (at: string, name: string, words: string) => {
    mkdirSync(path.dirname(path.join(at, name)), { recursive: true });
    writeFileSync(path.join(at, name), words);
  };
  beforeEach(() => {
    home = realpathSync(mkdtempSync(path.join(tmpdir(), "my-ux-reads-")));
    repository = path.join(home, "github", "beans");
    mkdirSync(repository, { recursive: true });
  });
  afterEach(() => rmSync(home, { recursive: true, force: true }));

  test("the home's rules first, with what they bring in; then the repository's own", async () => {
    put(home, "CLAUDE.md", "@AGENTS.md\n");
    put(home, "AGENTS.md", "@brains/rules.md\n");
    put(home, "brains/rules.md", "Rules.\n");
    put(repository, "CLAUDE.md", "@AGENTS.md\n@gone.md\n");
    put(repository, "AGENTS.md", "Beans.\n");
    expect(await startReads(home, repository)).toEqual({
      home: ["CLAUDE.md", "AGENTS.md", "brains/rules.md"],
      reads: [
        { path: "CLAUDE.md", by: "claude", there: true },
        { path: "AGENTS.md", by: "every", there: true },
        { path: "gone.md", by: "claude", there: false },
      ],
    });
  });

  test("an AGENTS.md alone is passed over by Claude where a CLAUDE.md stands above it, and read where none does", async () => {
    put(home, "CLAUDE.md", "@AGENTS.md\n");
    put(home, "AGENTS.md", "Mine.\n");
    put(repository, "AGENTS.md", "Beans.\n");
    expect((await startReads(home, repository)).reads).toEqual([
      { path: "AGENTS.md", by: "not-claude", there: true },
    ]);
    rmSync(path.join(home, "CLAUDE.md"));
    expect(await startReads(home, repository)).toEqual({
      home: ["AGENTS.md"],
      reads: [{ path: "AGENTS.md", by: "every", there: true }],
    });
    // one in `.claude/` counts as one
    put(repository, ".claude/CLAUDE.md", "Beans.\n");
    expect(await startReads(home, repository)).toEqual({
      home: [],
      reads: [
        { path: ".claude/CLAUDE.md", by: "claude", there: true },
        { path: "AGENTS.md", by: "not-claude", there: true },
      ],
    });
  });
});
