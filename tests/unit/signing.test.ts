import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { keepCreating, nameFor, whyNotMade } from "../../src/main/github/creating";
import { keepRepositories } from "../../src/main/github/fetching";
import type { Asked } from "../../src/main/github/github";
import { keepSigning, whyNotSigned } from "../../src/main/github/signing";
import { askGit, helperOf } from "../../src/main/programs/git";
import { type Asking, askProgram, type Said } from "../../src/main/programs/programs";
import { type MadeUpGitHub, madeUpGitHub } from "../github/github";

// Signing in to GitHub, and a repository made there: gh stood in for at every step. Nobody is
// signed in by a check, and nothing is made on GitHub.

const GH = "/made/up/gh";
const here = async () => GH;
const VIEWER = '{"data":{"viewer":{"login":"garden","name":"The Gardener","databaseId":7}}}';

test("a no is told apart, in gh's own words", () => {
  expect(
    whyNotSigned(1, "failed to authenticate via web browser: This 'device_code' has expired."),
  ).toBe("code-late");
  expect(whyNotSigned(1, "failed to authenticate via web browser: access_denied")).toBe(
    "code-refused",
  );
  expect(
    whyNotSigned(1, 'Post "https://github.com/login/device/code": dial tcp: no such host'),
  ).toBe("offline");
  expect(
    whyNotMade({
      code: 1,
      said: "GraphQL: Could not create repository: Name already exists on this account (createRepository)",
    }),
  ).toBe("name-taken");
  expect(whyNotMade({ code: 1, said: "HTTP 403: Resource not accessible" })).toBe("no-right");
  expect(whyNotMade({ code: 4, said: "" })).toBe("gh-sign-in");
});

test("a name as GitHub takes it", () => {
  expect(nameFor("  My garden 2 ")).toBe("My-garden-2");
  for (const none of ["", " ", "..", "a/b", "bëds", "x.git", "a".repeat(101)])
    expect(nameFor(none), none).toBeNull();
});

describe("signing in", () => {
  let signedIn: boolean;
  let end: (said: Partial<Said>) => void;
  let asked: string[][];
  const question = async (_gh: string, _what: Asked): Promise<Said> =>
    signedIn ? { code: 0, out: VIEWER, said: "" } : { code: 4, out: "", said: "" };
  /** gh, started: it says a code, and waits. */
  const gh = (_gh: string, args: string[], { hear, signal }: Asking): Promise<Said> => {
    asked.push(args);
    return new Promise((done) => {
      end = (said) => done({ code: 0, out: "", said: "", ...said });
      signal?.addEventListener("abort", () => end({ code: null }));
      // in pieces, as a program says it
      setTimeout(() => hear?.("! First copy your one-time co"), 1);
      setTimeout(() => hear?.("de: AB12-CD34\nOpen this URL"), 2);
    });
  };
  beforeEach(() => {
    signedIn = false;
    asked = [];
  });

  test("the code is said, then it waits; done, it says who; and nothing secret is asked for or kept", async () => {
    const signing = keepSigning(here, gh as typeof askProgram, question);
    expect(await signing.who()).toEqual({ who: null, missing: "gh-sign-in" });
    // asked for twice, it is one sign-in and one code
    expect(await Promise.all([signing.signIn(), signing.signIn()])).toEqual([
      "AB12-CD34",
      "AB12-CD34",
    ]);
    expect(asked).toHaveLength(1);
    expect(asked[0]).toContain("--web");
    expect(asked[0]?.join(" ")).not.toMatch(/token|insecure/);
    const done = signing.signedIn();
    signedIn = true;
    end({ said: "✓ Authentication complete.\n! Authentication credentials saved in plain text\n" });
    expect(await done).toEqual({ who: "garden", plain: true });
    expect(await signing.who()).toEqual({ who: "garden", missing: null });
    expect(signing.busy()).toBe(false);
  });

  test("signed out, in gh and by name; and asked anew who is there", async () => {
    signedIn = true;
    const out: string[][] = [];
    const signing = keepSigning(
      here,
      (async (_gh: string, args: string[]) => {
        out.push(args);
        signedIn = false;
        return { code: 0, out: "", said: "" };
      }) as unknown as typeof askProgram,
      question,
    );
    expect(await signing.who()).toEqual({ who: "garden", missing: null });
    await signing.signOut();
    expect(await signing.who()).toEqual({ who: null, missing: "gh-sign-in" });
    // nobody there, nothing to do
    await signing.signOut();
    expect(out).toEqual([["auth", "logout", "--hostname", "github.com", "--user", "garden"]]);
  });

  test("given up, turned down, or without gh, it is over, and can begin again", async () => {
    const signing = keepSigning(here, gh as typeof askProgram, question);
    await signing.signIn();
    const over = expect(signing.signedIn()).rejects.toMatchObject({ reason: "stopped" });
    await signing.stop();
    await over;
    await signing.signIn();
    const no = expect(signing.signedIn()).rejects.toMatchObject({ reason: "code-refused" });
    end({ code: 1, said: "failed to authenticate via web browser: access_denied" });
    await no;
    expect(asked).toHaveLength(2);
    // one that ends before it said a code
    const early = keepSigning(
      here,
      (async () => ({ code: 1, out: "", said: "dial tcp: no such host" })) as typeof askProgram,
      question,
    );
    await expect(early.signIn()).rejects.toMatchObject({ reason: "offline" });
    const none = keepSigning(async () => null, gh as typeof askProgram, question);
    await expect(none.signIn()).rejects.toMatchObject({ reason: "no-gh" });
    expect(await none.who()).toEqual({ who: null, missing: "no-gh" });
    await expect(none.signedIn()).rejects.toMatchObject({ reason: "stopped" });
  });

  test("begun again while the one given up is still ending, it is a new one with a code of its own", async () => {
    // on Windows a program takes its time to end
    let begun = 0;
    const slow = (_gh: string, _args: string[], { hear, signal }: Asking): Promise<Said> => {
      const mine = ++begun;
      return new Promise((done) => {
        end = (said) => done({ code: 0, out: "", said: "", ...said });
        const its = end;
        signal?.addEventListener("abort", () => setTimeout(() => its({ code: null }), 80));
        setTimeout(() => hear?.(`one-time code: AB12-CD3${mine}\n`), 1);
      });
    };
    const signing = keepSigning(here, slow as typeof askProgram, question);
    expect(await signing.signIn()).toBe("AB12-CD31");
    const over = expect(signing.signedIn()).rejects.toMatchObject({ reason: "stopped" });
    // nobody waits for it: the page is gone, and opened again at once
    const stopped = signing.stop();
    expect(await signing.signIn()).toBe("AB12-CD32");
    const done = signing.signedIn();
    await Promise.all([stopped, over]);
    expect(signing.busy()).toBe(true);
    signedIn = true;
    end({});
    expect(await done).toEqual({ who: "garden", plain: false });
    await expect.poll(() => signing.busy()).toBe(false);
  });
});

describe("on a made-up GitHub", { timeout: 40_000 }, () => {
  let github: MadeUpGitHub;
  let root: string;
  let home: string;
  let repositories: ReturnType<typeof keepRepositories>;
  let creating: ReturnType<typeof keepCreating>;
  const node = process.execPath;
  /** gh in its stead, as in the window's checks. */
  const ask = (_gh: string, args: string[], { env, ...asking }: Parameters<typeof askProgram>[2]) =>
    askProgram(node, [path.join(import.meta.dirname, "..", "github", "gh.cjs"), ...args], {
      ...asking,
      env: { ...env, MADE_UP_ANSWERS: github.answers },
    });
  const at = (...name: string[]) => path.join(home, "github", ...name);
  const list = () =>
    JSON.parse(readFileSync(path.join(home, "parts", "github", "github.json"), "utf8"))
      .repositories;
  const wanted = { name: "seeds", words: "", isPublic: false, folder: null };
  const asked = () => readFileSync(path.join(github.answers, "asked"), "utf8").trim().split("\n");

  beforeAll(async () => {
    github = await madeUpGitHub();
    for (const [name, value] of Object.entries(github.settings)) vi.stubEnv(name, value);
  });
  afterAll(async () => {
    vi.unstubAllEnvs();
    await github.close();
  });
  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), "my-ux-signing-"));
    home = path.join(root, "home");
    mkdirSync(path.join(home, "parts"), { recursive: true });
    repositories = keepRepositories(() => undefined);
    creating = keepCreating(repositories, here, ask as typeof askProgram);
    rmSync(path.join(github.root, "garden"), { recursive: true, force: true });
    mkdirSync(path.join(github.root, "garden"));
  });
  afterEach(() => rmSync(root, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 }));

  test("a new one is private unless it is said to be public, and is here at once", async () => {
    await creating.create(home, { ...wanted, name: "My seeds", words: " Every\nseed " });
    expect(asked().at(-1)).toBe("create My-seeds --private --description Every seed --add-readme");
    expect(readFileSync(at("My-seeds", "README.md"), "utf8")).toBe("# My-seeds\n");
    expect(list()).toEqual([{ name: "My-seeds", link: "https://github.com/garden/My-seeds" }]);
    await creating.create(home, { ...wanted, name: "open", isPublic: true });
    expect(asked().at(-1)).toBe("create open --public --add-readme");
    await expect(creating.create(home, { ...wanted, name: "open" })).rejects.toMatchObject({
      reason: "name-taken",
    });
    await expect(creating.create(home, { ...wanted, name: "a/b" })).rejects.toMatchObject({
      reason: "bad-name",
    });
  });

  test("for a folder that is here already: its files stay as they are, and wait", async () => {
    await creating.create(home, wanted);
    mkdirSync(at("my site"));
    writeFileSync(at("my site", "index.html"), "<h1>Mine</h1>\n");
    mkdirSync(at(".hidden"));
    // one that came from GitHub by hand, and one whose git goes elsewhere
    // asked without waiting for it in place: the made-up GitHub answers from this same program
    await askGit("git", ["clone", "-q", "https://github.com/garden/seeds", at("by-hand")]);
    mkdirSync(at("other"));
    github.git(at("other"), "init", "-q");
    github.git(at("other"), "remote", "add", "origin", "https://example.com/other.git");
    expect(await creating.loose(home)).toEqual([
      { name: "by-hand", link: "https://github.com/garden/seeds" },
      { name: "my site", link: null },
      { name: "other", link: null },
    ]);

    const before = asked().length;
    await expect(
      creating.create(home, { ...wanted, name: "other", folder: "other" }),
    ).rejects.toMatchObject({ reason: "elsewhere" });
    // one that came with programs of its own in git's settings, and one whose git lies elsewhere
    mkdirSync(at("own"));
    github.git(at("own"), "init", "-q");
    github.git(at("own"), "config", "filter.own.clean", "echo");
    mkdirSync(at("led"));
    writeFileSync(at("led", ".git"), "gitdir: ../other/.git\n");
    for (const folder of ["own", "led"]) {
      await expect(
        creating.create(home, { ...wanted, name: folder, folder }),
        folder,
      ).rejects.toMatchObject({ reason: "own-programs" });
      rmSync(at(folder), { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });
    }
    for (const folder of ["../..", ".hidden", "nowhere"])
      await expect(
        creating.create(home, { ...wanted, name: "x", folder }),
        folder,
      ).rejects.toBeTruthy();
    // refused before GitHub was asked for anything
    expect(asked()).toHaveLength(before);

    await creating.create(home, { ...wanted, name: "my site", folder: "my site" });
    expect(asked().at(-1)).toBe("create my-site --private");
    expect(list().at(-1)).toEqual({ name: "my site", link: "https://github.com/garden/my-site" });
    const git = (...args: string[]) => github.git(at("my site"), ...args);
    expect(git("remote", "get-url", "--all", "origin")).toContain("garden/my-site.git");
    expect(git("status", "--porcelain")).toBe("?? index.html");
    expect((await creating.loose(home)).map((l) => l.name)).toEqual(["by-hand", "other"]);
    // GitHub's side is empty until somebody pushes
    expect(
      existsSync(path.join(github.root, "garden", "my-site.git", "refs", "heads", "main")),
    ).toBe(false);
  });

  test("git is told whose commits these are, as GitHub knows the person, and only what it does not know", async () => {
    const signing = keepSigning(here, ask as typeof askProgram, async () => ({
      code: 0,
      out: VIEWER,
      said: "",
    }));
    const get = async (key: string) =>
      (await askGit("git", ["config", "--global", "--get", key])).out.trim();
    expect(await get("user.name")).toBe("");
    await askGit("git", ["config", "--global", "user.name", "Mine"]);
    await signing.nameMe();
    expect(await get("user.name")).toBe("Mine");
    expect(await get("user.email")).toBe(["7+garden", "users.noreply.github.com"].join("@"));
  });
});

test.skipIf(process.platform === "win32")(
  "git asks gh for the sign-in, and only for GitHub",
  async () => {
    const root = mkdtempSync(path.join(tmpdir(), "my-ux-helper-"));
    const gh = path.join(root, "a gh's place");
    writeFileSync(
      gh,
      '#!/bin/sh\n[ "$2" = git-credential ] && [ "$3" = get ] && printf "username=made\\npassword=up\\n"\n',
    );
    chmodSync(gh, 0o755);
    const fill = (host: string) =>
      // an empty helper lets go of every other: this computer's own safe is not asked by a check
      askGit("git", ["-c", "credential.helper=", ...helperOf(gh), "credential", "fill"], {
        input: `protocol=https\nhost=${host}\n\n`,
      });
    vi.stubEnv("GIT_CONFIG_GLOBAL", path.join(root, "none"));
    vi.stubEnv("GIT_CONFIG_NOSYSTEM", "1");
    try {
      // compared here, so that nothing a safe might say is ever printed by a check that fails
      expect((await fill("github.com")).out.endsWith("username=made\npassword=up\n")).toBe(true);
      expect((await fill("example.com")).out.includes("password")).toBe(false);
      expect(helperOf(null)).toEqual([]);
    } finally {
      vi.unstubAllEnvs();
      rmSync(root, { recursive: true, force: true });
    }
  },
);
