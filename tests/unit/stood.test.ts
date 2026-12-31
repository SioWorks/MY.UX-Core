import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { PartGitHub } from "../../src/kit";
import { countOf } from "../../src/parts/github/repositories";
import { askAt, inAll, kept, lookAt, tell } from "../../src/parts/github/stood";
import type { Standing } from "../../src/shared/github";

// HOW EACH REPOSITORY STOOD, known to all who want to know it: the page, the deck, the count at the tab.
// One look at each serves them all, whatever becomes known meanwhile.

const stands = (more: Partial<Standing> = {}): Standing => ({
  branch: null,
  last: "a".repeat(40),
  toCommit: 0,
  files: [],
  toPush: 0,
  there: null,
  ...more,
});
const names = Array.from({ length: 40 }, (_, i) => `seeds-${i}`);

/** Repositories that are looked at, and each look counted; how one stands is said in `now`. */
function made() {
  const now = new Map<string, Standing>();
  const looked: string[] = [];
  const hearing = new Set<() => void>();
  const github = {
    all: async () => ({
      ok: true,
      value: {
        home: null,
        repositories: names.map((name) => ({
          name,
          link: `https://github.com/garden/${name}`,
          here: true,
          followed: false,
        })),
        coming: null,
        failed: null,
      },
    }),
    stand: async (name: string) => {
      looked.push(name);
      await Promise.resolve();
      return { ok: true, value: structuredClone(now.get(name) ?? stands()) };
    },
    onChange: (hear: () => void) => {
      hearing.add(hear);
      return () => hearing.delete(hear);
    },
  } as unknown as PartGitHub;
  return { github, looked, now };
}

/** A home of its own for each test: what is known of one says nothing of another. */
let home = 0;
beforeEach(() => {
  home++;
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("document", { visibilityState: "visible" });
});
afterEach(() => void vi.unstubAllGlobals());
const settled = () => new Promise((done) => setTimeout(done, 20));

describe("one look for all who want to know", () => {
  test("forty repositories, the page and the count: each is looked at once, whatever GitHub says of them", async () => {
    const { github, looked, now } = made();
    now.set("seeds-3", stands({ toCommit: 2 }));
    const count = countOf(github, `home ${home}`);
    let told = 0;
    const stop = count.subscribe(() => told++);
    // the page opens at the same time, and asks for each what it knows
    const round = Date.now();
    await Promise.all(names.map((name) => lookAt(github, `home ${home}`, name, round)));
    await settled();
    expect(looked).toHaveLength(40);
    expect(count.get()).toEqual({ where: 1, files: 2, commits: 0, fresh: false });

    // GitHub answers for every one, a different hour each: nothing is looked at again for it
    names.forEach((name, i) => {
      const value = stands({ toCommit: name === "seeds-3" ? 2 : 0, there: { at: i, fresh: 0 } });
      tell(`home ${home}`, name, { ok: true, value });
    });
    const before = told;
    tell(`home ${home}`, "seeds-7", {
      ok: true,
      value: stands({ there: { at: 99, fresh: null } }),
    });
    await settled();
    expect(looked).toHaveLength(40);
    expect(count.get()).toEqual({ where: 2, files: 2, commits: 0, fresh: true });
    expect(told).toBe(before + 1);

    // come back to, it is looked at anew, and once
    await new Promise((done) => setTimeout(done, 5));
    window.dispatchEvent(new Event("focus"));
    await settled();
    expect(looked).toHaveLength(80);
    stop();
  });

  test("what was done while it was looked at counts, and not what was seen before", async () => {
    let answer: (told: { ok: true; value: Standing }) => void = () => {};
    const github = {
      stand: () => new Promise((done) => (answer = done as typeof answer)),
    } as unknown as PartGitHub;
    const looking = lookAt(github, `home ${home}`, "beans", Date.now());
    // committed meanwhile
    tell(`home ${home}`, "beans", { ok: true, value: stands({ toPush: 1 }) });
    answer({ ok: true, value: stands({ toCommit: 1 }) });
    expect(await looking).toMatchObject({ value: { toCommit: 0, toPush: 1 } });
    expect(inAll(`home ${home}`, ["beans"])).toMatchObject({ files: 0, commits: 1 });
    // one that cannot be looked at any more counts for nothing, its old numbers least of all
    tell(`home ${home}`, "beans", { ok: false, reason: "no-history" });
    expect(inAll(`home ${home}`, ["beans", "nobody"])).toMatchObject({ where: 0, commits: 0 });
  });

  test("GitHub's answer comes after the folder was looked at anew: what was seen on the way there does not stand", async () => {
    const at = `home ${home}`;
    let files = 0;
    let answer = () => {};
    const github = {
      stand: async () => ({ ok: true, value: stands({ toCommit: files }) }),
      ask: () => {
        // the folder as it is now, told once GitHub has spoken
        const value = stands({ toCommit: files, there: { at: 1, fresh: 3 } });
        return new Promise((done) => (answer = () => done({ ok: true, value })));
      },
    } as unknown as PartGitHub;
    await lookAt(github, at, "beans", Date.now());
    const asked = askAt(github, at, "beans");
    // written meanwhile, and the person comes back to the window
    files = 1;
    await lookAt(github, at, "beans", Date.now() + 1);
    expect(inAll(at, ["beans"])).toMatchObject({ where: 1, files: 1 });
    answer();
    expect(await asked).toMatchObject({ value: { toCommit: 1 } });
    expect(inAll(at, ["beans"])).toMatchObject({ where: 1, files: 1 });
  });

  test("GitHub's answer comes right after the person is back, before anybody has looked: it is older than that, and one looks", async () => {
    const at = `home ${home}`;
    let files = 0;
    let answer = () => {};
    const github = {
      stand: async () => ({ ok: true, value: stands({ toCommit: files }) }),
      ask: () => {
        const value = stands({ toCommit: files, there: { at: 1, fresh: 0 } });
        return new Promise((done) => (answer = () => done({ ok: true, value })));
      },
    } as unknown as PartGitHub;
    const wait = () => new Promise((done) => setTimeout(done, 5));
    const asked = askAt(github, at, "beans");
    await wait();
    files = 1;
    const back = Date.now();
    await wait();
    answer();
    await asked;
    await lookAt(github, at, "beans", back);
    expect(inAll(at, ["beans"])).toMatchObject({ where: 1, files: 1 });

    // and what a commit was answered with is known, but nobody can say from when
    tell(at, "beans", { ok: true, value: stands({ toPush: 1 }) });
    expect(inAll(at, ["beans"])).toMatchObject({ files: 0, commits: 1 });
    await lookAt(github, at, "beans", back);
    expect(inAll(at, ["beans"])).toMatchObject({ files: 1, commits: 0 });
  });

  test("the same answer, asked at another hour, is the one that stood", () => {
    const was = stands({ there: { at: 1, fresh: 2 } });
    expect(kept(was, stands({ there: { at: 2, fresh: 2 } }))).toBe(was);
    const now = stands({ there: { at: 2, fresh: 3 } });
    expect(kept(was, now)).toBe(now);
    expect(kept<Standing | null>(null, now)).toBe(now);
  });
});
