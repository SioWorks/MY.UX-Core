import { describe, expect, test } from "vitest";
import { bundle, type Each, lineOf, waitingFirst } from "../../src/parts/github/lines";
import { inTheirOrder } from "../../src/parts/github/repositories";
import { whatWaits } from "../../src/parts/github/words";
import type { AboutGitHub, Standing } from "../../src/shared/github";

// EVERY REPOSITORY AS A LINE: what waits stands at its place, what is known of nobody is not claimed,
// and all of them together are their sums.

const stands = (more: Partial<Standing> = {}): Standing => ({
  branch: null,
  last: null,
  toCommit: 0,
  files: [],
  toPush: 0,
  there: { at: 1, fresh: 0 },
  ...more,
});
const about = (more: Partial<AboutGitHub> = {}): AboutGitHub => ({
  words: "",
  isPrivate: false,
  isMine: true,
  original: null,
  changed: null,
  checks: null,
  requests: 0,
  live: null,
  releases: [],
  ...more,
});
const each = (name: string, more: Partial<Each> = {}): Each => ({
  name,
  title: name,
  link: `https://github.com/garden/${name}`,
  here: true,
  followed: false,
  standing: stands(),
  about: about(),
  isNew: false,
  ...more,
});
const live = { name: "beans.example", since: "2020-12-12T10:00:00Z", newest: true, next: null };
const checks = (state: "passed" | "failed" | "running") => ({
  state,
  all: [{ name: "test", state }],
});

describe("one repository", () => {
  test("nothing known yet: a line to GitHub, and nothing claimed of it", () => {
    const line = lineOf(each("beans", { standing: null, about: null }));
    expect(line).toMatchObject({ home: 0, push: 0, fresh: 0, way: null, out: null, beyond: null });
    expect(line.hub.state).toBe("rest");
    expect(line.waits).toEqual([]);
  });

  test("what waits, each at its place, the first to be done with first; the files by their names", () => {
    const line = lineOf(
      each("beans", {
        standing: stands({
          toCommit: 4,
          files: ["Beds/Beans.md", "Peas.md", "Pond.md"],
          toPush: 2,
          there: { at: 1, fresh: 3 },
        }),
        about: about({ requests: 1, checks: checks("failed"), live }),
      }),
    );
    expect(line.home).toBe(4);
    expect([line.push, line.fresh]).toEqual([2, 3]);
    expect(line.way?.words).toBe("2 to push, 3 new there");
    expect(line.hub.state).toBe("failed");
    expect(line.waits.map((w) => w.what)).toEqual([
      "commit",
      "push",
      "checks",
      "requests",
      "newest",
    ]);
    expect(line.waits[0]).toMatchObject({
      say: "4 files to commit",
      more: "Beans.md, Peas.md and 2 more",
    });
    expect(line.waits[2]).toMatchObject({ say: "check failed", more: "test" });
  });

  test("something new there, and nobody knows how much; GitHub not reached claims nothing", () => {
    const some = lineOf(each("beans", { standing: stands({ there: { at: 1, fresh: null } }) }));
    expect(some.fresh).toBe("some");
    expect(some.waits[0]?.say).toBe("New on GitHub");
    const not = lineOf(each("beans", { standing: stands({ there: { at: 1, why: "offline" } }) }));
    expect(not.fresh).toBe(0);
    expect(not.waits).toEqual([]);
  });

  test("out in the world: there, on its way, not arrived; a fork ends at its original", () => {
    const out = (more: Partial<AboutGitHub>) => lineOf(each("beans", { about: about(more) }));
    expect(out({ live }).out).toMatchObject({ name: "beans.example", kind: "there" });
    const broken = out({
      live: { ...live, newest: false, next: "failed" },
      checks: checks("failed"),
    });
    expect(broken.out?.kind).toBe("broken");
    expect(broken.beyond).toEqual({ words: "didn't arrive", tone: "needs" });
    expect(out({ live: { ...live, next: "running" } }).out?.kind).toBe("coming");
    const original = { name: "orchard/beans", fresh: 14, commits: [], brings: true };
    const fork = out({ original });
    expect(fork.out).toEqual({ name: "orchard/beans", since: "14 new there", kind: "there" });
    // it would always wait
    expect(fork.waits).toEqual([]);
  });

  test("not on this computer; and one only followed: its version, and nobody's requests", () => {
    const away = lineOf(each("beans", { here: false, standing: null }));
    expect(away.home).toBe("away");
    expect(away.way?.words).toBe("not on this computer");
    const releases = [{ name: "2.5", when: "2020-12-12T10:00:00Z" }];
    const followed = { here: false, followed: true, standing: null };
    const known = about({ isMine: false, requests: 9, releases });
    const seen = lineOf(each("weather", { ...followed, about: known }));
    expect(seen.home).toBeNull();
    expect(seen.waits).toEqual([]);
    expect(seen.beyond?.words).toMatch(/^2\.5, /);
    const news = lineOf(each("weather", { ...followed, about: known, isNew: true }));
    expect(news.waits).toMatchObject([{ what: "version", say: "2.5 is out", tone: "good" }]);
  });
});

test("only what can be opened waits: not the checks of one followed, nor anything of one that is not here", () => {
  const more = {
    checks: checks("failed"),
    requests: 3,
    original: { name: "orchard/beans", fresh: 14, commits: [], brings: true },
  };
  const here = each("beans", { about: about(more) });
  expect(whatWaits([here]).map((w) => w.what)).toEqual(["checks", "requests", "original"]);
  const followed = { here: false, followed: true, standing: null };
  for (const one of [
    each("weather", { ...followed, about: about({ ...more, isMine: false }) }),
    each("beans", { here: false, standing: null, about: about(more) }),
  ]) {
    expect(whatWaits([one])).toEqual([]);
    expect(lineOf(one).waits).toEqual([]);
    expect(bundle([one]).requests).toBe(0);
  }
  // of one followed nothing is said of its checks; of one's own it is, wherever its files are
  const weather = lineOf(each("weather", { ...followed, about: about(more) }));
  expect([weather.hub.state, weather.beyond]).toEqual(["rest", null]);
  expect(lineOf(each("beans", { here: false, about: about(more) })).hub.state).toBe("failed");
  expect(bundle([each("weather", { ...followed, about: about(more) })]).failed).toBe(0);
});

test("the home itself, one new on its way, those with files, the last added first; those followed under them", () => {
  const one = (name: string, followed = false) => ({
    name,
    link: `https://github.com/garden/${name}`,
    here: !followed,
    followed,
  });
  const now = {
    home: { name: "Mine", link: "https://github.com/garden/home" },
    repositories: [one("beans"), one("weather", true), one("peas")],
  };
  const coming = (name: string) =>
    ({ name, link: one(name).link, step: "asking", percent: 0 }) as const;
  const names = (...of: Parameters<typeof inTheirOrder>) => inTheirOrder(...of).map((p) => p.title);
  expect(names(now)).toEqual(["Mine", "peas", "beans", "weather"]);
  expect(names(now, coming("corn"))).toEqual(["Mine", "corn", "peas", "beans", "weather"]);
  // one on the list already comes in its place
  expect(names(now, coming("beans"))).toEqual(["Mine", "peas", "beans", "weather"]);
});

test("those where something waits first, else as they came", () => {
  const all = [
    each("a"),
    each("b", { standing: stands({ toPush: 1 }) }),
    each("c"),
    each("d", { standing: stands({ toCommit: 1 }) }),
  ];
  expect(waitingFirst(all.map(lineOf)).map((l) => l.name)).toEqual(["b", "d", "a", "c"]);
});

test("all of them as one: the sums; that checks passed is said only where none did not", () => {
  const passed = each("a", {
    standing: stands({ toCommit: 2, toPush: 1 }),
    about: about({ checks: checks("passed"), live }),
  });
  const other = each("b", {
    standing: stands({ toCommit: 1, there: { at: 1, fresh: 2 } }),
    about: about({ requests: 2 }),
  });
  expect(bundle([passed, other])).toEqual({
    commit: 3,
    push: 1,
    fresh: 2,
    failed: 0,
    running: false,
    requests: 2,
    versions: 0,
    live: 1,
    passed: true,
  });
  const failed = each("c", {
    about: about({ checks: checks("failed") }),
    standing: stands({ there: { at: 1, fresh: null } }),
  });
  expect(bundle([passed, other, failed])).toMatchObject({
    failed: 1,
    passed: false,
    fresh: "some",
  });
});
