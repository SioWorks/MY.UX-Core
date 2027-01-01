import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { measure, pointedFrom } from "../../src/main/notes/measure";
import { readsOf } from "./reads";

// THE NOTES MEASURED: words, and links that lead nowhere — said only of what is truly not there.

let root: string;
let home: string;
const write = (name: string, text: string) => {
  const file = path.join(home, ...name.split("/"));
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, text);
  return file;
};
beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "my-ux-measure-"));
  home = path.join(root, "home");
  mkdirSync(path.join(home, "brains", "Garden"), { recursive: true });
});
afterEach(() => {
  vi.useRealTimers();
  rmSync(root, { recursive: true, force: true });
});
/** A while later: what was written until now is no longer of this moment. */
const later = () => vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + 60_000 });

const measured = async () =>
  Object.fromEntries((await measure(home)).map(({ path: at, ...rest }) => [at, rest]));

test("every note of the home with its words; one that is no text has none", async () => {
  write("AGENTS.md", "# My rules\n\nTwo words\n");
  write("brains/Garden/Beans.md", "Along the  south\nwall\t.\n");
  write("brains/Garden/Empty.md", "");
  writeFileSync(path.join(home, "brains", "Garden", "Picture.md"), new Uint8Array([0, 159, 1]));
  write("brains/Garden/list.txt", "not a note");
  expect(await measured()).toEqual({
    "AGENTS.md": { words: 4, lost: [] },
    "brains/Garden/Beans.md": { words: 4, lost: [] },
    "brains/Garden/Empty.md": { words: 0, lost: [] },
    "brains/Garden/Picture.md": { words: null, lost: [] },
  });
});

test("a link is lost when nothing is there: no note, no other file, no folder", async () => {
  write("brains/Garden/Beds/South wall.md", "[up](../Plan.md)\n");
  write("brains/Garden/plan.pdf", "x");
  write(
    "brains/Garden/Plan.md",
    [
      "[the wall](Beds/South%20wall.md#top) [[South wall]] [folder](Beds) [paper](plan.pdf)",
      "[web](https://example.org) [top](#top) [outside](../../../else.md) ![picture](gone.png)",
      "[[sketch.png]] `[code](nowhere.md)`",
      "[shed](The%20shed.md)",
      "and [[Nobody knows]], [deep](Gone/Deep/note.md)",
    ].join("\n"),
  );
  const all = await measured();
  expect(all["brains/Garden/Beds/South wall.md"]?.lost).toEqual([]);
  expect(all["brains/Garden/Plan.md"]?.lost).toEqual([
    { line: 4, to: "The%20shed.md" },
    { line: 5, to: "Nobody knows" },
    { line: 5, to: "Gone/Deep/note.md" },
  ]);
});

test("a note is read again only when it changed, and a link is judged anew each time", async () => {
  const plan = "brains/Garden/Plan.md";
  const file = write(plan, "[shed](Shed.md)\n");
  later();
  const first = { words: 1, lost: [{ line: 1, to: "Shed.md" }] };
  expect((await measured())[plan]).toEqual(first);
  const read = readsOf(home);
  expect((await measured())[plan]).toEqual(first);
  expect(read()).toEqual([]);
  // the note it leads to is made: nothing in Plan changed, and its link is lost no more
  write("brains/Garden/Shed.md", "Tools\n");
  expect((await measured())[plan]?.lost).toEqual([]);
  expect(read()).toEqual(["brains/Garden/Shed.md"]);
  writeFileSync(file, "a b c d e f g h, and more\n");
  expect((await measured())[plan]).toEqual({ words: 10, lost: [] });
  rmSync(file);
  expect(Object.keys(await measured())).toEqual(["brains/Garden/Shed.md"]);
});

test("changed, and as long as it was: put back with its old time, or written twice in one moment", async () => {
  const plan = "brains/Garden/Plan.md";
  const file = write(plan, "one two three\n");
  utimesSync(file, 1000, 1000);
  later();
  expect((await measured())[plan]?.words).toBe(3);
  writeFileSync(file, "one two-three\n");
  utimesSync(file, 1000, 1000);
  expect((await measured())[plan]?.words).toBe(2);
  // of this very moment: a disk that counts in steps of two seconds would not tell the next change from it
  vi.useRealTimers();
  writeFileSync(file, "one two three\n");
  expect((await measured())[plan]?.words).toBe(3);
  const read = readsOf(home);
  await measured();
  expect(read()).toEqual([plan]);
});

test("who points at a note, asked again and again: read once, and anew when it changed", async () => {
  const file = write("brains/Garden/Plan.md", "[shed](Shed.md) and\n@brains/x.md\n");
  write("brains/Garden/Shed.md", "Tools\n");
  later();
  const shed = "brains/Garden/Shed.md";
  const plan = { path: "brains/Garden/Plan.md", line: 1 };
  expect(await pointedFrom(home, shed)).toEqual([plan]);
  const read = readsOf(home);
  expect(await pointedFrom(home, shed)).toEqual([plan]);
  expect(read()).toEqual([]);
  writeFileSync(file, "\n\n[[Shed]]\n");
  expect(await pointedFrom(home, shed)).toEqual([{ ...plan, line: 3 }]);
  rmSync(file);
  expect(await pointedFrom(home, shed)).toEqual([]);
});
