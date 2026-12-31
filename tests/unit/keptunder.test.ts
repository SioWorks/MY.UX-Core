import { beforeEach, expect, test, vi } from "vitest";

// WHAT THE DESK KEEPS ON THIS COMPUTER stands under a home's key. Until 0.3.4 what was looked at and
// the open folders stood under its name: they come along, once, and two homes of one name no longer
// share them.

const held = new Map<string, string>();
beforeEach(() => {
  held.clear();
  vi.resetModules();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => held.get(key) ?? null,
    setItem: (key: string, value: string) => void held.set(key, value),
    removeItem: (key: string) => void held.delete(key),
  });
});

const ONE = { name: "Mine", key: "/one/Mine" };
const OTHER = { name: "Mine", key: "/two/Mine" };
const load = async () => ({
  ...(await import("../../src/parts/desk/seen")),
  ...(await import("../../src/parts/desk/place")),
});

test("what was kept under the name comes along, and the next home of that name begins its own", async () => {
  const seen = { since: 5, notes: { "brains/A/a.md": 9 } };
  held.set("myux.desk.seen:Mine", JSON.stringify(seen));
  held.set("myux.desk.folders:Mine:A", JSON.stringify(["brains/A/Beds"]));
  const desk = await load();
  expect(desk.readSeen(desk.seenKey(ONE))).toEqual(seen);
  expect([...desk.foldersOpen(desk.foldersKeyOf(ONE, "A"))]).toEqual(["brains/A/Beds"]);
  expect([...held.keys()].filter((key) => key.includes(":Mine"))).toEqual([]);

  expect(desk.readSeen(desk.seenKey(OTHER)).notes).toEqual({});
  expect([...desk.foldersOpen(desk.foldersKeyOf(OTHER, "A"))]).toEqual([]);
  // each its own from now on, also after the next start
  desk.openFolders(desk.foldersKeyOf(OTHER, "A"), new Set(["brains/A/Tools"]));
  vi.resetModules();
  const next = await load();
  expect([...next.foldersOpen(next.foldersKeyOf(ONE, "A"))]).toEqual(["brains/A/Beds"]);
  expect([...next.foldersOpen(next.foldersKeyOf(OTHER, "A"))]).toEqual(["brains/A/Tools"]);
});

test("what stands under the key already is not written over", async () => {
  held.set("myux.desk.seen:Mine", JSON.stringify({ since: 1, notes: {} }));
  held.set("myux.desk.seen:/one/Mine", JSON.stringify({ since: 7, notes: {} }));
  const desk = await load();
  expect(desk.readSeen(desk.seenKey(ONE)).since).toBe(7);
  expect(held.has("myux.desk.seen:Mine")).toBe(false);
});
