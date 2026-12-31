import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import type { Asked } from "../../src/main/github/github";
import { keepTaking, readProposals, whyNotTaken } from "../../src/main/github/taking";
import type { askProgram, Said } from "../../src/main/programs/programs";
import { proposalsOf } from "../github/answers";

// What others made, taken in: GitHub's answer read, the lines of what is proposed, and what goes
// back to GitHub. No check here asks GitHub: the answers are made up, in the shapes gh hands on.

const read = (...said: Parameters<typeof proposalsOf>) => readProposals(proposalsOf(...said));
const HEAD = "c".repeat(40);

describe("what is proposed", () => {
  test("whose it is, what it changes, where it goes", () => {
    const now = read(
      [
        {
          number: 7,
          title: "Sow earlier",
          words: "The frost ends sooner.",
          files: [
            ["beds/two.md", 3, 0, "ADDED"],
            ["old.md", 0, 9, "DELETED"],
            ["README.md", 2, 1],
          ],
          count: 120,
          checks: [{ name: "test", status: "COMPLETED", conclusion: "SUCCESS" }],
        },
        { number: 6, title: "Mine", isMine: true, who: "garden", into: "winter" },
        { number: 5, title: "Of old", who: null },
      ],
      { more: 4 },
    );
    expect(now?.proposals.more).toBe(4);
    expect(now?.proposals.all[0]).toEqual({
      number: 7,
      title: "Sow earlier",
      words: "The frost ends sooner.",
      who: "claude",
      when: "2026-12-25T09:00:00Z",
      branch: null,
      upTo: HEAD,
      commits: 2,
      files: [
        { path: "beds/two.md", kind: "new", lines: { new: 3, gone: 0 } },
        { path: "old.md", kind: "gone", lines: { new: 0, gone: 9 } },
        { path: "README.md", kind: "changed", lines: { new: 2, gone: 1 } },
      ],
      count: 120,
      lines: { new: 5, gone: 10 },
      checks: { state: "passed", all: [{ name: "test", state: "passed" }] },
      holds: null,
      mayTake: true,
      mayTurnDown: true,
    });
    expect(now?.proposals.all.slice(1).map((p) => [p.who, p.branch])).toEqual([
      ["me", "winter"],
      [null, null],
    ]);
    for (const none of ["", "{}", '{"data":{"repository":null}}'])
      expect(readProposals(none)).toBeNull();
  });

  test("what holds one back, and who may do what", () => {
    const holds = (said: Partial<Parameters<typeof proposalsOf>[0][number]>) =>
      read([{ number: 1, title: "", ...said }])?.proposals.all[0]?.holds;
    expect(holds({})).toBeNull();
    // a check that failed holds nothing back, unless the repository's rules say so
    expect(holds({ state: "UNSTABLE" })).toBeNull();
    expect(holds({ draft: true, state: "DRAFT" })).toBe("draft");
    expect(holds({ fits: "CONFLICTING", state: "DIRTY" })).toBe("conflict");
    expect(holds({ state: "BLOCKED" })).toBe("rules");
    expect(holds({ state: "BEHIND" })).toBe("rules");
    expect(holds({ fits: "UNKNOWN", state: "UNKNOWN" })).toBe("unknown");
    const may = (may: string, isMine = false) => {
      const p = read([{ number: 1, title: "", isMine }], { may })?.proposals.all[0];
      return [p?.mayTake, p?.mayTurnDown];
    };
    expect(may("WRITE")).toEqual([true, true]);
    expect(may("TRIAGE")).toEqual([false, false]);
    // one's own is taken back anywhere
    expect(may("READ", true)).toEqual([false, true]);
  });
});

test("a no is told apart, in GitHub's own words", () => {
  for (const [said, why] of [
    ["Head branch was modified. Review and try the merge again. (HTTP 409)", "went-on"],
    ["Validation Failed (HTTP 422)", "went-on"],
    ["Pull Request is not mergeable (HTTP 405)", "not-fitting"],
    ["There are merge conflicts (HTTP 409)", "not-fitting"],
    ["Pull Request is still a draft (HTTP 405)", "draft"],
    ['Required status check "test" is expected. (HTTP 405)', "rules"],
    ["At least 1 approving review is required by reviewers with write access. (HTTP 405)", "rules"],
    ["Merge commits are not allowed on this repository. (HTTP 405)", "rules"],
    ["Resource not accessible by personal access token (HTTP 403)", "no-right"],
    ["Not Found (HTTP 404)", "no-right"],
    [
      "refusing to allow an OAuth App to create or update workflow `.github/workflows/check.yml` without `workflow` scope (HTTP 422)",
      "workflow",
    ],
    ["API rate limit exceeded for user ID 1. (HTTP 403)", "limit"],
    ["dial tcp: no such host", "offline"],
    ["something new", "odd"],
  ] as const)
    expect(whyNotTaken({ code: 1, said: `gh: ${said}` }), said).toBe(why);
});

describe("asked through gh", () => {
  let home: string;
  let asked: string[];
  let answer: string;
  let said: (what: string) => Partial<Said>;
  const keep = () =>
    keepTaking(
      async () => "/made/up/gh",
      async (_gh: string, what: Asked) => {
        asked.push(Object.values(what.said).join("/"));
        return { code: 0, out: answer, said: "" };
      },
      (async (_gh: string, args: string[]) => {
        const what = args.filter((a) => a !== "-f").slice(1);
        expect(what.splice(0, 1)).toEqual(["--method"]);
        expect(what.splice(1, 2)).toEqual(["--hostname", "github.com"]);
        asked.push(what.join(" "));
        return { code: 0, out: "{}", said: "", ...said(what.join(" ")) };
      }) as typeof askProgram,
    );
  beforeEach(() => {
    home = mkdtempSync(path.join(tmpdir(), "my-ux-taking-"));
    mkdirSync(path.join(home, "parts", "github"), { recursive: true });
    writeFileSync(
      path.join(home, "parts", "github", "github.json"),
      JSON.stringify({
        format: 1,
        repositories: [{ name: "beans", link: "https://github.com/garden/beans" }],
      }),
    );
    asked = [];
    said = () => ({});
    answer = proposalsOf([{ number: 7, title: "Sow earlier" }]);
  });
  afterEach(() => rmSync(home, { recursive: true, force: true }));

  test("only what was told is taken in, as far as it was told", async () => {
    const taking = keep();
    for (const number of [7, 8, Number.NaN]) {
      for (const work of [
        () => taking.takeIn(home, "beans", number, HEAD),
        () => taking.turnDown(home, "beans", number, false),
        () => taking.lines(home, "beans", number, "README.md"),
        () => taking.page(home, "beans", number),
      ])
        await expect(work(), String(number)).rejects.toMatchObject({ reason: "missing" });
      if (number === 7) await taking.proposals(home, "beans");
    }
    // told of something added since, by whatever question, it is not the one the person was shown
    for (const upTo of ["d".repeat(40), ""])
      await expect(taking.takeIn(home, "beans", 7, upTo)).rejects.toMatchObject({
        reason: "went-on",
      });
    expect(asked).toEqual(["garden/beans"]);
    await taking.takeIn(home, "beans", 7, HEAD);
    // only one turned down here is taken back; and it still is when GitHub tells of it no more
    await expect(taking.turnDown(home, "beans", 7, true)).rejects.toMatchObject({
      reason: "missing",
    });
    await taking.turnDown(home, "beans", 7, false);
    const told = answer;
    answer = proposalsOf([]);
    await taking.proposals(home, "beans");
    await taking.turnDown(home, "beans", 7, true);
    expect(asked.slice(1)).toEqual([
      `PUT repos/garden/beans/pulls/7/merge sha=${HEAD} merge_method=merge`,
      "PATCH repos/garden/beans/pulls/7 state=closed",
      "garden/beans",
      "PATCH repos/garden/beans/pulls/7 state=open",
    ]);
    answer = told;
    await taking.proposals(home, "beans");
    expect(await taking.page(home, "beans", 7)).toBe("https://github.com/garden/beans/pull/7");
    said = () => ({ code: 1, said: "gh: Head branch was modified. (HTTP 409)" });
    await expect(taking.takeIn(home, "beans", 7, HEAD)).rejects.toMatchObject({
      reason: "went-on",
    });
  });

  test("joined the way the repository allows", async () => {
    for (const [ways, how] of [
      [["squash"], "squash"],
      [[], "rebase"],
    ] as const) {
      answer = proposalsOf([{ number: 7, title: "" }], { ways: [...ways] });
      const taking = keep();
      await taking.proposals(home, "beans");
      await taking.takeIn(home, "beans", 7, HEAD);
      expect(asked.at(-1)).toContain(`merge_method=${how}`);
    }
  });

  test("its lines: asked once for all its files, page by page, and anew when it went on", async () => {
    const file = (filename: string, more = {}) => ({
      filename,
      status: "modified",
      additions: 1,
      deletions: 1,
      ...more,
    });
    const first = [
      file("README.md", { patch: "@@ -1,2 +1,2 @@\n # Beans\n-Late\n+Early" }),
      file("long.md", { additions: 90_000 }),
      file("seed.png", { additions: 0, deletions: 0, status: "added" }),
      file("new-name.md", { additions: 0, deletions: 0, status: "renamed" }),
      ...Array.from({ length: 96 }, (_, i) => file(`${i}.md`, { patch: "" })),
    ];
    said = (what) => ({
      out: JSON.stringify(what.endsWith("page=1") ? first : [file("last.md", { patch: "" })]),
    });
    const taking = keep();
    await taking.proposals(home, "beans");
    const lines = (name: string) => taking.lines(home, "beans", 7, name);
    const [readme, long] = await Promise.all([lines("README.md"), lines("long.md")]);
    expect(readme).toEqual({
      what: "text",
      places: [
        {
          was: 1,
          now: 1,
          lines: [
            { kind: "same", text: "# Beans" },
            { kind: "gone", text: "Late" },
            { kind: "new", text: "Early" },
          ],
        },
      ],
      more: 0,
    });
    expect(long).toMatchObject({ what: "too-large" });
    expect(await lines("seed.png")).toMatchObject({ what: "no-text" });
    expect(await lines("new-name.md")).toEqual({ what: "text", places: [], more: 0 });
    expect(await lines("last.md")).toMatchObject({ what: "text" });
    await expect(lines("elsewhere.md")).rejects.toMatchObject({ reason: "too-far" });
    expect(asked.slice(1)).toEqual([
      "GET repos/garden/beans/pulls/7/files?per_page=100&page=1",
      "GET repos/garden/beans/pulls/7/files?per_page=100&page=2",
    ]);

    // something was added to it: what was read before is old news
    answer = proposalsOf([{ number: 7, title: "", upTo: "d".repeat(40) }]);
    await taking.proposals(home, "beans");
    said = () => ({ code: 1, said: "dial tcp: no such host" });
    await expect(lines("README.md")).rejects.toMatchObject({ reason: "offline" });
    // and a no is not kept
    said = () => ({ out: JSON.stringify([file("README.md", { patch: "" })]) });
    expect(await lines("README.md")).toMatchObject({ what: "text" });
  });

  test("what is new in an original comes into the branch GitHub shows first; into no other", async () => {
    const taking = keep();
    answer = JSON.stringify({
      data: {
        repository: {
          defaultBranchRef: { name: "main" },
          parent: { nameWithOwner: "orchard/beans" },
        },
      },
    });
    await taking.fromOriginal(home, "beans");
    expect(asked.at(-1)).toBe("POST repos/garden/beans/merge-upstream branch=main");
    asked = [];
    answer = '{"data":{"repository":{"defaultBranchRef":{"name":"main"},"parent":null}}}';
    await expect(taking.fromOriginal(home, "beans")).rejects.toMatchObject({ reason: "odd" });
    expect(asked).toEqual(["garden/beans"]);
  });
});
