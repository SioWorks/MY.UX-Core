import { describe, expect, test } from "vitest";
import eight from "../../palettes/eight.json";
import { contrast, mix, paletteFrom } from "../../src/kit/ladder";
import { PALETTES } from "../../src/kit/palettes";
import {
  COLOURS,
  colouredOf,
  coloursIn,
  holdsColour,
  movedColours,
  withColour,
  withoutColour,
} from "../../src/shared/colours";

// THE COLOURS OF FILES AND FOLDERS: kept by path, going along with what moves, the rest letter for
// letter; and measured — every name's colour, and the look's own writing, on every background.

describe("kept by path", () => {
  const held = {
    "brains/Garden/Beds": { background: "green" },
    "brains/Garden/Beds/Beans.md": { text: "red" },
    "brains/Garden/Beds 2/Peas.md": { background: "teal", text: "pink" },
    "AGENTS.md": { text: "blue" },
  };
  test("given, changed, and taken away; nothing given, and it is named no more", () => {
    const now = withColour(held, "brains/Garden/Plan.md", { background: "blue" });
    expect(now["brains/Garden/Plan.md"]).toEqual({ background: "blue" });
    expect(withColour(now, "brains/Garden/Plan.md", {})).toEqual(held);
    expect(withColour(undefined, "a.md", { text: "red" })).toEqual({ "a.md": { text: "red" } });
    // in the paths' order, whatever was given last
    expect(Object.keys(now)).toEqual([...Object.keys(now)].sort());
  });
  test("a folder moved takes along all that is in it, and nothing beside it", () => {
    const now = movedColours(held, "brains/Garden/Beds", "brains/Work/Rows");
    expect(now).toEqual({
      "AGENTS.md": { text: "blue" },
      "brains/Garden/Beds 2/Peas.md": { background: "teal", text: "pink" },
      "brains/Work/Rows": { background: "green" },
      "brains/Work/Rows/Beans.md": { text: "red" },
    });
  });
  test("what something long gone left at the new place is no colour of what moves there", () => {
    const left = { "a/x.md": { text: "red" }, "a/y.md": { text: "blue" } };
    expect(movedColours(left, "a/x.md", "a/y.md")).toEqual({ "a/y.md": { text: "red" } });
    expect(movedColours(left, "a/z.md", "a/y.md")).toEqual({ "a/x.md": { text: "red" } });
  });
  test("a folder in the bin takes its own along", () => {
    expect(Object.keys(withoutColour(held, "brains/Garden/Beds"))).toEqual([
      "brains/Garden/Beds 2/Peas.md",
      "AGENTS.md",
    ]);
    expect(holdsColour(held, "brains/Garden")).toBe(true);
    expect(holdsColour(held, "brains/Gard")).toBe(false);
  });
  test("what is none of the eight is left out when read, and stays in the file", () => {
    const later = {
      ...held,
      "b.md": { background: "gold", text: "red" },
      "c.md": { mark: "star" },
    };
    expect(coloursIn(later)["b.md"]).toEqual({ text: "red" });
    expect(coloursIn(later)["c.md"]).toBeUndefined();
    expect(withColour(later, "d.md", { text: "red" })["c.md"]).toEqual({ mark: "star" });
    for (const odd of [null, 7, "red", [], { background: 3 }]) expect(colouredOf(odd)).toEqual({});
    for (const odd of [null, 7, "red", [{ background: "red" }]]) expect(coloursIn(odd)).toEqual({});
  });
});

describe("the eight", () => {
  const IDS = COLOURS.map((c) => c.id);
  // the five palettes, and Auto's from every hue
  const LOOKS = [...PALETTES, ...Array.from({ length: 24 }, (_, i) => paletteFrom(i * 15))];

  for (const mode of ["light", "dark"] as const) {
    const of = eight[mode];
    const other = eight[mode === "light" ? "dark" : "light"];
    test(`${mode}: each its own, every name's colour on every background`, () => {
      expect(Object.keys(of)).toEqual(IDS);
      expect(new Set(IDS.map((id) => of[id].background)).size).toBe(8);
      for (const ground of IDS)
        for (const name of IDS)
          expect(
            contrast(of[name].text, of[ground].background),
            `${name} on ${ground}`,
          ).toBeGreaterThanOrEqual(4.5);
    });
    test(`${mode}: white on the full colour`, () => {
      for (const id of IDS)
        expect(contrast("#ffffff", of[id].full), id).toBeGreaterThanOrEqual(4.5);
    });
    test(`${mode}: in every palette, the look's writing on them, their names on the look`, () => {
      for (const look of LOOKS) {
        const t = look[mode];
        for (const id of IDS) {
          expect(contrast(t.ink, of[id].background), id).toBeGreaterThanOrEqual(4.5);
          for (const ground of ["frame", "card", "nest", "raised", "soft"] as const)
            expect(contrast(of[id].text, t[ground]), `${id} on ${ground}`).toBeGreaterThanOrEqual(
              4.5,
            );
          expect(contrast(other[id].text, t.pill), `${id} lit`).toBeGreaterThanOrEqual(4.5);
          // under Always read, on its frame's green
          const always = mix(t.good, t.card, 0.07);
          expect(contrast(of[id].text, always), `${id} always read`).toBeGreaterThanOrEqual(4.5);
        }
      }
    });
  }
});
