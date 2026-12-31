import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import type { readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { allNotes, listNotes } from "../../src/main/notes/notes";

// THE HOME LISTED while somebody else works in it: what happens between a folder read and what is in
// it looked at, done here at just that moment.

const between = vi.hoisted(() => ({ read: (_folder: string) => {} }));
vi.mock("node:fs/promises", async (original) => {
  const real = await original<typeof import("node:fs/promises")>();
  const reading = async (...asked: Parameters<typeof readdir>) => {
    const found = await real.readdir(...asked);
    between.read(String(asked[0]));
    return found;
  };
  return { ...real, readdir: reading };
});

let home: string;
const at = (...names: string[]) => path.join(home, "brains", "One", ...names);
beforeEach(() => {
  home = mkdtempSync(path.join(tmpdir(), "my-ux-listing-"));
  mkdirSync(at("Inner"), { recursive: true });
  writeFileSync(at("today.md"), "today");
  writeFileSync(at("Inner", "deep.md"), "deep");
});
afterEach(() => {
  between.read = () => {};
  rmSync(home, { recursive: true, force: true });
});
const paths = async (listed: ReturnType<typeof listNotes>) => (await listed).map((e) => e.path);

test("what goes while a brain is listed is left out, and the rest is told", async () => {
  between.read = (folder) => {
    // the note after its folder was read, and the folder in it before its own turn
    if (folder === at())
      for (const gone of ["today.md", "Inner"]) rmSync(at(gone), { recursive: true, force: true });
  };
  writeFileSync(at("stays.md"), "stays");
  expect(await paths(listNotes(home, "One"))).toEqual(["brains/One/Inner", "brains/One/stays.md"]);
  expect(await allNotes(home)).toEqual(["brains/One/stays.md"]);
});

test("several ask while one looks: they share the next look, and none is told what is older than the question", async () => {
  let looks = 0;
  const later: Promise<string[]>[] = [];
  between.read = (folder) => {
    if (folder !== at() || looks++) return;
    // this folder is passed already: a note is made in it now, and asked for
    writeFileSync(at("new.md"), "new");
    for (const _ of [1, 2, 3]) later.push(paths(listNotes(home, "One")));
  };
  expect(await paths(listNotes(home, "One"))).not.toContain("brains/One/new.md");
  for (const listed of await Promise.all(later)) expect(listed).toContain("brains/One/new.md");
  expect(later).toHaveLength(3);
  expect(looks).toBe(2);
  // nothing is kept: asked later, it is looked at anew
  writeFileSync(at("newer.md"), "newer");
  expect(await paths(listNotes(home, "One"))).toContain("brains/One/newer.md");
});
