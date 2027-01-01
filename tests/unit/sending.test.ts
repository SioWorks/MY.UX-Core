import {
  appendFileSync,
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  renameSync,
  rmSync,
  symlinkSync,
  truncateSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { keepCommitting } from "../../src/main/github/committing";
import { keepRepositories } from "../../src/main/github/fetching";
import { keepPushing, whyNotPushed } from "../../src/main/github/pushing";
import { keepStanding } from "../../src/main/github/standing";
import { changesOf } from "../../src/main/github/waiting";
import type { Held } from "../../src/shared/github";
import { type MadeUpGitHub, madeUpGitHub } from "../github/github";

// A commit and a push: git itself, in a repository fetched from a made-up GitHub into a scratch
// home, and pushed back there. No key here is one: it is put together from pieces.

const KEY = `sk-${"ant"}-api03-${"aB3".repeat(14)}`;

test("git's list of changes is read, each file once, with what became of it", () => {
  const a = "a".repeat(40);
  const none = "0".repeat(40);
  const said = [
    `1 .M N... 100644 100644 100644 ${a} ${a} the plan.md`,
    `1 A. N... 000000 100644 100644 ${none} ${a} added.md`,
    `1 .D N... 100644 100644 000000 ${a} ${a} gone.md`,
    // added, and gone again before anybody committed it: nothing
    `1 AD N... 000000 100644 000000 ${none} ${a} never.md`,
    // taken out of git's care, and still in the folder
    `1 D. N... 100644 000000 000000 ${a} ${none} still here.md`,
    `1 .M SC.. 160000 160000 160000 ${a} ${a} another`,
    "? new.md",
    "? still here.md",
    "? brains/Work/",
    "",
  ].join("\0");
  expect(changesOf(said)).toEqual({
    midway: false,
    files: [
      { path: "the plan.md", kind: "changed" },
      { path: "added.md", kind: "new" },
      { path: "gone.md", kind: "gone" },
      { path: "still here.md", kind: "changed" },
      { path: "another", kind: "changed", itsOwn: true },
      { path: "new.md", kind: "new" },
      { path: "brains/Work", kind: "new", itsOwn: true },
    ],
  });
  expect(changesOf(`u UU N... 1 1 1 1 ${a} ${a} ${a} both.md\0`).midway).toBe(true);
});

test("GitHub's no to a push is told apart, in its own words", () => {
  for (const [said, why] of [
    ["!\trefs/heads/main:refs/heads/main\t[rejected] (fetch first)", "behind"],
    ["! [rejected] main -> main (non-fast-forward)", "behind"],
    [
      "remote: Permission to orchard/beans.git denied to garden.\nfatal: unable to access 'https://github.com/orchard/beans.git/': The requested URL returned error: 403",
      "no-right",
    ],
    ["remote: This repository was archived so it is read-only.\nerror: 403", "no-right"],
    ["remote: error: GH006: Protected branch update failed for refs/heads/main.", "protected"],
    [
      "remote: error: GH013: Repository rule violations found for refs/heads/main.\nremote: - Changes must be made through a pull request.",
      "protected",
    ],
    [
      "remote: error: GH013: Repository rule violations found for refs/heads/main.\nremote: - Push cannot contain secrets",
      "github-key",
    ],
    [
      "remote: error: GH001: Large files detected. You may want to try Git Large File Storage",
      "too-heavy",
    ],
    ["remote: error: GH008: Your push referenced at least 1 unknown Git LFS object", "large-files"],
    [
      "! [remote rejected] main -> main (refusing to allow an OAuth App to create or update workflow `.github/workflows/check.yml` without `workflow` scope)",
      "workflow",
    ],
    ["fatal: Authentication failed for 'https://github.com/garden/beans.git/'", "sign-in"],
    ["fatal: unable to access: Could not resolve host: github.com", "offline"],
    ["something new", "git"],
  ] as const)
    expect(whyNotPushed(said), said).toBe(why);
});

// git is started dozens of times in each: a computer with much to do takes its time
describe("in a repository", { timeout: 40_000 }, () => {
  let github: MadeUpGitHub;
  let root: string;
  let home: string;
  let repository: string;
  let committing: ReturnType<typeof keepCommitting>;
  let pushing: ReturnType<typeof keepPushing>;
  const at = (...name: string[]) => path.join(repository, ...name);
  const write = (name: string, words: string) => {
    mkdirSync(path.dirname(at(name)), { recursive: true });
    writeFileSync(at(name), words);
  };
  const git = (...args: string[]) => github.git(repository, ...args);
  const there = (...args: string[]) =>
    github.git(path.join(github.root, "garden/beans.git"), ...args);
  const waiting = async () => (await committing.changes(home, "beans")).files.map((f) => f.path);
  const commit = (files: string[], words = "What I did", seen: string | null = null) =>
    committing.commit(home, "beans", files, words, seen);
  const outgoing = () => pushing.outgoing(home, "beans");
  const push = async (seen: string | null = null) =>
    pushing.push(home, "beans", await outgoing(), seen);
  const no = (reason: string) => ({ reason });
  /** What GitHub says no with, from now on. */
  const says = (words: string) => {
    const hook = path.join(github.root, "garden/beans.git/hooks/pre-receive");
    mkdirSync(path.dirname(hook), { recursive: true });
    writeFileSync(hook, `#!/bin/sh\necho "${words}" >&2\nexit 1\n`);
    chmodSync(hook, 0o755);
  };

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
    github.put("garden/beans", { "README.md": "# Beans\n", "beds/one.md": "One\n" });
    root = mkdtempSync(path.join(tmpdir(), "my-ux-sending-"));
    home = path.join(root, "home");
    mkdirSync(path.join(home, "parts"), { recursive: true });
    await keepRepositories(() => undefined).fetch(home, "garden/beans");
    repository = path.join(home, "github", "beans");
    committing = keepCommitting();
    pushing = keepPushing();
  });
  afterEach(() => rmSync(root, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 }));

  test("a commit takes the files ticked, whatever their names, and leaves the others as they were", async () => {
    write("README.md", "# Beans\n\nBed by bed.\n");
    rmSync(at("beds", "one.md"));
    write("beds/two & a [x].md", "Two\n");
    write("later.md", "Not yet\n");
    // laid ready by hand, and not ticked: it stays laid ready
    write("ready.md", "Ready\n");
    git("add", "ready.md");
    expect((await waiting()).sort()).toEqual(
      ["README.md", "beds/one.md", "beds/two & a [x].md", "later.md", "ready.md"].sort(),
    );
    const words = "The second bed\n\nThe first one is gone.\n# Not a note to git";
    expect(await commit(["README.md", "beds/one.md", "beds/two & a [x].md"], words)).toBeNull();
    expect(git("log", "-1", "--format=%B").trim()).toBe(words);
    expect(git("log", "-1", "--format=%an <%ae>")).toBe("Someone <someone@example.com>");
    expect(git("show", "--name-status", "--format=", "HEAD").split("\n").sort()).toEqual([
      "A\tbeds/two & a [x].md",
      "D\tbeds/one.md",
      "M\tREADME.md",
    ]);
    expect(git("status", "--porcelain").split("\n").sort()).toEqual(["?? later.md", "A  ready.md"]);
    expect(git("log", "-1", "--format=%gs", "-g")).toBe("commit: The second bed");
  });

  test("a file half laid ready, one moved, one git is to keep no longer", async () => {
    // laid ready, and written on since: what stands in the folder goes in
    write("README.md", "half\n");
    git("add", "README.md");
    write("README.md", "whole\n");
    renameSync(at("beds", "one.md"), at("beds", "first.md"));
    git("add", "-A", "beds");
    expect(await commit(await waiting())).toBeNull();
    expect(git("show", "HEAD:README.md")).toBe("whole");
    expect(git("ls-tree", "-r", "--name-only", "HEAD").split("\n")).toEqual([
      "README.md",
      "beds/first.md",
    ]);
    expect(git("status", "--porcelain")).toBe("");
    // left out from now on, and still in the folder
    write(".gitignore", "beds/\n");
    git("rm", "-q", "--cached", "beds/first.md");
    expect(await commit(await waiting())).toBeNull();
    expect(git("ls-tree", "-r", "--name-only", "HEAD")).toBe(".gitignore\nREADME.md");
    expect(existsSync(at("beds", "first.md"))).toBe(true);
    expect(git("status", "--porcelain")).toBe("");
  });

  test("something that looks like a key holds it back; seen, it goes through, and only that", async () => {
    write("beds/notes.md", `One\nTwo ${KEY}\n`);
    const before = git("rev-parse", "HEAD");
    const held = (await commit(["beds/notes.md"])) as Held;
    expect(held.finds).toEqual([
      { path: "beds/notes.md", line: 2, what: "a key for Claude", shown: "sk-ant-a…" },
    ]);
    expect(git("rev-parse", "HEAD")).toBe(before);
    expect(git("status", "--porcelain")).toBe("?? beds/notes.md");
    // nothing of it is handed to an AI either
    expect(await committing.inWords(home, "beans", ["beds/notes.md"])).toBeNull();
    // another key since: what was seen is not what is there
    write("beds/notes.md", `One\nTwo ${KEY}\nThree ${KEY}x\n`);
    expect((await commit(["beds/notes.md"], "Notes", held.mark))?.count).toBe(2);
    write("beds/notes.md", `One\nTwo ${KEY}\n`);
    expect(await commit(["beds/notes.md"], "Notes", held.mark)).toBeNull();
    // there already, it is not new: a line beside it goes in unasked
    write("beds/notes.md", `One\nTwo ${KEY}\nThree\n`);
    expect(await commit(["beds/notes.md"])).toBeNull();
  });

  test("refused, it changes nothing: no words, nothing ticked, changed meanwhile, half done, on no branch, nobody named", async () => {
    write("two.md", "Two\n");
    const stood = () => [git("rev-parse", "HEAD"), git("status", "--porcelain")].join("\n");
    const before = stood();
    await expect(commit(["two.md"], "  \n ")).rejects.toMatchObject(no("no-words"));
    await expect(commit([])).rejects.toMatchObject(no("nothing"));
    await expect(commit(["two.md", "../../my.ux.json"])).rejects.toMatchObject(no("changed"));
    await expect(commit(["README.md"])).rejects.toMatchObject(no("changed"));
    const lock = at(".git", "index.lock");
    writeFileSync(lock, "");
    await expect(commit(["two.md"])).rejects.toMatchObject(no("at-work"));
    rmSync(lock);
    writeFileSync(at(".git", "MERGE_HEAD"), `${git("rev-parse", "HEAD")}\n`);
    await expect(commit(["two.md"])).rejects.toMatchObject(no("midway"));
    rmSync(at(".git", "MERGE_HEAD"));
    git("checkout", "-q", "--detach");
    await expect(commit(["two.md"])).rejects.toMatchObject(no("no-branch"));
    git("checkout", "-q", "main");
    git("config", "user.email", "");
    git("config", "user.name", "");
    await expect(commit(["two.md"])).rejects.toMatchObject(no("who"));
    git("config", "--unset", "user.email");
    git("config", "--unset", "user.name");
    expect(stood()).toBe(before);
    // larger than GitHub takes: said before it is in git for good
    writeFileSync(at("film.mov"), "");
    truncateSync(at("film.mov"), 101 * 1024 * 1024);
    await expect(commit(["film.mov"])).rejects.toMatchObject(no("too-heavy"));
  });

  test("closed in the middle of it, MY.UX has something to wait for: the commit is made to its end", async () => {
    write("two.md", "Two\n");
    write("three.md", "Three\n");
    expect(committing.busy()).toBe(false);
    const made = commit(["two.md"], "To its end");
    // from the moment it is asked for, not only once git is at work
    expect(committing.busy()).toBe(true);
    await committing.finished();
    expect(git("log", "-1", "--format=%s")).toBe("To its end");
    expect(git("status", "--porcelain")).toBe("?? three.md");
    expect(committing.busy()).toBe(false);
    expect(await made).toBeNull();
    // one that is refused keeps nobody waiting
    const refused = expect(commit(["gone.md"])).rejects.toMatchObject(no("changed"));
    await committing.finished();
    await refused;
    expect(committing.busy()).toBe(false);
    // and the two others that change a repository count as well
    const back = committing.takeBack(home, "beans", git("rev-parse", "HEAD"));
    expect(committing.busy()).toBe(true);
    await committing.finished();
    expect(await back).toBe("To its end");
    const undone = committing.undo(home, "beans", "three.md");
    expect(committing.busy()).toBe(true);
    await committing.finished();
    await undone;
    expect(existsSync(at("three.md"))).toBe(false);
  });

  test("a repository in it goes in with none of its files, so not at all; its own checks are told of, and not run", async () => {
    mkdirSync(at("inner"));
    github.git(at("inner"), "init", "-q");
    writeFileSync(at("inner", "a.md"), "A\n");
    github.git(at("inner"), "add", "-A");
    github.git(at("inner"), "commit", "-q", "-m", "In it");
    write("two.md", "Two\n");
    const now = await committing.changes(home, "beans");
    expect(now.checks).toBe(false);
    expect(now.files).toContainEqual({ path: "inner", kind: "new", itsOwn: true });
    await expect(commit(["inner"])).rejects.toMatchObject(no("changed"));

    write(".hooks/pre-commit", "#!/bin/sh\necho ran > ran.txt\nexit 1\n");
    chmodSync(at(".hooks", "pre-commit"), 0o755);
    git("config", "core.hooksPath", ".hooks");
    expect((await committing.changes(home, "beans")).checks).toBe(true);
    expect(await commit(["two.md"])).toBeNull();
    expect(existsSync(at("ran.txt"))).toBe(false);
  });

  test("the first commit of a repository; and one in the home itself", async () => {
    rmSync(at(".git"), { recursive: true });
    git("init", "-q", "-b", "main");
    expect(await commit(await waiting(), "The first")).toBeNull();
    expect(git("log", "--format=%s")).toBe("The first");
    expect(git("status", "--porcelain")).toBe("");

    github.git(home, "init", "-q", "-b", "main");
    github.git(home, "remote", "add", "origin", "https://github.com/garden/home");
    writeFileSync(path.join(home, ".gitignore"), "/github/\n");
    const { files } = await committing.changes(home, ".");
    expect(files.map((f) => f.path)).toEqual([".gitignore", "parts/github/github.json"]);
    expect(
      await committing.commit(
        home,
        ".",
        files.map((f) => f.path),
        "Home",
        null,
      ),
    ).toBeNull();
    expect(github.git(home, "log", "--format=%s")).toBe("Home");
  });

  test("what an AI is told: the names, the lines, the earlier words, none of it without end", async () => {
    write("README.md", "# Beans\n\nBed by bed.\n");
    write("long.md", "x\n".repeat(60_000));
    const said = (await committing.inWords(home, "beans", ["README.md", "long.md"])) ?? "";
    expect(said).toContain("<earlier>\nThe first\n</earlier>");
    expect(said).toContain("changed: README.md\nnew: long.md");
    expect(said).toContain("+Bed by bed.");
    expect(said).toContain("[cut]");
    expect(said.length).toBeLessThan(20_000);
    expect(git("status", "--porcelain").split("\n")).toHaveLength(2);
  });

  test("a push takes along what was shown, to the branch of its name, and nothing made since", async () => {
    write("two.md", "Two\n");
    await commit(["two.md"], "The second");
    const shown = await outgoing();
    expect(shown).toMatchObject({
      to: "garden/beans",
      branch: "main",
      first: true,
      known: true,
      count: 1,
      others: 0,
      checks: false,
      commits: [{ words: "The second" }],
    });
    write("three.md", "Three\n");
    await commit(["three.md"], "The third");
    expect(await pushing.push(home, "beans", shown, null)).toBeNull();
    expect(there("log", "--format=%s", "main").split("\n")).toEqual(["The second", "The first"]);
    const standing = keepStanding();
    expect(await standing.ask(home, "beans")).toMatchObject({ toPush: 1, there: { fresh: 0 } });
    expect(await push()).toBeNull();
    expect((await standing.ask(home, "beans")).toPush).toBe(0);
    await expect(push()).rejects.toMatchObject(no("nothing"));
  });

  test("a branch GitHub does not know yet goes there under its own name, whatever it follows", async () => {
    git("checkout", "-q", "-b", "winter", "--track", "origin/main");
    write("two.md", "Two\n");
    await commit(["two.md"], "Winter");
    git("branch", "-q", "other");
    git("checkout", "-q", "other");
    git("commit", "-q", "--allow-empty", "-m", "Elsewhere");
    git("checkout", "-q", "winter");
    expect(await outgoing()).toMatchObject({
      branch: "winter",
      first: false,
      known: false,
      count: 1,
      others: 1,
    });
    expect(await push()).toBeNull();
    expect(there("log", "--format=%s", "winter").split("\n")[0]).toBe("Winter");
    expect(there("log", "--format=%s", "main")).toBe("The first");
    expect(there("branch", "--format=%(refname:short)").split("\n")).toEqual(["main", "winter"]);
  });

  test("a push goes to the branch that was shown, or not at all", async () => {
    const all = () => there("for-each-ref", "--format=%(refname:short) %(subject)").split("\n");
    git("checkout", "-q", "-b", "a-try");
    write("two.md", "Two\n");
    await commit(["two.md"], "Only a try");
    const shown = await outgoing();
    expect(shown).toMatchObject({ branch: "a-try", first: false, count: 1 });
    // somebody at work here brings it into the first branch meanwhile: as many commits wait, the same ones
    git("checkout", "-q", "main");
    git("merge", "-q", "--ff-only", "a-try");
    expect(await outgoing()).toMatchObject({ branch: "main", count: 1, upTo: shown.upTo });
    await expect(pushing.push(home, "beans", shown, null)).rejects.toMatchObject(no("changed"));
    expect(all()).toEqual(["main The first"]);
    // nor to another repository than the one that was named
    const { to: _, ...rest } = await outgoing();
    await expect(
      pushing.push(home, "beans", { ...rest, to: "garden/peas" }, null),
    ).rejects.toMatchObject(no("changed"));
    // shown anew, it goes where it says
    expect(await push()).toBeNull();
    expect(all()).toEqual(["main Only a try"]);
  });

  test("GitHub went on: it says no, nothing is written over", async () => {
    write("two.md", "Two\n");
    await commit(["two.md"], "Here");
    github.goOn("garden/beans", { "there.md": "There\n" }, "There");
    await expect(push()).rejects.toMatchObject(no("behind"));
    expect(there("log", "--format=%s", "main").split("\n")).toEqual(["There", "The first"]);
    // even where the person's git is told to force every push
    git("config", "remote.origin.push", "+refs/heads/*:refs/heads/*");
    git("config", "push.default", "matching");
    await expect(push()).rejects.toMatchObject(no("behind"));
    expect(there("log", "-1", "--format=%s", "main")).toBe("There");
  });

  test("a key in any commit on its way holds it back, taken out again later or not", async () => {
    // made by somebody else than MY.UX, which would have stopped it
    write("notes.md", `${KEY}\n`);
    git("add", "-A");
    git("commit", "-q", "-m", "With a key");
    write("notes.md", "Nothing\n");
    git("commit", "-q", "-a", "-m", "And without");
    const held = await push();
    expect(held?.finds).toEqual([
      { path: "notes.md", line: 1, what: "a key for Claude", shown: "sk-ant-a…" },
    ]);
    expect(there("log", "--format=%s", "main")).toBe("The first");
    expect(await push(held?.mark)).toBeNull();
    expect(there("log", "-1", "--format=%s", "main")).toBe("And without");
  });

  test("a key written while two sides were joined holds it back too", async () => {
    const byHand = (words: string) => {
      git("add", "-A");
      git("commit", "-q", "-m", words);
    };
    const key = ["sk", "ant", "made-up-0123456789abcdef"].join("-");
    write("both.md", "one\ntwo\n");
    byHand("Both");
    git("checkout", "-q", "-b", "other");
    write("both.md", "one\nother\n");
    byHand("Other");
    git("checkout", "-q", "main");
    write("both.md", "one\nmine\n");
    byHand("Mine");
    try {
      git("merge", "-q", "other");
    } catch {
      // both changed the line: settled by hand
    }
    write("both.md", `one\nmine and other\n${key}\n`);
    git("add", "-A");
    git("commit", "-q", "-m", "Joined");
    const held = await push();
    expect(held?.finds).toEqual([
      { path: "both.md", line: 3, what: "a key for Claude", shown: "sk-ant-m…" },
    ]);
  });

  test("a folder called like git's own HEAD does not hide what waits", async () => {
    write("head/a.md", "A\n");
    write("HEAD.md", "B\n");
    git("add", "-A");
    git("commit", "-q", "-m", "A folder called head");
    expect((await pushing.outgoing(home, "beans")).count).toBe(1);
  });

  test("GitHub's own rules, and a git pointed elsewhere, are said", async () => {
    write("two.md", "Two\n");
    await commit(["two.md"]);
    says("error: GH006: Protected branch update failed for refs/heads/main.");
    await expect(push()).rejects.toMatchObject(no("protected"));
    const shown = await outgoing();
    git("config", "remote.origin.pushurl", "https://github.com/orchard/beans");
    await expect(outgoing()).rejects.toMatchObject(no("elsewhere"));
    await expect(pushing.push(home, "beans", shown, null)).rejects.toMatchObject(no("elsewhere"));
    git("config", "--unset", "remote.origin.pushurl");
    for (const upTo of ["f".repeat(40), "--force"])
      await expect(pushing.push(home, "beans", { ...shown, upTo }, null)).rejects.toMatchObject(
        no("changed"),
      );
  });

  test.skipIf(process.platform === "win32")("a shortcut goes in as one", async () => {
    symlinkSync(path.join(root, "elsewhere"), at("away"));
    expect(await commit(["away"])).toBeNull();
    expect(git("show", "HEAD:away")).toBe(path.join(root, "elsewhere"));
  });
});
