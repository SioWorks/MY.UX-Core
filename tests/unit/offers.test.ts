import { expect, test } from "vitest";
import type { Asked } from "../../src/main/github/github";
import { keepOffers, readPage } from "../../src/main/github/offers";
import { listOf, newsOf } from "../github/answers";

// What there is to choose from: the person's own repositories, those they forked, those with their
// star; read from made-up answers. No question leaves this computer.

const here = async () => "/made/up/gh";
const isStarred = (what: Asked) => what.query.includes("starredRepositories");

test("a page of one's own is read: whose, forked from where, at rest; what is no name left out", () => {
  const read = readPage(
    listOf(
      [
        { name: "beans", words: "Bed by bed", isPrivate: true },
        { name: "site", owner: "the-firm", atRest: true, changed: null },
        { name: "seeds", from: "orchard/seeds" },
        { name: "lost", from: null },
        { name: "../elsewhere" },
      ],
      "more",
    ),
    "own",
  );
  expect(read?.next).toBe("more");
  expect(read?.all).toEqual([
    {
      kind: "mine",
      name: "beans",
      owner: null,
      link: "https://github.com/garden/beans",
      words: "Bed by bed",
      isPrivate: true,
      atRest: false,
      copyOf: null,
      changed: "2026-12-22T09:11:00Z",
      version: null,
    },
    expect.objectContaining({ kind: "mine", owner: "the-firm", atRest: true, changed: null }),
    expect.objectContaining({ kind: "forked", name: "seeds", copyOf: "orchard/seeds" }),
    // forked from one GitHub does not show any more
    expect.objectContaining({ kind: "forked", name: "lost", copyOf: null }),
  ]);
  // only where the original is known can a fork be held against it
  expect(read?.copies).toEqual([
    { fork: expect.objectContaining({ name: "seeds" }), against: "orchard:main" },
  ]);
  expect(readPage(listOf([]), "own")).toEqual({ all: [], copies: [], next: null });
  for (const none of ["", "{}", '{"data":{}}']) expect(readPage(none, "own")).toBeNull();
});

test("both lists, every page, once for all who ask at once; one's own is no followed one", async () => {
  const asked: Asked[] = [];
  const pages: Record<string, string> = {
    own: listOf([{ name: "beans" }], "two"),
    "own two": listOf([{ name: "seeds", from: "orchard/seeds" }]),
    starred: listOf([
      { name: "station", owner: "weather", version: "2.4" },
      { name: "beans" },
      { name: "moss", owner: "forest", from: "old/moss" },
    ]),
  };
  const offers = keepOffers(here, async (_gh, what) => {
    asked.push(what);
    const page = [isStarred(what) ? "starred" : "own", what.said.after].filter(Boolean).join(" ");
    return { code: 0, out: pages[page] ?? "", said: "" };
  });
  const [all, again] = await Promise.all([offers.all(), offers.all()]);
  expect(all.all.map((o) => [o.kind, o.owner, o.name, o.version])).toEqual([
    ["mine", null, "beans", null],
    ["forked", null, "seeds", null],
    ["followed", "weather", "station", "2.4"],
    ["followed", "forest", "moss", null],
  ]);
  expect(all.more).toEqual([]);
  expect(again).toEqual(all);
  expect(asked).toHaveLength(3);
  // to choose anew is to ask anew
  await offers.all();
  expect(asked).toHaveLength(6);
  // half a list is none
  pages["own two"] = "";
  await expect(offers.all()).rejects.toMatchObject({ reason: "odd" });
  await expect(
    keepOffers(
      async () => null,
      async () => ({ code: 0, out: "", said: "" }),
    ).all(),
  ).rejects.toMatchObject({ reason: "no-gh" });
});

test("more than five pages are not asked for, and that is said", async () => {
  let asked = 0;
  const offers = keepOffers(here, async (_gh, what) => {
    if (!isStarred(what)) return { code: 0, out: listOf([]), said: "" };
    asked++;
    return { code: 0, out: listOf([{ name: `p${asked}`, owner: "forest" }], "on"), said: "" };
  });
  expect((await offers.all()).more).toEqual(["followed"]);
  expect(asked).toBe(5);
});

test("what is new in the originals: twenty forks in a question, one that cannot be compared left out", async () => {
  const questions: string[][] = [];
  const offers = keepOffers(here, async (_gh, what) => {
    if (isStarred(what)) return { code: 0, out: listOf([]), said: "" };
    if (!what.said.n0)
      return {
        code: 0,
        out: listOf(
          Array.from({ length: 23 }, (_, i) => ({ name: `f${i}`, from: `orchard/f${i}` })),
        ),
        said: "",
      };
    const names = Object.entries(what.said).flatMap(([k, v]) => (k.startsWith("n") ? [v] : []));
    questions.push(names);
    // the first one of each question cannot be compared: gh says no, and hands on the rest
    return {
      code: 1,
      out: newsOf(...names.map((_, i) => (i ? i : null))),
      said: "gh: no such ref",
    };
  });
  // nothing was listed yet
  expect(await offers.news()).toEqual({});
  await offers.all();
  const news = await offers.news();
  expect(questions.map((q) => q.length)).toEqual([20, 3]);
  expect(Object.keys(news)).toHaveLength(21);
  expect(news["https://github.com/garden/f1"]).toBe(1);
  expect(news["https://github.com/garden/f22"]).toBe(2);
  expect(news["https://github.com/garden/f0"]).toBeUndefined();
});
