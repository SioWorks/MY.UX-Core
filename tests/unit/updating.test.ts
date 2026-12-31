import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { keepUpdating } from "../../src/main/itself/updating";
import { gitHere } from "../../src/main/programs/git";
import { broughtSince, changesIn, isNewer, toldIn } from "../../src/shared/update";
import { type MadeUpGitHub, madeUpGitHub } from "../github/github";

// A newer MY.UX: what each version brings, read; and the newest one asked for, from a made-up
// GitHub, by a copy as it was fetched, one changed by hand, one that went its own way, one without
// git, and the workshop. Nothing here is changed by asking.

const CHANGES = `# What each version brings

Words before the first.

## 0.3.1

- The bar is one frame.
- Notes show what changed.

## 0.3.0
- GitHub, a module.

## 0.10.0

## Not a version

- nothing
`;

describe("what each version brings", () => {
  test("is read by its headings, and told since the version that is here", () => {
    expect(changesIn(CHANGES).map((one) => one.version)).toEqual(["0.3.1", "0.3.0", "0.10.0"]);
    const lines = ["The bar is one frame.", "Notes show what changed."];
    expect(broughtSince(CHANGES, "0.3.0", "0.3.1")).toEqual([{ version: "0.3.1", lines }]);
    expect(broughtSince(CHANGES, "0.2.0", "0.3.1").map((one) => one.version)).toEqual([
      "0.3.1",
      "0.3.0",
    ]);
    expect(broughtSince(CHANGES, "0.3.1", "0.3.1")).toEqual([]);
    expect(broughtSince("", "0.3.0", "0.3.1")).toEqual([]);
  });

  test("a version is newer by its numbers, not by its letters", () => {
    expect(isNewer("0.10.0", "0.9.2")).toBe(true);
    expect(isNewer("0.3.1", "0.3.0")).toBe(true);
    expect(isNewer("0.3.0", "0.3.0")).toBe(false);
    expect(isNewer("0.3", "0.3.0")).toBe(false);
    expect(isNewer("0.2.9", "0.3.0")).toBe(false);
  });

  test("MY.UX's own file says something of the version it carries", async () => {
    const { readFileSync } = await import("node:fs");
    const text = readFileSync("CHANGES.md", "utf8");
    const { version } = JSON.parse(readFileSync("package.json", "utf8"));
    expect(changesIn(text).map((one) => one.version)).toContain(version);
  });

  test("the README names the version it comes with", async () => {
    const { readFileSync } = await import("node:fs");
    const { version } = JSON.parse(readFileSync("package.json", "utf8"));
    const said = /This is version (\d+(?:\.\d+)+)\./.exec(readFileSync("README.md", "utf8"))?.[1];
    expect(said).toBe(version);
  });

  test("what the starter told is taken only as it tells it", () => {
    expect(toldIn('{"from":"0.3.0"}')).toEqual({ from: "0.3.0" });
    expect(toldIn('{"failed":"broken","wanted":"0.3.1"}')).toEqual({
      failed: "broken",
      wanted: "0.3.1",
    });
    for (const text of [undefined, "", "null", "{", "[]", '"x"', '{"failed":"else","wanted":"1"}'])
      expect(toldIn(text)).toBeNull();
  });
});

describe("the newest version", { timeout: 60_000 }, () => {
  let github: MadeUpGitHub;
  let root: string;
  let copy: string;
  beforeAll(async () => {
    github = await madeUpGitHub();
  });
  afterAll(() => github.close());
  const files = (version: string) => ({
    "package.json": JSON.stringify({ name: "my-ux", version }),
    "package-lock.json": `{ "version": "${version}" }\n`,
    "CHANGES.md": CHANGES,
  });
  beforeEach(() => {
    for (const [name, value] of Object.entries(github.settings)) vi.stubEnv(name, value);
    root = realpathSync(mkdtempSync(path.join(tmpdir(), "my-ux-new-")));
    copy = path.join(root, "copy");
    github.now.answer = 0;
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(root, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });
  });
  const git = (...args: string[]) => github.git(copy, ...args);
  /** A copy fetched at 0.3.0; after that, 0.3.1 is released. */
  function released(): void {
    rmSync(path.join(github.root, "SioWorks"), { recursive: true, force: true });
    github.put("SioWorks/MY.UX-Core", files("0.3.0"));
    // straight from its folder: its server answers from this very process, which waits here
    github.git(
      root,
      "clone",
      "--quiet",
      path.join(github.root, "SioWorks", "MY.UX-Core.git"),
      copy,
    );
    github.goOn("SioWorks/MY.UX-Core", files("0.3.1"));
  }
  const updating = (more: Partial<Parameters<typeof keepUpdating>[0]> = {}) =>
    keepUpdating({
      folder: copy,
      version: "0.3.0",
      workshop: false,
      git: gitHere,
      env: { MYUX_STARTER: "1" },
      ...more,
    });

  test("is told with what it brings, and nothing here is changed by asking", async () => {
    released();
    const before = [git("rev-parse", "HEAD"), git("status", "--porcelain")];
    const here = updating();
    expect(here.want()).toBe(false);
    expect(await here.look()).toEqual({
      version: "0.3.1",
      isNew: true,
      hindered: null,
      brings: [{ version: "0.3.1", lines: ["The bar is one frame.", "Notes show what changed."] }],
    });
    expect([git("rev-parse", "HEAD"), git("status", "--porcelain")]).toEqual(before);
    expect(git("log", "-1", "--format=%H", "refs/myux/next")).not.toBe(before[0]);
    expect(here.want()).toBe(true);
    expect(here.wants()).toBe(true);
  });

  test("what became of an update is told by itself once, and stands in the menu after that", async () => {
    released();
    const here = updating({ env: { MYUX_TOLD: '{"from":"0.2.0"}' } });
    // the first window, and one opened after it was closed
    const [one, other] = [await here.here(), await here.here()];
    expect([one.first, other.first]).toEqual([true, false]);
    expect(other).toEqual({ ...one, first: false });
    expect(one).toMatchObject({ version: "0.3.0", told: { from: "0.2.0" } });
  });

  test("here already, it is none", async () => {
    released();
    git("pull", "--quiet", "--ff-only");
    const here = updating({ version: "0.3.1" });
    expect(await here.look()).toMatchObject({ version: "0.3.1", isNew: false, hindered: null });
    expect(here.want()).toBe(false);
    // put right in its checks alone, under the same number: nobody is asked to update for that
    github.goOn("SioWorks/MY.UX-Core", { ...files("0.3.1"), "a-check.ts": "// mended\n" });
    expect(await here.look()).toMatchObject({ version: "0.3.1", isNew: false, hindered: null });
    expect(here.want()).toBe(false);
  });

  test("is not taken where files were changed by hand, where the copy went its own way, or nobody would bring it", async () => {
    released();
    // npm's own change to its list is nobody's work
    writeFileSync(path.join(copy, "package-lock.json"), "{}\n");
    expect(await updating().look()).toMatchObject({ isNew: true, hindered: null });
    expect(await updating({ env: {} }).look()).toMatchObject({ hindered: "by-hand" });
    writeFileSync(path.join(copy, "CHANGES.md"), "Mine\n");
    const changed = updating();
    expect(await changed.look()).toMatchObject({ isNew: true, hindered: "changed" });
    expect(changed.want()).toBe(false);
    git("commit", "--quiet", "--all", "-m", "mine");
    expect(await updating().look()).toMatchObject({ isNew: true, hindered: "apart" });
  });

  test("a copy without git, and the workshop, are told of it, and keep nothing of the asking", async () => {
    released();
    rmSync(path.join(copy, ".git"), { recursive: true, force: true, maxRetries: 8 });
    expect(await updating().look()).toMatchObject({
      version: "0.3.1",
      isNew: true,
      hindered: "no-copy",
    });
    mkdirSync(path.join(copy, ".git"));
    expect(await updating({ workshop: true, version: "0.4.0" }).look()).toMatchObject({
      version: "0.3.1",
      isNew: false,
      hindered: "workshop",
    });
  });

  test("GitHub does not answer, or there is no git: said, and nothing more", async () => {
    released();
    github.now.answer = 503;
    expect(await updating().look()).toBe("offline");
    expect(await updating({ git: async () => null }).look()).toBe("no-git");
  });

  test("the window come up is told to the starter, once", () => {
    const up = path.join(root, "up");
    updating({ env: {} }).up();
    expect(existsSync(up)).toBe(false);
    updating({ env: { MYUX_UP: up } }).up();
    expect(existsSync(up)).toBe(true);
  });
});
