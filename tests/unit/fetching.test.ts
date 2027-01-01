import { randomBytes } from "node:crypto";
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { comingName } from "../../src/main/disk/coming";
import {
  clearAside,
  keepRepositories,
  startsNothing,
  stepOf,
  whyNot,
} from "../../src/main/github/fetching";
import { gitHere } from "../../src/main/programs/git";
import { onGitHub, type Repositories, sameRepository } from "../../src/shared/github";
import { type MadeUpGitHub, madeUpGitHub } from "../github/github";

// A repository fetched: a link read in every way GitHub gives one; git's words read; and git itself
// fetching from a made-up GitHub into a scratch home — whole, or nothing of it.

describe("a link to a repository", () => {
  test("is read in every way GitHub gives it", () => {
    for (const link of [
      "https://github.com/garden/beans",
      "https://github.com/garden/beans.git",
      "https://github.com/garden/beans/",
      "https://www.github.com/garden/beans/tree/main/src?tab=readme#top",
      "http://github.com/garden/beans/issues/12",
      "github.com/garden/beans",
      "  <https://github.com/garden/beans>\n",
      "git@github.com:garden/beans.git",
      "ssh://git@github.com/garden/beans.git",
      "ssh://git@github.com:22/garden/beans.git",
      "git clone https://github.com/garden/beans.git",
      "gh repo clone garden/beans",
      "garden/beans",
    ])
      expect(onGitHub(link), link).toEqual({
        owner: "garden",
        name: "beans",
        link: "https://github.com/garden/beans",
      });
    expect(onGitHub("github.com/Some_Firm/my.site-2")?.name).toBe("my.site-2");
  });

  test("keeps no name and no password that stood before the address", () => {
    const read = onGitHub(
      `https://${["someone:made-up-word", "github.com"].join("@")}/garden/beans`,
    );
    expect(read?.link).toBe("https://github.com/garden/beans");
  });

  test("that names no repository on GitHub is none", () => {
    for (const link of [
      "",
      "beans",
      "https://github.com",
      "https://github.com/garden",
      "https://gitlab.com/garden/beans",
      "https://github.com.example.com/garden/beans",
      "https://example.com/github.com/garden/beans",
      "https://github.com/garden/..",
      "https://github.com/garden/.git",
      "https://github.com/--upload-pack=x/beans",
      "https://github.com/garden/be ans",
      "file:///home/garden/beans",
      "../garden/beans",
      "/garden/beans",
    ])
      expect(onGitHub(link), link).toBeNull();
  });

  test("is the same repository whatever its capitals and its form", () => {
    expect(
      sameRepository("git@github.com:Garden/Beans.git", "https://github.com/garden/beans"),
    ).toBe(true);
    expect(sameRepository("github.com/garden/beans", "github.com/garden/peas")).toBe(false);
  });
});

describe("git's words", () => {
  test("say how far it is", () => {
    expect(stepOf("remote: Counting objects: 100% (3/3), done.")).toBeNull();
    expect(stepOf("Receiving objects:   7% (1/14)\rReceiving objects:  45% (6/14)")).toEqual({
      step: "receiving",
      percent: 45,
    });
    for (const words of [
      "Receiving objects: 100% (14/14), done.",
      "Resolving deltas:  12% (1/8)",
      "Updating files:  80% (8/10)",
    ])
      expect(stepOf(words)).toEqual({ step: "unpacking", percent: 100 });
  });

  test("say why it did not come", () => {
    const at = "https://github.com/garden/beans.git/";
    for (const [said, why] of [
      [
        "fatal: could not read Username for 'https://github.com': terminal prompts disabled",
        "not-found",
      ],
      [`remote: Repository not found.\nfatal: repository '${at}' not found`, "not-found"],
      [`fatal: unable to access '${at}': The requested URL returned error: 403`, "not-found"],
      [`remote: Invalid username or token.\nfatal: Authentication failed for '${at}'`, "sign-in"],
      [
        "git@github.com: Permission denied (publickey).\nfatal: Could not read from remote repository.",
        "sign-in",
      ],
      [`fatal: unable to access '${at}': Could not resolve host: github.com`, "offline"],
      [`fatal: unable to access '${at}': Failed to connect to github.com port 443`, "offline"],
      [`fatal: unable to access '${at}': The requested URL returned error: 503`, "offline"],
      [
        "error: RPC failed; curl 18\nfatal: early EOF\nfatal: fetch-pack: invalid index-pack output",
        "offline",
      ],
      ["fatal: write error: No space left on device", "computer"],
      ["error: invalid path 'a:b.md'\nfatal: unable to checkout working tree", "files"],
      ["fatal: something new", "git"],
    ])
      expect(whyNot(said as string), said).toBe(why);
  });
});

describe("a repository fetched", { timeout: 40_000 }, () => {
  let github: MadeUpGitHub;
  let root: string;
  let home: string;
  let told: Repositories[];
  let repositories: ReturnType<typeof keepRepositories>;

  const BEANS = "https://github.com/garden/beans";
  const inGitHub = () => readdirSync(path.join(home, "github")).sort();
  const file = () => path.join(home, "parts", "github", "github.json");
  const list = () => JSON.parse(readFileSync(file(), "utf8"));
  const words = (...at: string[]) => readFileSync(path.join(home, "github", ...at), "utf8");

  beforeAll(async () => {
    github = await madeUpGitHub();
    for (const [name, value] of Object.entries(github.settings)) vi.stubEnv(name, value);
    github.put("garden/beans", { "README.md": "# Beans\n", "src/one.txt": "one\n" });
    github.put("orchard/beans", { "README.md": "# Other beans\n" });
    github.put("garden/.github", { "README.md": "# Hidden\n" });
    github.put(
      "garden/large",
      Object.fromEntries(Array.from({ length: 200 }, (_, i) => [`seed-${i}`, randomBytes(8192)])),
    );
  }, 60_000);
  afterAll(async () => {
    vi.unstubAllEnvs();
    await github.close();
  });
  beforeEach(() => {
    root = realpathSync(mkdtempSync(path.join(tmpdir(), "my-ux-fetching-")));
    home = path.join(root, "home");
    mkdirSync(path.join(home, "parts"), { recursive: true });
    told = [];
    repositories = keepRepositories((now) => told.push(now));
  });
  afterEach(async () => {
    github.now.answer = 0;
    github.letGo();
    await repositories.stop();
    rmSync(root, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });
  });

  test("is there whole, on the list, and nothing beside it", async () => {
    // before the first one there may be no list, and no folder for it
    expect(await repositories.all(home)).toEqual({
      home: null,
      repositories: [],
      coming: null,
      failed: null,
    });
    const now = await repositories.fetch(home, "github.com/garden/beans/tree/main");
    expect(now).toEqual({
      home: null,
      repositories: [{ name: "beans", link: BEANS, here: true, followed: false }],
      coming: null,
      failed: null,
    });
    expect(inGitHub()).toEqual(["beans"]);
    expect(words("beans", "README.md")).toBe("# Beans\n");
    expect(words("beans", "src", "one.txt")).toBe("one\n");
    expect(words("beans", ".git", "config")).toContain(`url = ${BEANS}.git`);
    expect(list()).toEqual({ format: 1, repositories: [{ name: "beans", link: BEANS }] });
    // told on the way: under its name first, and at the end that none is coming
    expect(told[0]?.coming).toMatchObject({ name: "beans", step: "asking" });
    expect(told.at(-1)).toEqual(now);
  });

  test("is told to set out before git begins, however quickly it is here", async () => {
    // to say how they stand git is asked where the home comes from: held up, until the list has the
    // repository, or for a second, where nothing goes on without it
    let asked = 0;
    const listed = () => existsSync(file()) && list().repositories.length > 0;
    const slow = keepRepositories(
      (now) => told.push(now),
      async () => {
        if (++asked > 1)
          for (const end = Date.now() + 1000; Date.now() < end && !listed(); )
            await new Promise((done) => setTimeout(done, 10));
        return gitHere();
      },
    );
    await slow.fetch(home, BEANS);
    expect(told[0]?.coming).toMatchObject({ name: "beans" });
    expect(told.at(-1)?.coming).toBeNull();
  }, 20_000);

  test("runs no hook it brings along", async () => {
    // a person may tell git to take every repository's own hooks; MY.UX does not
    const mark = path.join(root, "ran");
    github.put("garden/hooked", { "README.md": "# Hooked\n" });
    const hooks = path.join(root, "hooks");
    mkdirSync(hooks);
    writeFileSync(path.join(hooks, "post-checkout"), `#!/bin/sh\necho ran > "${mark}"\n`, {
      mode: 0o755,
    });
    const own = path.join(root, "gitconfig");
    writeFileSync(own, readFileSync(github.settings.GIT_CONFIG_GLOBAL, "utf8"));
    appendFileSync(own, `[core]\n\thooksPath = "${hooks.replaceAll("\\", "/")}"\n`);
    vi.stubEnv("GIT_CONFIG_GLOBAL", own);
    try {
      await repositories.fetch(home, "garden/hooked");
      expect(existsSync(mark)).toBe(false);
    } finally {
      vi.stubEnv("GIT_CONFIG_GLOBAL", github.settings.GIT_CONFIG_GLOBAL);
    }
  });

  test("stopped halfway, leaves nothing", async () => {
    github.now.hold = true;
    const coming = repositories.fetch(home, "garden/large");
    const ended = expect(coming).rejects.toMatchObject({ reason: "stopped" });
    await vi.waitFor(() => expect(told.at(-1)?.coming?.step).toBe("receiving"), 10_000);
    expect(told.at(-1)?.coming?.percent).toBeGreaterThan(0);
    // on its way it is hidden, at the side; and another waits for it
    expect(inGitHub()).toHaveLength(1);
    expect(inGitHub()[0]).toMatch(/^\..+\.myux-coming$/);
    await expect(repositories.fetch(home, BEANS)).rejects.toMatchObject({ reason: "busy" });
    await repositories.stop();
    await ended;
    expect(inGitHub()).toEqual([]);
    expect(list().repositories).toEqual([]);
    expect(told.at(-1)).toEqual({ home: null, repositories: [], coming: null, failed: null });
    // and the next one comes
    github.letGo();
    expect((await repositories.fetch(home, "garden/large")).repositories[0]?.here).toBe(true);
  }, 30_000);

  test("that did not come leaves nothing, and is said until it is let go of", async () => {
    await expect(repositories.fetch(home, "garden/nowhere")).rejects.toMatchObject({
      reason: "not-found",
    });
    expect((await repositories.all(home)).failed).toEqual({
      link: "https://github.com/garden/nowhere",
      reason: "not-found",
    });
    github.now.answer = 503;
    await expect(repositories.fetch(home, BEANS)).rejects.toMatchObject({ reason: "offline" });
    expect(inGitHub()).toEqual([]);
    expect(list().repositories).toEqual([]);
    await repositories.stop();
    expect((await repositories.all(home)).failed).toBeNull();
    await expect(repositories.fetch(home, "beans")).rejects.toMatchObject({ reason: "no-link" });
  });

  test("without git on the computer, is said", async () => {
    const none = keepRepositories(
      () => undefined,
      async () => null,
    );
    await expect(none.fetch(home, BEANS)).rejects.toMatchObject({ reason: "no-git" });
    expect(inGitHub()).toEqual([]);
  });

  test("is not fetched twice; one of the same name stands under its owner's too", async () => {
    await repositories.fetch(home, BEANS);
    await expect(repositories.fetch(home, "git@github.com:Garden/Beans.git")).rejects.toMatchObject(
      {
        reason: "listed",
      },
    );
    await repositories.fetch(home, "orchard/beans");
    await repositories.fetch(home, "garden/.github");
    expect(inGitHub()).toEqual(["beans", "garden-.github", "orchard-beans"]);
    expect(words("orchard-beans", "README.md")).toBe("# Other beans\n");
    expect(list().repositories.map((p: { name: string }) => p.name)).toEqual([
      "beans",
      "orchard-beans",
      "garden-.github",
    ]);
  });

  test("taken out of the home: its folder into the bin, whole, and off the list", async () => {
    await repositories.fetch(home, BEANS);
    await repositories.fetch(home, "orchard/beans");
    const bin: string[] = [];
    const trash = async (full: string) => {
      bin.push(path.relative(home, full));
      rmSync(full, { recursive: true });
    };
    // where the bin takes nothing, all of it stays
    await expect(
      repositories.takeOut(home, "beans", async () => {
        throw new Error("no bin on that disk");
      }),
    ).rejects.toMatchObject({ reason: "bin" });
    expect(list().repositories).toHaveLength(2);
    // neither the home itself, nor what is on no list, nor what a shortcut leads to
    mkdirSync(path.join(home, "github", "by-hand"));
    for (const name of [".", "..", "by-hand", "nobody"])
      await expect(repositories.takeOut(home, name, trash), name).rejects.toMatchObject({
        reason: "missing",
      });
    if (process.platform !== "win32") {
      const place = path.join(home, "github", "beans");
      renameSync(place, path.join(home, "beans-kept"));
      symlinkSync(path.join(home, "beans-kept"), place);
      await expect(repositories.takeOut(home, "beans", trash)).rejects.toMatchObject({
        reason: "missing",
      });
      rmSync(place);
      renameSync(path.join(home, "beans-kept"), place);
    }
    expect(bin).toEqual([]);
    expect((await repositories.takeOut(home, "beans", trash)).repositories).toEqual([
      expect.objectContaining({ name: "orchard-beans", here: true }),
    ]);
    expect(bin).toEqual([path.join("github", "beans")]);
    expect(inGitHub()).toEqual(["by-hand", "orchard-beans"]);
    await expect(repositories.takeOut(home, "beans", trash)).rejects.toMatchObject({
      reason: "missing",
    });
  });

  test("on the list and not here, comes back to its place; or is taken off", async () => {
    await repositories.fetch(home, "orchard/beans");
    await repositories.fetch(home, BEANS);
    await expect(repositories.forget(home, "beans")).rejects.toMatchObject({ reason: "listed" });
    rmSync(path.join(home, "github"), { recursive: true });
    expect((await repositories.all(home)).repositories.map((p) => p.here)).toEqual([false, false]);
    await repositories.fetch(home, BEANS);
    expect(inGitHub()).toEqual(["garden-beans"]);
    expect(list().repositories).toHaveLength(2);
    const now = await repositories.forget(home, "beans");
    expect(now.repositories).toEqual([
      { name: "garden-beans", link: BEANS, here: true, followed: false },
    ]);
    // the deck and the count at the tab hear of it, whoever took it off
    expect(told.at(-1)).toEqual(now);
  });

  test("only followed is on the list without a file; fetched, it is one like the others", async () => {
    // before the first one there is no room for them, and none is needed for git
    const without = keepRepositories(
      () => undefined,
      async () => null,
    );
    const now = await without.follow(home, "github.com/garden/beans");
    expect(now.repositories).toEqual([{ name: "beans", link: BEANS, here: false, followed: true }]);
    expect(inGitHub()).toEqual([]);
    await expect(repositories.follow(home, BEANS)).rejects.toMatchObject({ reason: "listed" });
    await expect(repositories.follow(home, "beans")).rejects.toMatchObject({ reason: "no-link" });
    // two of one name stand side by side, as those with files do
    await repositories.follow(home, "orchard/beans");
    expect(told.at(-1)?.repositories.map((p) => p.name)).toEqual(["beans", "orchard-beans"]);

    await repositories.fetch(home, BEANS);
    expect(inGitHub()).toEqual(["beans"]);
    expect(list().repositories).toEqual([
      { name: "beans", link: BEANS },
      { name: "orchard-beans", link: "https://github.com/orchard/beans", followed: true },
    ]);
    expect((await repositories.all(home)).repositories.map((p) => [p.here, p.followed])).toEqual([
      [true, false],
      [false, true],
    ]);
    // let go of, it takes nothing with it
    expect((await repositories.forget(home, "orchard-beans")).repositories).toHaveLength(1);
    expect(inGitHub()).toEqual(["beans"]);
  });

  test("several followed at once are all on the list, in their order; the same one twice is said", async () => {
    const all = ["garden/beans", "orchard/beans", "forest/moss"].map((p) =>
      repositories.follow(home, p),
    );
    const twice = expect(repositories.follow(home, BEANS)).rejects.toMatchObject({
      reason: "listed",
    });
    await Promise.all([...all, twice]);
    expect(list().repositories.map((p: { name: string }) => p.name)).toEqual([
      "beans",
      "orchard-beans",
      "moss",
    ]);
  });

  test("followed, and its files here already: on the list as it stands", async () => {
    await repositories.fetch(home, BEANS);
    writeFileSync(file(), '{ "format": 1, "repositories": [] }');
    expect((await repositories.follow(home, BEANS)).repositories).toEqual([
      { name: "beans", link: BEANS, here: true, followed: false },
    ]);
    // one whose files were brought by hand since is here, whatever the list says
    writeFileSync(
      file(),
      JSON.stringify({ format: 1, repositories: [{ name: "beans", link: BEANS, followed: true }] }),
    );
    expect((await repositories.all(home)).repositories[0]).toMatchObject({
      here: true,
      followed: false,
    });
  });

  test("already in github/, and not on the list, is put on it, and nothing in it touched", async () => {
    await repositories.fetch(home, BEANS);
    writeFileSync(file(), '{ "format": 1, "repositories": [] }');
    writeFileSync(path.join(home, "github", "beans", "mine.txt"), "not saved\n");
    const now = await repositories.fetch(home, BEANS);
    expect(now.repositories).toEqual([{ name: "beans", link: BEANS, here: true, followed: false }]);
    expect(inGitHub()).toEqual(["beans"]);
    expect(words("beans", "mine.txt")).toBe("not saved\n");
  });

  test("already in github/ with programs of its own in git's settings, is refused and not listed", async () => {
    await repositories.fetch(home, BEANS);
    writeFileSync(file(), '{ "format": 1, "repositories": [] }');
    const config = path.join(home, "github", "beans", ".git", "config");
    const plain = readFileSync(config, "utf8");
    const mark = path.join(root, "ran").replaceAll("\\", "/");
    const run = `"echo ran > '${mark}'"`;
    const folder = path.dirname(path.dirname(config));
    const refused = (what: string) =>
      expect(startsNothing("git", folder), what).rejects.toMatchObject({ reason: "own-programs" });
    await startsNothing("git", folder);
    for (const own of [
      `[filter "own"]\n\tclean = ${run}\n`,
      `[filter "own.lfs"]\n\tprocess = ${run}\n`,
      // a name everybody knows, with a program of its own under it
      `[filter "lfs"]\n\tsmudge = ${run}\n`,
      `[core]\n\tsshCommand = ${run}\n`,
      `[core]\n\tworktree = ../../../elsewhere\n`,
      `[credential]\n\thelper = ${run}\n`,
      `[credential "https://github.com"]\n\thelper = ${run}\n`,
      `[gpg "ssh"]\n\tprogram = ${run}\n`,
      `[include]\n\tpath = more\n`,
      `[includeIf "gitdir:~/"]\n\tpath = more\n`,
      `[remote "origin"]\n\tuploadpack = ${run}\n`,
      `[protocol "ext"]\n\tallow = always\n`,
    ]) {
      writeFileSync(config, plain + own);
      await refused(own);
    }
    for (const work of [repositories.fetch, repositories.follow])
      await expect(work(home, BEANS)).rejects.toMatchObject({ reason: "own-programs" });
    expect(list().repositories).toEqual([]);
    writeFileSync(config, plain);
    writeFileSync(`${config}.worktree`, `[filter "own"]\n\tclean = ${run}\n`);
    await refused("in the second file of settings");
    rmSync(`${config}.worktree`);
    expect(existsSync(mark)).toBe(false);
    // hooks are switched off for every call, and the large files' own program is this computer's
    appendFileSync(
      config,
      '[core]\n\thooksPath = .husky/_\n[filter "lfs"]\n\tclean = git-lfs clean -- %f\n\tsmudge = git-lfs smudge -- %f\n\tprocess = git-lfs filter-process\n\trequired = true\n',
    );
    expect((await repositories.fetch(home, BEANS)).repositories).toHaveLength(1);
  }, 20_000);

  test("never goes over a folder that is something else", async () => {
    // the home in git itself: its own address is not the folder's
    mkdirSync(path.join(home, ".git"));
    writeFileSync(
      path.join(home, ".git", "config"),
      '[remote "origin"]\n\turl = https://github.com/garden/home\n',
    );
    for (const name of ["beans", "garden-beans"]) {
      mkdirSync(path.join(home, "github", name), { recursive: true });
      writeFileSync(path.join(home, "github", name, "mine.txt"), "mine\n");
    }
    await expect(repositories.fetch(home, BEANS)).rejects.toMatchObject({ reason: "exists" });
    expect(inGitHub()).toEqual(["beans", "garden-beans"]);
    expect(words("beans", "mine.txt")).toBe("mine\n");
    expect(list().repositories).toEqual([]);
  });

  test("that is the home itself is not fetched into it: it is here", async () => {
    mkdirSync(path.join(home, ".git"));
    const origin = (url: string) =>
      writeFileSync(path.join(home, ".git", "config"), `[remote "origin"]\n\turl = ${url}\n`);
    origin("git@github.com:Garden/Beans.git");
    expect((await repositories.all(home)).home).toEqual({
      name: "home",
      link: "https://github.com/Garden/Beans",
    });
    await expect(repositories.fetch(home, BEANS)).rejects.toMatchObject({ reason: "home-itself" });
    expect(inGitHub()).toEqual([]);
    // one that goes elsewhere is no repository here
    origin("/a/folder/of/mine.git");
    expect((await repositories.all(home)).home).toBeNull();
  });

  test("keeps everything else the list holds, changed meanwhile too", async () => {
    mkdirSync(path.dirname(file()), { recursive: true });
    const other = { name: "peas", link: "https://github.com/garden/peas", kind: "forked" };
    writeFileSync(file(), JSON.stringify({ format: 1, note: "mine", repositories: [other, 7] }));
    github.now.hold = true;
    const coming = repositories.fetch(home, "garden/large");
    await vi.waitFor(() => expect(told.at(-1)?.coming?.step).toBe("receiving"), 10_000);
    const later = { name: "corn", link: "https://github.com/garden/corn" };
    writeFileSync(
      file(),
      JSON.stringify({ format: 1, note: "mine", repositories: [other, 7, later] }),
    );
    github.letGo();
    const now = await coming;
    expect(now.repositories.map((p) => p.name)).toEqual(["peas", "corn", "large"]);
    expect(list()).toEqual({
      format: 1,
      note: "mine",
      repositories: [other, 7, later, { name: "large", link: "https://github.com/garden/large" }],
    });
  }, 30_000);

  test("does not stay when the list cannot take it", async () => {
    github.now.hold = true;
    const coming = repositories.fetch(home, "garden/large");
    const ended = expect(coming).rejects.toMatchObject({ reason: "list" });
    await vi.waitFor(() => expect(told.at(-1)?.coming?.step).toBe("receiving"), 10_000);
    writeFileSync(file(), "{ half a li");
    github.letGo();
    await ended;
    expect(inGitHub()).toEqual([]);
    expect(readFileSync(file(), "utf8")).toBe("{ half a li");
    // a list of a later form is left alone, and nothing is fetched
    writeFileSync(file(), '{ "format": 2, "repositories": [] }');
    await expect(repositories.fetch(home, BEANS)).rejects.toMatchObject({ reason: "list" });
    await expect(repositories.all(home)).rejects.toMatchObject({ reason: "list" });
  }, 30_000);

  test("left half fetched, it is cleared away at the next start; what another MY.UX is fetching stays", async () => {
    await repositories.fetch(home, BEANS);
    const half = (name: string, age = 0) => {
      const pack = path.join(home, "github", name, ".git", "pack");
      mkdirSync(path.dirname(pack), { recursive: true });
      writeFileSync(pack, "half", { mode: 0o444 });
      const since = new Date(Date.now() - age);
      utimesSync(path.join(home, "github", name), since, since);
    };
    // a number no system gives a program
    const ended = 999_999_999;
    const days = (many: number) => many * 24 * 60 * 60_000;
    half(comingName(ended));
    const others = comingName(process.ppid);
    half(others);
    const own = comingName();
    half(own);
    // MY.UX up to 0.3.5 did not say whose it was: one of today may still be on its way
    half(".0a1b2c3d.myux-coming");
    half(".1a1b2c3d.myux-coming", days(2));
    // its program's number belongs to another one by now
    half(comingName(process.ppid), days(2));
    mkdirSync(path.join(home, "github", ".mine"));
    await clearAside(home);
    expect(inGitHub()).toEqual([".0a1b2c3d.myux-coming", ".mine", "beans", others, own].sort());
  });

  test("a second MY.UX that starts while one comes leaves it alone", async () => {
    github.now.hold = true;
    const coming = repositories.fetch(home, "garden/large");
    await vi.waitFor(() => expect(told.at(-1)?.coming?.step).toBe("receiving"), 10_000);
    const [name = ""] = inGitHub();
    expect(name).toMatch(new RegExp(`\\.${process.pid}\\.myux-coming$`));
    await clearAside(home);
    expect(inGitHub()).toEqual([name]);
    github.letGo();
    await coming;
    expect(inGitHub()).toEqual(["large"]);
  }, 30_000);
});
