import { execFileSync } from "node:child_process";
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { keepCommitting } from "../../src/main/github/committing";
import { keepRepositories } from "../../src/main/github/fetching";
import { keepLooking, linesIn } from "../../src/main/github/looking";
import type { FileLines } from "../../src/shared/github";
import { type MadeUpGitHub, madeUpGitHub } from "../github/github";

// A look inside a file and into the history, a file put back, a commit taken back: git itself, in
// a repository fetched from a made-up GitHub into a scratch home.

test("a patch is read place by place, its lines counted, not guessed", () => {
  const patch = [
    "diff --git a/a.md b/a.md",
    "--- a/a.md",
    "+++ b/a.md",
    "@@ -1,3 +1,4 @@",
    " One",
    "-Two",
    "+Two, and more\r",
    // lines of the file that look like a patch's own
    "+@@ -1 +1 @@",
    " -- three",
    "\\ No newline at end of file",
    "@@ -20 +21,0 @@ a heading",
    "--- gone",
    "",
  ].join("\n");
  expect(linesIn(patch)).toEqual({
    more: 0,
    places: [
      {
        was: 1,
        now: 1,
        lines: [
          { kind: "same", text: "One" },
          { kind: "gone", text: "Two" },
          { kind: "new", text: "Two, and more" },
          { kind: "new", text: "@@ -1 +1 @@" },
          { kind: "same", text: "-- three" },
        ],
      },
      { was: 20, now: 21, lines: [{ kind: "gone", text: "-- gone" }] },
    ],
  });
  const long = linesIn(`@@ -0,0 +1,2000 @@\n${"+x\n".repeat(1999)}+${"y".repeat(9000)}\n`);
  expect(long.places[0]?.lines).toHaveLength(1500);
  expect(long.more).toBe(500);
  expect(linesIn(`@@ -0,0 +1 @@\n+${"y".repeat(9000)}\n`).places[0]?.lines[0]?.text).toHaveLength(
    4001,
  );
});

// git is started dozens of times in each: a computer with much to do takes its time
describe("in a repository", { timeout: 40_000 }, () => {
  let github: MadeUpGitHub;
  let root: string;
  let home: string;
  let repository: string;
  let bin: string;
  let looking: ReturnType<typeof keepLooking>;
  let committing: ReturnType<typeof keepCommitting>;
  const at = (...name: string[]) => path.join(repository, ...name);
  const write = (name: string, words: string | Buffer) => {
    mkdirSync(path.dirname(at(name)), { recursive: true });
    writeFileSync(at(name), words);
  };
  const git = (...args: string[]) => github.git(repository, ...args);
  const lines = (file: string, commit: string | null = null) =>
    looking.lines(home, "beans", file, commit);
  const undo = (file: string) => committing.undo(home, "beans", file);
  const takeBack = (id = git("rev-parse", "HEAD")) => committing.takeBack(home, "beans", id);
  const commit = (words: string) => {
    git("add", "-A");
    git("commit", "-q", "-m", words);
  };
  /** The lines that come and go, as one would read them. */
  const told = (said: FileLines) =>
    said.what === "text"
      ? said.places.flatMap((p) =>
          p.lines
            .filter((l) => l.kind !== "same")
            .map((l) => (l.kind === "new" ? "+" : "-") + l.text),
        )
      : said;
  /** Every file git keeps of its own, to see that a look leaves none. */
  const kept = () =>
    readdirSync(at(".git"), { recursive: true, encoding: "utf8" })
      .filter((f) => !f.endsWith("ORIG_HEAD"))
      .sort();

  beforeAll(async () => {
    github = await madeUpGitHub();
    appendFileSync(
      github.settings.GIT_CONFIG_GLOBAL,
      "[user]\n\tname = Someone\n\temail = someone@example.com\n",
    );
    for (const [name, value] of Object.entries(github.settings)) vi.stubEnv(name, value);
  });
  afterAll(async () => {
    vi.unstubAllEnvs();
    await github.close();
  });
  beforeEach(async () => {
    rmSync(path.join(github.root, "garden/beans.git"), { recursive: true, force: true });
    github.put("garden/beans", {
      "README.md": "# Beans\n\nWhat grows.\n",
      "beds/one [1].md": "One\n",
      "old.md": "Old\n",
    });
    root = mkdtempSync(path.join(tmpdir(), "my-ux-looking-"));
    home = path.join(root, "home");
    bin = path.join(root, "bin");
    mkdirSync(path.join(home, "parts"), { recursive: true });
    mkdirSync(bin);
    await keepRepositories(() => undefined).fetch(home, "garden/beans");
    repository = path.join(home, "github", "beans");
    looking = keepLooking();
    committing = keepCommitting(undefined, async (full) =>
      renameSync(full, path.join(bin, path.basename(full))),
    );
  });
  afterEach(() => rmSync(root, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 }));

  test("a file that waits, line by line: changed, new, gone, empty, no text; and nothing is written by looking", async () => {
    write("README.md", "# Beans\n\nWhat grows, and when.\n");
    write("beds/two [2].md", "Two\nrows\n");
    write("empty.md", "");
    write("picture.png", Buffer.from([0x89, 0x50, 0, 1, 2, 3]));
    rmSync(at("old.md"));
    const before = kept();
    expect(told(await lines("README.md"))).toEqual(["-What grows.", "+What grows, and when."]);
    expect(told(await lines("beds/two [2].md"))).toEqual(["+Two", "+rows"]);
    expect(told(await lines("old.md"))).toEqual(["-Old"]);
    expect(await lines("empty.md")).toEqual({ what: "text", places: [], more: 0 });
    expect(await lines("picture.png")).toEqual({ what: "no-text", was: null, now: 6 });
    write("large.txt", "x\n".repeat(1_200_000));
    expect(await lines("large.txt")).toMatchObject({ what: "too-large", was: null });
    const { files } = await committing.changes(home, "beans");
    expect(files.find((f) => f.path === "README.md")?.lines).toEqual({ new: 1, gone: 1 });
    expect(files.find((f) => f.path === "old.md")?.lines).toEqual({ new: 0, gone: 1 });
    expect(files.find((f) => f.path === "picture.png")?.lines).toBeUndefined();
    await committing.inWords(home, "beans", ["README.md"]);
    expect(kept()).toEqual(before);
    // only what waits is looked into, and nothing outside the repository
    for (const file of ["beds/one [1].md", "../../my.ux.json", "/etc/hosts", ""])
      await expect(lines(file), file).rejects.toMatchObject({ reason: "changed" });
  });

  test("the history, page by page, from where it was begun; and what each commit did", async () => {
    // thirty-three days, taken in by git at once
    const days = Array.from({ length: 33 }, (_, i) => {
      const [words, text] = [`Day ${i + 1}`, `# Beans\n\nDay ${i + 1}.\n`];
      return [
        "commit refs/heads/main",
        `committer Someone <someone@example.com> ${1_766_600_000 + i * 86_400} +0000`,
        `data ${words.length}\n${words}`,
        ...(i ? [] : ["from refs/heads/main^0"]),
        `M 100644 inline README.md\ndata ${text.length}\n${text}`,
      ].join("\n");
    });
    execFileSync("git", ["fast-import", "--quiet"], { cwd: repository, input: days.join("\n") });
    git("reset", "-q", "--hard");
    const first = await looking.history(home, "beans", null, 0);
    expect(first.commits).toHaveLength(30);
    expect(first.more).toBe(true);
    expect(first.commits[0]).toMatchObject({ words: "Day 33", who: "Someone", waits: true });
    // one made meanwhile moves nothing
    write("late.md", "Late\n");
    commit("Late");
    const next = await looking.history(home, "beans", first.from, 30);
    expect(next.commits.map((c) => c.words)).toEqual(["Day 3", "Day 2", "Day 1", "The first"]);
    expect(next.commits.at(-1)?.waits).toBe(false);
    expect(next.more).toBe(false);

    const day = first.commits[1]?.id ?? "";
    expect(await looking.inCommit(home, "beans", day)).toEqual({
      words: "Day 32",
      files: [{ path: "README.md", kind: "changed", lines: { new: 1, gone: 1 } }],
    });
    expect(told(await lines("README.md", day))).toEqual(["-Day 31.", "+Day 32."]);
    // the very first has nothing before it
    const root = next.commits.at(-1)?.id ?? "";
    const begun = await looking.inCommit(home, "beans", root);
    expect(begun.files.map((f) => [f.path, f.kind])).toEqual([
      ["README.md", "new"],
      ["beds/one [1].md", "new"],
      ["old.md", "new"],
    ]);
    expect(told(await lines("beds/one [1].md", root))).toEqual(["+One"]);
    for (const id of ["", "HEAD", "--all", "f".repeat(40)])
      await expect(looking.inCommit(home, "beans", id), id).rejects.toBeTruthy();
  });

  test("a file put back as it was: what stood there goes into the bin, the others stay", async () => {
    write("README.md", "All wrong\n");
    git("add", "README.md");
    write("new.md", "New\n");
    write("staged.md", "Staged\n");
    git("add", "staged.md");
    rmSync(at("beds", "one [1].md"));
    write("old.md", "Kept\n");
    await undo("README.md");
    expect(readFileSync(at("README.md"), "utf8")).toBe("# Beans\n\nWhat grows.\n");
    expect(readFileSync(path.join(bin, "README.md"), "utf8")).toBe("All wrong\n");
    await undo("new.md");
    await undo("staged.md");
    expect(existsSync(at("new.md"))).toBe(false);
    expect(readdirSync(bin).sort()).toEqual(["README.md", "new.md", "staged.md"]);
    await undo("beds/one [1].md");
    expect(readFileSync(at("beds", "one [1].md"), "utf8")).toBe("One\n");
    expect(git("status", "--porcelain")).toBe("M old.md");
    await expect(undo("README.md")).rejects.toMatchObject({ reason: "changed" });
    // the bin takes it not: nothing is lost, and it is said
    const full = keepCommitting(undefined, async () => {
      throw new Error("the bin is full");
    });
    await expect(full.undo(home, "beans", "old.md")).rejects.toMatchObject({ reason: "bin" });
    expect(readFileSync(at("old.md"), "utf8")).toBe("Kept\n");
  });

  test("a file that is gone comes back only where nothing stands in its place: what does is nobody's to delete", async () => {
    // the file became a folder with something new in it
    write("plan", "One\n");
    write("notes/a.md", "A\n");
    commit("Two more");
    rmSync(at("plan"));
    write("plan/new.md", "Never committed\n");
    await expect(undo("plan")).rejects.toMatchObject({ reason: "in-the-way" });
    expect(readFileSync(at("plan", "new.md"), "utf8")).toBe("Never committed\n");
    // the folder became a file
    rmSync(at("notes"), { recursive: true });
    write("notes", "Never committed either\n");
    await expect(undo("notes/a.md")).rejects.toMatchObject({ reason: "in-the-way" });
    expect(readFileSync(at("notes"), "utf8")).toBe("Never committed either\n");
    // out of the way, both come back
    rmSync(at("plan"), { recursive: true });
    rmSync(at("notes"));
    await undo("plan");
    await undo("notes/a.md");
    expect(git("status", "--porcelain")).toBe("");
  });

  test("a large file is not laid out to be looked at: said by its size, and the others are counted", async () => {
    write("film.mov", Buffer.alloc(3 * 1024 * 1024, 1));
    write("README.md", "# Beans\n\nWhat grows, and when.\n");
    expect(await lines("film.mov")).toEqual({
      what: "too-large",
      was: null,
      now: 3 * 1024 * 1024,
    });
    const { files } = await committing.changes(home, "beans");
    expect(files.map((f) => [f.path, f.lines])).toEqual([
      ["README.md", { new: 1, gone: 1 }],
      ["film.mov", undefined],
    ]);
  });

  test("the last commit taken back while it waits: its files wait again, its words are handed back", async () => {
    write("README.md", "# Beans\n\nWhat grows, and when.\n");
    write("new.md", "New\n");
    commit("The new one\n\nWith more to say.");
    write("later.md", "Later\n");
    expect(await takeBack()).toBe("The new one\n\nWith more to say.");
    expect(git("log", "--format=%s")).toBe("The first");
    const { files } = await committing.changes(home, "beans");
    expect(files.map((f) => [f.path, f.kind])).toEqual([
      ["README.md", "changed"],
      ["new.md", "new"],
      ["later.md", "new"],
    ]);
    expect(readFileSync(at("new.md"), "utf8")).toBe("New\n");
    // GitHub has the one before it
    await expect(takeBack()).rejects.toMatchObject({ reason: "pushed" });
    await expect(takeBack("f".repeat(40))).rejects.toMatchObject({ reason: "changed" });
    // one that joins two sides stays
    commit("Here");
    git("checkout", "-q", "-b", "side", "HEAD~1");
    git("commit", "-q", "--allow-empty", "-m", "There");
    git("checkout", "-q", "main");
    git("merge", "-q", "--no-ff", "-m", "Both", "side");
    await expect(takeBack()).rejects.toMatchObject({ reason: "joined" });
    expect(git("log", "-1", "--format=%s")).toBe("Both");
  });

  test("the very first commit is taken back too", async () => {
    rmSync(at(".git"), { recursive: true });
    git("init", "-q", "-b", "main");
    commit("The first of all");
    expect(await takeBack()).toBe("The first of all");
    expect((await committing.changes(home, "beans")).files.map((f) => f.kind)).toEqual([
      "new",
      "new",
      "new",
    ]);
    expect(await looking.history(home, "beans", null, 0)).toEqual({
      from: "",
      commits: [],
      more: false,
    });
  });
});
