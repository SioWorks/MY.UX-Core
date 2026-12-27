import { describe, expect, test } from "vitest";
import {
  inOrder,
  movedOrder,
  orderedPaths,
  ordersIn,
  withOrder,
  withoutOrdered,
} from "../../src/shared/order";

// The order given to what is in a folder: kept by the folder's path, along with what moves, new
// things after what has a place.

const held = {
  "brains/Garden": ["Rows.md", "Beds", "Water.md"],
  "brains/Garden/Beds": ["South.md", "North.md"],
  "brains/Work": ["today.md", "Ideas"],
};

describe("the order of a folder", () => {
  test("given and taken away; written in the paths' order", () => {
    expect(withOrder(undefined, "brains/Work", ["b.md", "a.md"])).toEqual({
      "brains/Work": ["b.md", "a.md"],
    });
    const more = withOrder(held, "brains/Archive", ["x.md"]);
    expect(Object.keys(more)[0]).toBe("brains/Archive");
    expect(withOrder(held, "brains/Work", null)).toEqual({
      "brains/Garden": held["brains/Garden"],
      "brains/Garden/Beds": held["brains/Garden/Beds"],
    });
    expect(withOrder({}, "brains/Work", ["a.md", "a.md", "b.md"])["brains/Work"]).toEqual([
      "a.md",
      "b.md",
    ]);
  });

  test("a new name stands where the old one stood, and a folder takes its own order along", () => {
    const now = movedOrder(held, "brains/Garden/Beds", "brains/Garden/Plots");
    expect(now["brains/Garden"]).toEqual(["Rows.md", "Plots", "Water.md"]);
    expect(now["brains/Garden/Plots"]).toEqual(["South.md", "North.md"]);
    expect(now["brains/Garden/Beds"]).toBeUndefined();
  });

  test("moved into another folder it has no place there yet, and leaves none behind", () => {
    const now = movedOrder(held, "brains/Garden/Beds", "brains/Work/Beds");
    expect(now["brains/Garden"]).toEqual(["Rows.md", "Water.md"]);
    expect(now["brains/Work"]).toEqual(["today.md", "Ideas"]);
    expect(now["brains/Work/Beds"]).toEqual(["South.md", "North.md"]);
  });

  test("what something long gone left under the new name is no place of this one", () => {
    const now = movedOrder(held, "brains/Garden/Water.md", "brains/Garden/Rows.md");
    expect(now["brains/Garden"]).toEqual(["Beds", "Rows.md"]);
    expect(movedOrder(held, "brains/Garden/New.md", "brains/Garden/Rows.md")).toMatchObject({
      "brains/Garden": ["Beds", "Water.md"],
    });
  });

  test("gone, it has no place; a brain gone, nothing of it is left", () => {
    expect(withoutOrdered(held, "brains/Garden/Beds")).toEqual({
      "brains/Garden": ["Rows.md", "Water.md"],
      "brains/Work": held["brains/Work"],
    });
    expect(withoutOrdered(held, "brains/Garden")).toEqual({ "brains/Work": held["brains/Work"] });
    // a brain whose name only begins the same keeps its own
    expect(withoutOrdered({ "brains/Gardens": ["a.md"] }, "brains/Garden")).toEqual({
      "brains/Gardens": ["a.md"],
    });
  });

  test("what is no order is left out", () => {
    for (const odd of [null, 7, "x", [["a.md"]]]) expect(ordersIn(odd)).toEqual({});
    expect(ordersIn({ "brains/A": "a.md", "brains/B": [3, "", "b.md"], "brains/C": [] })).toEqual({
      "brains/B": ["b.md"],
    });
    expect(orderedPaths(ordersIn({ "brains/B": ["b.md", "C"] }))).toEqual([
      "brains/B/b.md",
      "brains/B/C",
    ]);
  });

  test("sorted: what has a place at it, what came later after it, as it would stand otherwise", () => {
    const at = (names: string[]) => names.map((n) => ({ path: `brains/Work/${n}` }));
    const byName = (a: { path: string }, b: { path: string }) => a.path.localeCompare(b.path);
    const sorted = inOrder(
      at(["a.md", "b.md", "c.md", "d.md"]),
      ["d.md", "gone.md", "b.md"],
      byName,
    );
    expect(sorted).toEqual(at(["d.md", "b.md", "a.md", "c.md"]));
    expect(inOrder(at(["b.md", "a.md"]), undefined, byName)).toEqual(at(["a.md", "b.md"]));
  });
});
