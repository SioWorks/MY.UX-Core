import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { type Asked, keepAbout, readAbout, whyNotTold } from "../../src/main/github/github";
import { answerOf, HEAD, newsOf, OLDER } from "../github/answers";

// What GitHub knows of a repository: its answer read, its no told apart, and when it is asked at
// all. No check here asks GitHub: the answers are made up, in the shape its own program gives.

const about = (said: Parameters<typeof answerOf>[0]) => readAbout(answerOf(said))?.about;
const places = (said: Parameters<typeof answerOf>[0]) => readAbout(answerOf(said))?.places;

describe("GitHub's answer", () => {
  test("of a repository that says nothing of itself", () => {
    expect(about({})).toEqual({
      words: "",
      isPrivate: false,
      isMine: true,
      original: null,
      changed: "2026-12-22T09:11:00Z",
      checks: null,
      requests: 0,
      live: null,
      releases: [],
    });
    expect(places({})).toEqual({
      live: null,
      release: null,
      original: null,
      news: null,
    });
    for (const none of ["", "no JSON", "{}", '{"data":{"repository":null}}'])
      expect(readAbout(none)).toBeNull();
  });

  test("what it is, whose copy, and who may see it", () => {
    expect(
      about({ words: "Beans, bed by bed", isPrivate: true, parent: "orchard/beans" }),
    ).toMatchObject({
      words: "Beans, bed by bed",
      isPrivate: true,
      isMine: true,
      original: { name: "orchard/beans", fresh: null, commits: [], brings: true },
    });
    // of somebody else's nothing is brought in
    expect(about({ isMine: false, parent: "orchard/beans" })).toMatchObject({
      isMine: false,
      original: { brings: false },
    });
  });

  test("its checks, both kinds of them, in every state", () => {
    const now = about({
      overall: "FAILURE",
      checks: [
        { name: "build", status: "COMPLETED", conclusion: "SUCCESS" },
        { name: "test", status: "COMPLETED", conclusion: "TIMED_OUT" },
        { name: "slow", status: "IN_PROGRESS", conclusion: null },
        { name: "only on Sundays", status: "COMPLETED", conclusion: "SKIPPED" },
        { context: "the site", state: "SUCCESS" },
        { context: "another", state: "PENDING" },
      ],
    });
    expect(now?.checks).toEqual({
      state: "failed",
      all: [
        { name: "build", state: "passed" },
        { name: "test", state: "failed" },
        { name: "slow", state: "running" },
        { name: "only on Sundays", state: "left-out" },
        { name: "the site", state: "passed" },
        { name: "another", state: "running" },
      ],
    });
    expect(about({ overall: "PENDING", checks: [] })?.checks?.state).toBe("running");
    expect(about({ overall: "SUCCESS", checks: [] })?.checks?.state).toBe("passed");
  });

  test("the version that is live: the newest that got there, a look at a change not counted", () => {
    const site = { home: "https://www.beans.example/", url: "https://x1.host.example" };
    expect(
      about({
        home: site.home,
        deployments: [
          {
            environment: "Preview",
            commitOid: OLDER,
            state: "SUCCESS",
            url: "https://look.example",
          },
          { environment: "Production", commitOid: HEAD, state: "SUCCESS", url: site.url },
          { environment: "Production", commitOid: OLDER, state: "INACTIVE" },
        ],
      })?.live,
    ).toEqual({ name: "beans.example", since: "2026-12-23T12:22:00Z", newest: true, next: null });
    // without an address of its own, the one it was put at
    expect(
      about({
        deployments: [
          { environment: "Production", commitOid: OLDER, state: "SUCCESS", url: site.url },
        ],
      })?.live,
    ).toMatchObject({ name: "x1.host.example", newest: false });
  });

  test("a newer version on its way there, or stopped before it", () => {
    const old = { environment: "Production – beans", commitOid: OLDER, state: "SUCCESS" };
    const next = (state: string) =>
      about({
        home: "beans.example/shop",
        deployments: [{ environment: "Production – beans", commitOid: HEAD, state }, old],
      })?.live;
    expect(next("IN_PROGRESS")).toMatchObject({
      name: "beans.example/shop",
      newest: false,
      next: "running",
    });
    expect(next("ERROR")).toMatchObject({ newest: false, next: "failed" });
    expect(next("INACTIVE")).toMatchObject({ next: null });
  });

  test("an address alone is no version; one that is no web address is none", () => {
    expect(about({ home: "https://beans.example" })?.live).toEqual({
      name: "beans.example",
      since: null,
      newest: null,
      next: null,
    });
    for (const home of ["file:///etc/passwd", "javascript://alert(1)", "  "]) {
      expect(about({ home })?.live, home).toBeNull();
      expect(places({ home })?.live, home).toBeNull();
    }
  });

  test("its releases, the last three, none that is only being written", () => {
    const releases = [
      { tag: "v4", draft: true, at: null },
      { tag: "v3", name: "Three" },
      { tag: "v2" },
      { tag: "v1" },
      { tag: "v0" },
    ];
    expect(about({ releases })?.releases.map((r) => r.name)).toEqual(["Three", "v2", "v1"]);
    expect(places({ releases })?.release).toBe("https://github.com/garden/beans/releases/tag/v3");
  });
});

test("GitHub's no is told apart, in the words its program uses", () => {
  for (const [code, said, why] of [
    [4, "To get started with GitHub CLI, please run:  gh auth login", "gh-sign-in"],
    [1, "gh: Bad credentials (HTTP 401)", "gh-sign-in"],
    [1, "gh: Could not resolve to a Repository with the name 'garden/beans'.", "not-found"],
    [1, "gh: API rate limit exceeded for user ID 1. (HTTP 403)", "limit"],
    [
      1,
      'Post "https://api.github.com/graphql": dial tcp: lookup api.github.com: no such host',
      "offline",
    ],
    [1, "gh: HTTP 502", "offline"],
    [null, "", "offline"],
    [1, "gh: something new", "odd"],
  ] as const)
    expect(whyNotTold({ code, said }), said).toBe(why);
});

describe("when GitHub is asked", () => {
  let home: string;
  let asked: Asked[];
  let answer: { code: number | null; out: string; said: string };
  const ask = async (_gh: string, what: Asked) => {
    asked.push(what);
    await new Promise((done) => setTimeout(done, 5));
    return answer;
  };
  const here = async () => "/made/up/gh";
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    home = mkdtempSync(path.join(tmpdir(), "my-ux-about-"));
    mkdirSync(path.join(home, "parts", "github"), { recursive: true });
    writeFileSync(
      path.join(home, "parts", "github", "github.json"),
      JSON.stringify({
        format: 1,
        repositories: [{ name: "beans", link: "https://github.com/garden/beans" }],
      }),
    );
    asked = [];
    answer = { code: 0, out: answerOf({ words: "Beans" }), said: "" };
  });
  afterEach(() => {
    vi.useRealTimers();
    rmSync(home, { recursive: true, force: true });
  });
  const later = (minutes: number) => vi.setSystemTime(Date.now() + minutes * 60_000);

  test("once for all who ask at once, and again only after some minutes, or when told to", async () => {
    const github = keepAbout(here, ask);
    const both = await Promise.all([github.about(home, "beans"), github.about(home, "beans")]);
    expect(both.map((b) => b.words)).toEqual(["Beans", "Beans"]);
    expect(asked.map((a) => a.said)).toEqual([{ owner: "garden", name: "beans" }]);
    later(4);
    await github.about(home, "beans");
    expect(asked).toHaveLength(1);
    await github.about(home, "beans", true);
    expect(asked).toHaveLength(2);
    later(6);
    await github.about(home, "beans");
    expect(asked).toHaveLength(3);
  });

  test("while it is asked anew, nobody is given the old answer", async () => {
    const github = keepAbout(here, ask);
    await github.about(home, "beans");
    answer.out = answerOf({ words: "Beans, pushed" });
    const again = github.about(home, "beans", true);
    // the page looks again just then
    while (asked.length < 2) await new Promise((done) => setTimeout(done, 1));
    expect((await github.about(home, "beans")).words).toBe("Beans, pushed");
    expect((await again).words).toBe("Beans, pushed");
    expect(asked).toHaveLength(2);
  });

  test("sooner while its checks run", async () => {
    const github = keepAbout(here, ask);
    answer.out = answerOf({ overall: "PENDING", checks: [] });
    await github.about(home, "beans");
    later(1);
    answer.out = answerOf({ overall: "SUCCESS", checks: [] });
    expect((await github.about(home, "beans")).checks?.state).toBe("passed");
    later(1);
    await github.about(home, "beans");
    expect(asked).toHaveLength(2);
  });

  test("sooner after something was done there: GitHub has not begun with it yet", async () => {
    const github = keepAbout(here, ask);
    await github.about(home, "beans");
    // pushed: the new version is there, and nothing of its checks
    answer.out = answerOf({});
    const [pushed] = await Promise.all([
      github.about(home, "beans", true),
      github.about(home, "beans"),
    ]);
    expect(pushed.checks).toBeNull();
    answer.out = answerOf({ overall: "FAILURE", checks: [] });
    later(1);
    expect((await github.about(home, "beans")).checks?.state).toBe("failed");
    expect(asked).toHaveLength(3);
    // that once, and then as seldom as ever
    later(4);
    await github.about(home, "beans");
    expect(asked).toHaveLength(3);
  });

  test("not at all without its program; a no is kept a minute, and then it is asked again", async () => {
    await expect(keepAbout(async () => null, ask).about(home, "beans")).rejects.toMatchObject({
      reason: "no-gh",
    });
    expect(asked).toEqual([]);
    const github = keepAbout(here, ask);
    answer = { code: 4, out: "", said: "" };
    for (let i = 0; i < 2; i++)
      await expect(github.about(home, "beans")).rejects.toMatchObject({ reason: "gh-sign-in" });
    expect(asked).toHaveLength(1);
    later(2);
    answer = { code: 0, out: answerOf({}), said: "" };
    expect((await github.about(home, "beans")).words).toBe("");
    // a program that cannot be started is no answer
    const broken = keepAbout(here, async () => {
      throw new Error("spawn ENOEXEC");
    });
    await expect(broken.about(home, "beans")).rejects.toMatchObject({ reason: "odd" });
  });

  test("a fork is held against its original in a second question, and says what is new there", async () => {
    const github = keepAbout(here, async (_gh, what) => {
      asked.push(what);
      return what.said.n0
        ? { code: 0, out: newsOf(14), said: "" }
        : { code: 0, out: answerOf({ parent: "orchard/seeds" }), said: "" };
    });
    const { original } = await github.about(home, "beans");
    expect(original).toEqual({
      name: "orchard/seeds",
      fresh: 14,
      commits: ["Seed 14", "Seed 13", "Seed 12"].map((words) => ({
        words,
        when: "2026-12-23T08:00:00Z",
      })),
      brings: true,
    });
    expect(asked.map((a) => a.said)).toEqual([
      { owner: "garden", name: "beans" },
      { o0: "garden", n0: "beans", a0: "orchard:main" },
    ]);
    expect(await github.place(home, "beans", "original")).toBe("https://github.com/orchard/seeds");
    expect(await github.place(home, "beans", "news")).toBe(
      "https://github.com/garden/beans/compare/main...orchard:main",
    );
    // not compared, the rest still holds
    const none = keepAbout(here, async (_gh, what) =>
      what.said.n0
        ? { code: 1, out: newsOf(null), said: "gh: Could not resolve head ref" }
        : { code: 0, out: answerOf({ parent: "orchard/seeds", words: "Seeds" }), said: "" },
    );
    expect(await none.about(home, "beans")).toMatchObject({
      words: "Seeds",
      original: { name: "orchard/seeds", fresh: null, commits: [], brings: true },
    });
  });

  test("only for a repository on the list; and the addresses it named stay with the engine", async () => {
    const github = keepAbout(here, ask);
    await expect(github.about(home, "peas")).rejects.toMatchObject({ reason: "missing" });
    answer.out = answerOf({
      home: "https://beans.example/",
      checks: [],
      releases: [{ tag: "v1" }],
    });
    const now = await github.about(home, "beans");
    expect(JSON.stringify(now)).not.toContain("https://");
    expect(await github.place(home, "beans", "live")).toBe("https://beans.example/");
    expect(await github.place(home, "beans", "release")).toMatch(/releases\/tag\/v1$/);
  });
});
