import { describe, expect, test } from "vitest";
import { placeAt, putAt, type Spot } from "../../src/renderer/src/deck/spots";
import {
  asKept,
  type DeckPiece,
  deckIn,
  keyOf,
  type Offers,
  standingOn,
  waiting,
} from "../../src/shared/deck";

// THE DECK'S PIECES: read whatever stands in my.ux.json, set beside what the parts offer now, and
// written so that nothing is lost of what is away; and the place a hand finds among them.

const S = ["l", "m", "s"] as const;
/** The Desk with these brains, and two parts of one piece each. */
const offers = (brains: string[] | null, ...others: string[]): Offers => [
  {
    pieces: [
      { part: "desk", name: "All brains", sizes: S },
      ...(brains ?? []).map((of) => ({ part: "desk", of, name: of, sizes: S })),
    ],
    all: brains !== null,
  },
  ...others.map((part) => ({ pieces: [{ part, name: part, sizes: [] }], all: true })),
];
const ALL = offers(["Garden", "House"], "logs", "github");
const keys = (deck: readonly DeckPiece[], from: Offers) => standingOn(deck, from).map(keyOf);

test("what is no piece is left out, a size nobody knows too, and a second one of the same", () => {
  for (const none of [undefined, null, "large", 4, {}, { desk: "l" }])
    expect(deckIn(none)).toEqual([]);
  expect(
    deckIn([
      { part: "desk", size: "m", more: 1 },
      { part: "desk", of: "Garden", size: "s" },
      { part: "logs", size: "huge", off: true },
      { part: "" },
      "github",
      null,
      { size: "l" },
      { part: "desk", size: "s" },
      { part: "github", of: "", off: "yes" },
    ]),
  ).toEqual([
    { part: "desk", size: "m" },
    { part: "desk", of: "Garden", size: "s" },
    { part: "logs", off: true },
    { part: "github" },
  ]);
});

describe("what stands on the deck", () => {
  test("nothing chosen: every part's own, as it comes; its brains wait in the tray, small", () => {
    const standing = standingOn([], ALL);
    expect(standing.map(keyOf)).toEqual(["desk", "logs", "github"]);
    expect(standing.map((p) => p.size)).toEqual(["l", undefined, undefined]);
    expect(waiting(standing, ALL).map((p) => [keyOf(p), p.size])).toEqual([
      ["desk/Garden", "s"],
      ["desk/House", "s"],
    ]);
  });
  test("as chosen, one taken off stays off, and a module added since stands at the end", () => {
    const deck: DeckPiece[] = [
      { part: "github" },
      { part: "desk", of: "House", size: "m" },
      { part: "desk", off: true },
    ];
    expect(keys(deck, ALL)).toEqual(["github", "desk/House", "logs"]);
    expect(waiting(standingOn(deck, ALL), ALL).map(keyOf)).toEqual(["desk", "desk/Garden"]);
  });
  test("a brain that is gone has no piece; while the Desk still looks, it stands where it stood", () => {
    const deck: DeckPiece[] = [{ part: "desk", of: "Gone", size: "l" }, { part: "logs" }];
    expect(keys(deck, ALL)).toEqual(["logs", "desk", "github"]);
    const [first] = standingOn(deck, offers(null, "logs"));
    expect(first).toMatchObject({ of: "Gone", name: "Gone", size: "l" });
  });
  test("a size a piece is not made for is the one it comes in", () => {
    expect(standingOn([{ part: "logs", size: "s" }], ALL)[0]?.size).toBeUndefined();
  });
});

describe("what is kept", () => {
  test("read again it stands the same, whatever was moved, sized or taken off", () => {
    const standing = standingOn(
      [{ part: "desk", of: "Garden", size: "s" }, { part: "github" }, { part: "logs", off: true }],
      ALL,
    );
    const kept = asKept(standing, [], ALL);
    expect(kept).toEqual([
      { part: "desk", of: "Garden", size: "s" },
      { part: "github" },
      { part: "desk", size: "l" },
      { part: "logs", off: true },
    ]);
    expect(standingOn(deckIn(JSON.parse(JSON.stringify(kept))), ALL)).toEqual(standing);
    // everything taken off: the deck is empty, and stays so
    expect(standingOn(asKept([], kept, ALL), ALL)).toEqual([]);
  });
  test("a module switched off and a brain that is away are not forgotten", () => {
    const deck: DeckPiece[] = [
      { part: "github" },
      { part: "desk", of: "House", size: "m" },
      { part: "logs", off: true },
    ];
    const less = offers(["Garden"]);
    const kept = asKept(standingOn(deck, less), deck, less);
    expect(kept).toEqual([{ part: "desk", size: "l" }, ...deck]);
    expect(keys(kept, ALL)).toEqual(["desk", "github", "desk/House"]);
  });
});

describe("the place a hand finds", () => {
  // one large, two medium beside it
  const spots: Spot[] = [
    { key: "a", x: 0, y: 0, w: 700, h: 500 },
    { key: "b", x: 716, y: 0, w: 700, h: 240 },
    { key: "c", x: 716, y: 256, w: 700, h: 240 },
  ];
  test("before the piece it is over, or after it", () => {
    expect(placeAt(100, 100, spots, null)).toEqual({ at: 0, over: "a<" });
    expect(placeAt(600, 100, spots, null)).toEqual({ at: 1, over: "a>" });
    expect(placeAt(800, 300, spots, null)).toEqual({ at: 2, over: "c<" });
  });
  test("over its own place, and in the room between two, it stays; on free ground it is the last", () => {
    const [a, b, c] = spots as [Spot, Spot, Spot];
    expect(placeAt(800, 100, [a, c], b)).toBeNull();
    expect(placeAt(708, 100, spots, null)).toBeNull();
    expect(placeAt(400, 900, spots, null)).toEqual({ at: 3, over: "" });
    expect(placeAt(10, 10, [], null)).toEqual({ at: 0, over: "" });
  });
  test("put there among the others", () => {
    expect(putAt(["a", "b"], "x", 0)).toEqual(["x", "a", "b"]);
    expect(putAt(["a", "b"], "x", 2)).toEqual(["a", "b", "x"]);
  });
});
