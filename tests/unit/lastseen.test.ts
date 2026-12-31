import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { keepLastSeen } from "../../src/main/notes/lastseen";
import { readNote } from "../../src/main/notes/notes";
import { keepWritten } from "../../src/main/notes/written";
import { toldLines } from "../../src/shared/changed";

// Each note as it was last seen: a home met counts as seen; a change from outside is told once;
// what the person or MY.UX writes is none; a note moved, renamed elsewhere or gone.

const DAY = 24 * 60 * 60 * 1000;

let root: string;
let home: string;
const at = (...names: string[]) => path.join(home, ...names);
const write = (name: string, text: string) => {
  mkdirSync(path.dirname(at(name)), { recursive: true });
  writeFileSync(at(name), text);
};
const told: unknown[] = [];
const keep = () => keepLastSeen(path.join(root, "last-seen"), (e) => told.push(e));
/** Where the copies of the one home lie. */
const kept = () => {
  const [one = ""] = readdirSync(path.join(root, "last-seen"));
  return path.join(root, "last-seen", one);
};

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "my-ux-seen-"));
  home = path.join(root, "home");
  told.length = 0;
  write("AGENTS.md", "# Rules\n");
  write("brains/Garden/Plan.md", "One\n\nTwo\n");
  write("brains/Garden/Beds/South.md", "South\n");
});
afterEach(() => {
  expect(told).toEqual([]);
  rmSync(root, { recursive: true, force: true });
});

test("a home met for the first time counts as seen; after that a change is told, once", async () => {
  const seen = keep();
  await seen.meet(home);
  expect(await seen.look(home, "brains/Garden/Plan.md")).toMatchObject({ was: "One\n\nTwo\n" });
  write("brains/Garden/Plan.md", "One\n\nTwo\n\nThree\n");
  expect(await seen.look(home, "brains/Garden/Plan.md")).toMatchObject({
    was: "One\n\nTwo\n",
    text: "One\n\nTwo\n\nThree\n",
  });
  expect(await seen.look(home, "brains/Garden/Plan.md")).toMatchObject({
    was: "One\n\nTwo\n\nThree\n",
  });
  // MY.UX closed, a change, MY.UX started again: told all the same; and a note made meanwhile is new
  write("AGENTS.md", "# Our rules\n");
  write("brains/Garden/New.md", "New\n");
  const later = keep();
  await later.meet(home);
  expect((await later.look(home, "AGENTS.md")).was).toBe("# Rules\n");
  expect((await later.look(home, "brains/Garden/New.md")).was).toBeNull();
  expect((await later.look(home, "brains/Garden/New.md")).was).toBe("New\n");
  // nothing of it is in the home, and the copies are plain files in the same folders
  expect(readFileSync(path.join(kept(), "brains", "Garden", "New.md"), "utf8")).toBe("New\n");
  expect(readdirSync(home).sort()).toEqual(["AGENTS.md", "brains"]);
});

test("what the person saves, and what MY.UX writes itself, is no change from outside", async () => {
  const seen = keep();
  const written = keepWritten(path.join(root, "written.json"), seen);
  await seen.meet(home);
  const plan = "brains/Garden/Plan.md";
  const { version } = await readNote(home, plan);
  await written.save(home, plan, "Mine\n", version);
  expect((await seen.look(home, plan)).was).toBe("Mine\n");
  const now = await readNote(home, plan);
  await written.save(home, plan, "Mine\n\nA module's line\n", now.version, "a module added");
  expect((await seen.look(home, plan)).was).toBe("Mine\n\nA module's line\n");
  await written.save(home, "brains/Garden/Mine.md", "", null);
  expect((await seen.look(home, "brains/Garden/Mine.md")).was).toBe("");

  // a change from outside not looked at yet is not covered by what MY.UX writes after it
  write(plan, "Theirs\n");
  const theirs = await readNote(home, plan);
  await written.save(home, plan, "Theirs\n\nMended\n", theirs.version, "a link mended");
  expect((await seen.look(home, plan)).was).toBe("Mine\n\nA module's line\n");
});

test("moved in MY.UX the copy goes along; renamed elsewhere it is found again; in the bin it is gone", async () => {
  const seen = keep();
  await seen.meet(home);
  renameSync(at("brains", "Garden", "Beds"), at("brains", "Garden", "Plots"));
  await seen.moved(home, "brains/Garden/Beds", "brains/Garden/Plots");
  expect((await seen.look(home, "brains/Garden/Plots/South.md")).was).toBe("South\n");

  // an AI gave it another name, and a line more
  renameSync(at("brains", "Garden", "Plan.md"), at("brains", "Garden", "The plan.md"));
  write("brains/Garden/The plan.md", "One\n\nTwo\n\nThree\n");
  expect((await seen.look(home, "brains/Garden/The plan.md")).was).toBe("One\n\nTwo\n");
  expect(existsSync(path.join(kept(), "brains", "Garden", "Plan.md"))).toBe(false);
  // one that has nothing of a note that is gone is new
  rmSync(at("brains", "Garden", "The plan.md"));
  write("brains/Garden/Other.md", "Something else\n");
  expect((await seen.look(home, "brains/Garden/Other.md")).was).toBeNull();

  rmSync(at("brains", "Garden", "Plots"), { recursive: true });
  await seen.gone(home, "brains/Garden/Plots");
  expect(existsSync(path.join(kept(), "brains", "Garden", "Plots"))).toBe(false);
});

test("a copy long without its note goes at a start: a week after it was first found gone", async () => {
  const seen = keep();
  await seen.meet(home);
  const plan = path.join(kept(), "brains", "Garden", "Plan.md");
  // last looked at long ago, and renamed by an AI while MY.UX was closed: known again all the same
  const long = new Date(Date.now() - 30 * DAY);
  utimesSync(plan, long, long);
  renameSync(at("brains", "Garden", "Plan.md"), at("brains", "Garden", "The plan.md"));
  write("brains/Garden/The plan.md", "One\n\nTwo\n\nThree\n");
  const later = keep();
  await later.meet(home);
  expect((await later.look(home, "brains/Garden/The plan.md")).was).toBe("One\n\nTwo\n");

  // one that is gone for good stays a week, counted from the start that found it gone
  rmSync(at("brains", "Garden", "Beds"), { recursive: true });
  const south = path.join(kept(), "brains", "Garden", "Beds", "South.md");
  await keep().meet(home);
  expect(existsSync(south)).toBe(true);
  const met = path.join(kept(), "home.json");
  const { gone, ...rest } = JSON.parse(readFileSync(met, "utf8"));
  expect(Object.keys(gone)).toEqual(["brains/Garden/Beds/South.md"]);
  const since = (days: number) => ({ "brains/Garden/Beds/South.md": Date.now() - days * DAY });
  writeFileSync(met, JSON.stringify({ ...rest, gone: since(6) }));
  await keep().meet(home);
  expect(existsSync(south)).toBe(true);
  writeFileSync(met, JSON.stringify({ ...rest, gone: since(8) }));
  await keep().meet(home);
  expect(existsSync(south)).toBe(false);
});

test("a large home met for the first time: a note opened meanwhile does not wait for it", async () => {
  for (let i = 0; i < 1500; i++) write(`brains/Garden/Many/${i}.md`, `Note ${i}\n`);
  const seen = keep();
  let isMet = false;
  const meeting = seen.meet(home).then(() => {
    isMet = true;
  });
  expect((await seen.look(home, "brains/Garden/Plan.md")).was).toBe("One\n\nTwo\n");
  expect(isMet).toBe(false);
  await meeting;
  write("brains/Garden/Plan.md", "Theirs\n");
  expect((await seen.look(home, "brains/Garden/Plan.md")).was).toBe("One\n\nTwo\n");
  // so many files take a slow Windows longer than a test is given; how long is not what is asked here
}, 60_000);

test("a path outside the home is refused, and nothing of it is copied", async () => {
  const seen = keep();
  await seen.meet(home);
  writeFileSync(path.join(root, "secret.md"), "Not yours\n");
  await expect(seen.look(home, "../secret.md")).rejects.toThrow();
  await expect(seen.look(home, "brains/Garden/none.md")).rejects.toThrow();
  expect(existsSync(path.join(root, "last-seen", "secret.md"))).toBe(false);
});

test("how a note differs is told for a list, place by place, and nothing counts as seen by it", async () => {
  const seen = keep();
  write("brains/Garden/Plan.md", "Beans by the wall\nPeas behind them\nPotatoes\n");
  await seen.meet(home);
  const plan = "brains/Garden/Plan.md";
  const same = { path: plan, made: false, changed: [] };
  const lines = async (at: string) => {
    const [one] = await seen.differs(home, [at]);
    return [one?.made, ...toldLines(one?.changed ?? []).map((c) => `${c.kind} ${c.many}`)];
  };
  expect(await seen.differs(home, [plan])).toEqual([same]);
  write(plan, "Beans by the south wall\nPeas behind them\nLettuce\nWater\n\nOnions\n");
  const now = [false, "changed 1", "deleted 1", "added 3"];
  expect(await lines(plan)).toEqual(now);
  // asked again, it is the same; opened, it is seen
  expect(await lines(plan)).toEqual(now);
  expect((await seen.look(home, plan)).was).toContain("Potatoes");
  expect(await seen.differs(home, [plan])).toEqual([same]);

  // one never met is new; one renamed elsewhere is known by its lines, and its copy stays for the look
  write("brains/Garden/Doors.md", "All of them stick\n");
  expect(await lines("brains/Garden/Doors.md")).toEqual([true]);
  renameSync(at(plan), at("brains/Garden/The plan.md"));
  writeFileSync(
    at("brains/Garden/The plan.md"),
    `${readFileSync(at("brains/Garden/The plan.md"), "utf8")}Leeks\n`,
  );
  for (const _ of [1, 2])
    expect(await lines("brains/Garden/The plan.md")).toEqual([false, "added 1"]);
  expect((await seen.look(home, "brains/Garden/The plan.md")).was).toContain("Onions");
  // of several, one that is gone or lies outside is left out, and the others are told
  const asked = ["brains/Garden/Gone.md", "../out.md", "brains/Garden/Doors.md"];
  expect(await seen.differs(home, asked)).toEqual([
    { path: "brains/Garden/Doors.md", made: true, changed: [] },
  ]);
});

test("many new notes are held against a large brain in one look, each known again by its lines", async () => {
  for (let i = 0; i < 300; i++)
    write(`brains/Garden/Many/${i}.md`, `Note ${i}\nand its line ${i}\n`);
  const seen = keep();
  await seen.meet(home);
  const asked = Array.from({ length: 20 }, (_, i) => `brains/Garden/Many/new ${i}.md`);
  for (const [i, note] of asked.entries())
    renameSync(at("brains/Garden/Many", `${i}.md`), at(note));
  const told = await seen.differs(home, asked);
  expect(told.map((d) => d.made)).toEqual(asked.map(() => false));
}, 60_000);
