import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { releasedOf } from "../../src/main/ai/describe";
import type { Asked } from "../../src/main/github/github";
import { keepReleasing, nextAfter, whyNotPublished } from "../../src/main/github/releasing";
import { keepYear, readYear } from "../../src/main/github/year";
import type { Asking, askProgram, Said } from "../../src/main/programs/programs";
import type { ToPublish } from "../../src/shared/github";
import { HEAD, OLDER, releasesOf, sinceOf, yearOf } from "../github/answers";

// A version: what a next one would be, what goes to GitHub when it is published, and what an AI is
// told of it. And the person's year. No check here asks GitHub, and nothing is published by one.

test("the number after the last one", () => {
  for (const [last, next] of [
    [null, "0.1.0"],
    ["0.2.0", "0.3.0"],
    ["v1.9.4", "v1.10.0"],
    ["2.5", "2.6"],
    ["v7", "v8"],
    ["release-3.1", "release-3.2"],
    ["winter", ""],
    ["1.0.0-beta.1", ""],
  ] as const)
    expect(nextAfter(last), String(last)).toBe(next);
});

test("a no is told apart, in GitHub's own words", () => {
  for (const [said, why] of [
    ['Validation Failed (HTTP 422)\n{"errors":[{"code":"already_exists"}]}', "version-taken"],
    ["Validation Failed: tag_name is not a valid tag (HTTP 422)", "bad-version"],
    ["Repository rule violations found (HTTP 422)", "rules"],
    ["Resource not accessible by integration (HTTP 403)", "no-right"],
    ["Not Found (HTTP 404)", "no-right"],
    ["dial tcp: no such host", "offline"],
    ["something new", "odd"],
  ] as const)
    expect(whyNotPublished({ code: 1, said: `gh: ${said}` }), said).toBe(why);
});

describe("asked through gh", () => {
  let home: string;
  let asked: string[];
  let sent: { what: string; body: Record<string, unknown> }[];
  let answers: { releases: string; since: string; tag: string };
  let said: Partial<Said>;
  const keep = () =>
    keepReleasing(
      async () => "/made/up/gh",
      async (_gh: string, { query, said: what }: Asked) => {
        const of = query.includes("isPrerelease")
          ? "releases"
          : query.includes("on Tag")
            ? "tag"
            : "since";
        asked.push(`${of} ${what.tag ?? ""}`.trim());
        return { code: 0, out: answers[of], said: "" };
      },
      (async (_gh: string, args: string[], { input }: Asking) => {
        expect(args.slice(-2)).toEqual(["--input", "-"]);
        sent.push({ what: `${args[2]} ${args[5]}`, body: JSON.parse(input ?? "") });
        return { code: 0, out: "{}", said: "", ...said };
      }) as unknown as typeof askProgram,
    );
  const wanted: ToPublish = { id: null, tag: "0.3.0", words: "Two new beds.\n", draft: false };
  beforeEach(() => {
    home = mkdtempSync(path.join(tmpdir(), "my-ux-releasing-"));
    mkdirSync(path.join(home, "parts", "github"), { recursive: true });
    writeFileSync(
      path.join(home, "parts", "github", "github.json"),
      JSON.stringify({
        format: 1,
        repositories: [{ name: "beans", link: "https://github.com/garden/beans" }],
      }),
    );
    asked = [];
    sent = [];
    said = {};
    answers = {
      releases: releasesOf([
        { id: 3, tag: "0.3.0-try", draft: true, name: "To try", words: "Half" },
        { id: 2, tag: "0.2.0", words: "The second bed.\r\n- twelve kinds" },
        { id: 1, tag: "0.1.0", early: true },
      ]),
      since: sinceOf([
        ["The third bed"],
        ["The fourth bed", "Still empty\n\nCo-authored-by: A <a@example.com>"],
      ]),
      tag: '{"data":{"repository":{"ref":null}}}',
    };
  });
  afterEach(() => rmSync(home, { recursive: true, force: true }));

  test("those there are, and what came since the last one that is out", async () => {
    const now = await keep().releases(home, "beans");
    expect(asked).toEqual(["releases", "since refs/tags/0.2.0"]);
    expect(now.all.map((r) => [r.tag, r.name, r.draft, r.early])).toEqual([
      ["0.3.0-try", "To try", true, false],
      ["0.2.0", "0.2.0", false, false],
      ["0.1.0", "0.1.0", false, true],
    ]);
    expect(now.all[1]?.words).toBe("The second bed.\n- twelve kinds");
    expect(now).toMatchObject({ after: "0.2.0", next: "0.3.0", count: 2, mayPublish: true });
    expect(now.upTo?.id).toBe(HEAD);
    // the newest first, and a commit's own words only by their first line
    expect(now.commits.map((c) => c.words)).toEqual(["The fourth bed", "The third bed"]);
    expect(JSON.stringify(now)).not.toContain("example.com");
  });

  test("where none is out yet, all there is; where GitHub cannot say, one can be published all the same", async () => {
    answers.releases = releasesOf([], { history: [["The second"], ["The first"]] });
    expect(await keep().releases(home, "beans")).toMatchObject({
      after: null,
      next: "0.1.0",
      count: 2,
    });
    answers.releases = releasesOf([{ id: 2, tag: "0.2.0" }]);
    answers.since = '{"data":{"repository":{"ref":null}}}';
    expect(await keep().releases(home, "beans")).toMatchObject({ count: null, commits: [] });
  });

  test("published is what was shown, and nothing that is out is written over", async () => {
    const releasing = keep();
    const publish = (more: Partial<ToPublish> = {}) =>
      releasing.publish(home, "beans", { ...wanted, ...more });
    // not told yet
    await expect(publish()).rejects.toMatchObject({ reason: "missing" });
    await releasing.releases(home, "beans");
    await publish();
    await publish({ draft: true });
    await publish({ id: 3 });
    expect(sent).toEqual([
      {
        what: "POST repos/garden/beans/releases",
        body: {
          tag_name: "0.3.0",
          target_commitish: HEAD,
          name: "0.3.0",
          body: "Two new beds.",
          draft: false,
        },
      },
      { what: "POST repos/garden/beans/releases", body: expect.objectContaining({ draft: true }) },
      {
        what: "PATCH repos/garden/beans/releases/3",
        body: expect.objectContaining({ name: "To try", draft: false }),
      },
    ]);
    // one that is out, and one of nobody's
    for (const id of [2, 9])
      await expect(publish({ id }), String(id)).rejects.toMatchObject({ reason: "missing" });
    for (const tag of ["", "a b", "..", "1.0.", "-1", "x.lock"])
      await expect(publish({ tag }), tag).rejects.toMatchObject({ reason: "bad-version" });
    expect(sent).toHaveLength(3);
    said = { code: 1, said: "gh: Validation Failed (HTTP 422)", out: '{"code":"already_exists"}' };
    await expect(publish()).rejects.toMatchObject({ reason: "version-taken" });
  });

  test("a tag that is there already, on another commit, makes no version", async () => {
    const releasing = keep();
    await releasing.releases(home, "beans");
    const tag = (oid: string, target?: { oid: string }) =>
      JSON.stringify({ data: { repository: { ref: { target: { oid, target } } } } });
    answers.tag = tag(OLDER);
    await expect(releasing.publish(home, "beans", wanted)).rejects.toMatchObject({
      reason: "version-taken",
    });
    // the commit behind a tag with words of its own counts, not the tag itself
    answers.tag = tag(OLDER, { oid: HEAD });
    await releasing.publish(home, "beans", wanted);
    expect(sent).toHaveLength(1);
  });

  test("no key goes out in its words, nor to an AI", async () => {
    const releasing = keep();
    const key = ["ghp", "a1B2".repeat(9)].join("_");
    await releasing.releases(home, "beans");
    await expect(
      releasing.publish(home, "beans", { ...wanted, words: `New:\n- ${key}` }),
    ).rejects.toMatchObject({ reason: "key-inside" });
    expect(sent).toEqual([]);
    expect(await releasing.inWords(home, "beans")).toBe(
      "<earlier>\nThe second bed.\n- twelve kinds\n</earlier>\n<commits>\n- The fourth bed\nStill empty\n- The third bed\n</commits>",
    );
    answers.since = sinceOf([["The third bed", key]]);
    await releasing.releases(home, "beans");
    expect(await releasing.inWords(home, "beans")).toBeNull();
  });

  test("whoever may not, publishes none; and its page is one GitHub has", async () => {
    answers.releases = releasesOf([{ id: 2, tag: "a/b" }], { may: "READ" });
    const releasing = keep();
    expect((await releasing.releases(home, "beans")).mayPublish).toBe(false);
    await expect(releasing.publish(home, "beans", wanted)).rejects.toMatchObject({
      reason: "missing",
    });
    expect(await releasing.page(home, "beans", 2)).toBe(
      "https://github.com/garden/beans/releases/tag/a%2Fb",
    );
    expect(await releasing.page(home, "beans", 9)).toBeNull();
  });
});

test("an AI's words for a version keep their lines, or are none", () => {
  expect(releasedOf({ text: " Two beds.\r\n\r\n- The third\n" })).toBe("Two beds.\n\n- The third");
  for (const none of [null, {}, { text: 1 }, { text: " \n" }, { text: "a".repeat(8001) }])
    expect(releasedOf(none)).toBeNull();
});

describe("the year", () => {
  test("every day, whole weeks, how much, and how much that is for this person", () => {
    const year = readYear(yearOf("2026-12-25", [8, 0, 2]));
    expect(year?.count).toBe(10);
    expect(year?.days).toHaveLength(52 * 7 + 6);
    expect(year?.days.slice(-3)).toEqual([
      { day: "2026-12-23", count: 2, level: 1 },
      { day: "2026-12-24", count: 0, level: 0 },
      { day: "2026-12-25", count: 8, level: 4 },
    ]);
    for (const none of ["", "{}", '{"data":{"viewer":null}}']) expect(readYear(none)).toBeNull();
  });

  test("asked now and then; and anew for somebody else", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const ask = vi.fn(async () => ({ code: 0, out: yearOf("2026-12-25", [1]), said: "" }));
    const years = keepYear(async () => "/made/up/gh", ask);
    await years.year();
    await years.year();
    expect(ask).toHaveBeenCalledTimes(1);
    years.forget();
    await years.year();
    vi.setSystemTime(Date.now() + 16 * 60_000);
    await years.year();
    expect(ask).toHaveBeenCalledTimes(3);
    vi.useRealTimers();
  });
});
