import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { readNote } from "../../src/main/notes/notes";
import { keepWritten } from "../../src/main/notes/written";
import { withLine, withoutImport } from "../../src/shared/lines";
import {
  linesOf,
  type Marks,
  placeOf,
  stepsBetween,
  tallyOf,
  typedIn,
  wroteIn,
} from "../../src/shared/written";

const TEXT = "# Rules\n\nFirst words.\n\n## This folder\n\nA home.\n\n## Notes\n\n- one\n- two\n";
const LINE = "Every session: @brains/Sessions/rules.md";
const WITH = withLine(TEXT, LINE);

/** The marks after MY.UX wrote; there must be some. */
function wrote(marks: Marks | null, before: string | null, after: string, why = "why"): Marks {
  const now = wroteIn(marks, before, after, why);
  if (!now) throw new Error("nothing is marked");
  return now;
}
/** Each place as it stands in a text: its line, what was there, what is. */
const shown = (marks: Marks | null, text: string) =>
  marks?.places.map((p) => [placeOf(linesOf(text), p), p.was, p.put]);

describe("what differs between two texts", () => {
  test("only what changed, in order", () => {
    expect(stepsBetween(["a", "b", "c"], ["a", "b", "c"])).toEqual([]);
    expect(stepsBetween(["a", "b", "c", "d"], ["a", "x", "c", "d", "e"])).toEqual([
      { from: 1, to: 2, at: 1, end: 2 },
      { from: 4, to: 4, at: 4, end: 5 },
    ]);
    expect(stepsBetween([], ["a"])).toEqual([{ from: 0, to: 0, at: 0, end: 1 }]);
  });

  test("a very long text is compared line against line", () => {
    const long = Array.from({ length: 1500 }, (_, i) => `line ${i}`);
    const now = long.with(0, "first").with(700, "middle").with(1499, "last");
    expect(stepsBetween(long, now).map((s) => s.from)).toEqual([0, 700, 1499]);
  });

  test("in a very long text, what came to it far apart is that alone", () => {
    // every other line empty, and one that stands in it again and again
    const long = Array.from({ length: 4000 }, (_, i) =>
      i % 2 ? "" : i % 10 ? `Paragraph ${i}.` : "## The same heading",
    );
    const now = [...long];
    now.splice(3500, 2);
    now.splice(2000, 1, "Written anew.");
    now.splice(40, 0, "New.", "");
    const steps = stepsBetween(long, now);
    expect(steps.reduce((n, s) => n + s.to - s.from, 0)).toBe(3);
    expect(steps.reduce((n, s) => n + s.end - s.at, 0)).toBe(3);
    // and laid upon the first, the steps make the second
    const made: string[] = [];
    let done = 0;
    for (const s of steps) {
      made.push(...long.slice(done, s.from), ...now.slice(s.at, s.end));
      done = s.to;
    }
    expect([...made, ...long.slice(done)]).toEqual(now);
  });
});

describe("what MY.UX wrote", () => {
  test("a line added: that line, and no blank one", () => {
    const marks = wrote(null, TEXT, WITH, "Session logs added");
    expect(marks.places).toEqual([
      { line: 4, was: [], put: [LINE], above: "First words.", why: "Session logs added" },
    ]);
    expect(tallyOf(marks)).toEqual({ added: 1, out: 0, changed: 0 });
  });

  test("a line taken out is found where it stood", () => {
    const marks = wrote(null, WITH, withoutImport(WITH, "AGENTS.md", "brains/Sessions/rules.md"));
    expect(shown(marks, TEXT)).toEqual([[4, [LINE], []]]);
    expect(linesOf(TEXT)[4]).toBe("## This folder");
    expect(tallyOf(marks)).toEqual({ added: 0, out: 1, changed: 0 });
  });

  test("lines changed, each with what stood there", () => {
    const now = TEXT.replace("- one", "- uno").replace("First words", "Last words");
    const marks = wrote(null, TEXT, now);
    expect(shown(marks, now)).toEqual([
      [2, ["First words."], ["Last words."]],
      [10, ["- one"], ["- uno"]],
    ]);
    expect(tallyOf(marks)).toEqual({ added: 0, out: 0, changed: 2 });
  });

  test("a file made is one mark, whatever is written into it after", () => {
    const made = wrote(null, null, TEXT, "Session logs added");
    expect(made).toEqual({ made: "Session logs added", places: [] });
    expect(wroteIn(made, TEXT, WITH, "more")).toEqual(made);
    expect(typedIn(made, TEXT, "mine")).toEqual(made);
  });

  test("put there and taken out again, never accepted: no mark is left", () => {
    expect(wroteIn(wrote(null, TEXT, WITH), WITH, TEXT, "out")).toBeNull();
  });

  test("taken out, and put back where it stood: no mark is left; elsewhere, it is marked", () => {
    const out = wrote(null, WITH, TEXT, "out");
    expect(wroteIn(out, TEXT, WITH, "in")).toBeNull();
    const lower = TEXT.replace("## Notes", `${LINE}\n\n## Notes`);
    expect(shown(wrote(out, TEXT, lower, "in"), lower)).toEqual([[8, [], [LINE]]]);
  });

  test("changed twice: one change, from what stood there first", () => {
    const once = TEXT.replace("- one", "- uno");
    const twice = TEXT.replace("- one", "- eins");
    const marks = wrote(wrote(null, TEXT, once), once, twice, "again");
    expect(shown(marks, twice)).toEqual([[10, ["- one"], ["- eins"]]]);
    expect(wroteIn(marks, twice, TEXT, "back")).toBeNull();
  });
});

describe("the person's own typing", () => {
  const marks = wrote(null, TEXT, WITH);
  const typed = (after: string) => shown(typedIn(marks, WITH, after), after);

  test("elsewhere: the mark moves along, and what was typed is not marked", () => {
    expect(typed(WITH.replace("# Rules\n", "# Rules\n\nMine.\n"))).toEqual([[6, [], [LINE]]]);
    expect(typed(`${WITH}\nMine.\n`)).toEqual([[4, [], [LINE]]]);
  });

  test("in the marked line: the mark stays on it", () => {
    const mine = `${LINE} — ours`;
    expect(typed(WITH.replace(LINE, mine))).toEqual([[4, [], [mine]]]);
    expect(typed(WITH.replace(LINE, `${mine}\nand one more`))).toEqual([[4, [], [mine]]]);
  });

  test("the marked line cut out and put elsewhere: the mark goes with it", () => {
    expect(typed(`${TEXT}\n${LINE}\n`)).toEqual([[13, [], [LINE]]]);
  });

  test("the marked line deleted: nothing is left to accept", () => {
    expect(typedIn(marks, WITH, TEXT)).toBeNull();
  });

  test("what was taken out, written back by hand: nothing is changed any more", () => {
    const out = wrote(null, WITH, TEXT);
    expect(typedIn(out, TEXT, WITH)).toBeNull();
    expect(shown(typedIn(out, TEXT, `${TEXT}\nMine.\n`), `${TEXT}\nMine.\n`)).toEqual([
      [4, [LINE], []],
    ]);
  });

  test("changed from outside, a line is found by its words, or not at all", () => {
    const place = marks.places[0];
    if (!place) throw new Error("no place");
    expect(placeOf(linesOf(`Top.\n\n${WITH}`), place)).toBe(6);
    expect(placeOf(linesOf(TEXT), place)).toBeNull();
  });
});

describe("the marks, kept on this computer", () => {
  let root: string;
  let home: string;
  const store = () => path.join(root, "user", "written.json");
  const at = (relative: string) => path.join(home, ...relative.split("/"));

  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), "my-ux-written-"));
    home = path.join(root, "home");
    mkdirSync(at("brains/Work/Ideas"), { recursive: true });
    writeFileSync(at("AGENTS.md"), TEXT);
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  test("written, read by another start, accepted — and nothing of it in the home", async () => {
    const keeper = keepWritten(store());
    expect(await keeper.all(home)).toEqual([]);
    const { version } = await readNote(home, "AGENTS.md");
    await keeper.save(home, "AGENTS.md", WITH, version, "Session logs added");
    await keeper.save(home, "brains/Work/rules.md", "# R\n", null, "Session logs added");
    const again = await keepWritten(store()).all(home);
    expect(again.map((w) => [w.path, w.made, w.places.length])).toEqual([
      ["AGENTS.md", null, 1],
      ["brains/Work/rules.md", "Session logs added", 0],
    ]);
    expect(await keeper.all(path.join(root, "other"))).toEqual([]);
    await keeper.accept(home, ["AGENTS.md"]);
    expect((await keeper.all(home)).map((w) => w.path)).toEqual(["brains/Work/rules.md"]);
    expect(readFileSync(at("AGENTS.md"), "utf8")).toBe(WITH);
    await keeper.accept(home, ["brains/Work/rules.md"]);
    expect(JSON.parse(readFileSync(store(), "utf8"))).toEqual({});
  });

  test("a save of the person marks nothing, and the marks there are follow it", async () => {
    const keeper = keepWritten(store());
    let { version } = await readNote(home, "AGENTS.md");
    ({ version } = await keeper.save(home, "AGENTS.md", `Mine.\n${TEXT}`, version));
    expect(existsSync(store())).toBe(false);
    ({ version } = await keeper.save(home, "AGENTS.md", withLine(TEXT, LINE), version, "why"));
    await keeper.save(home, "AGENTS.md", withLine(TEXT, LINE).replace(LINE, "ours"), version);
    const [kept] = await keeper.all(home);
    expect(kept?.places.flatMap((p) => p.put)).toContain("ours");
  });

  test("MY.UX closed right after a save waits for the note and its marks; else for nothing", async () => {
    const keeper = keepWritten(store());
    expect(keeper.finished()).toBeNull();
    let { version } = await readNote(home, "AGENTS.md");
    ({ version } = await keeper.save(home, "AGENTS.md", WITH, version, "why"));
    expect(keeper.finished()).toBeNull();
    // asked for, and not waited for: the person has pressed Save, and closes
    const typed = WITH.replace(LINE, `Mine. ${LINE}`);
    void keeper.save(home, "AGENTS.md", typed, version);
    await keeper.finished();
    expect(readFileSync(at("AGENTS.md"), "utf8")).toBe(typed);
    const [kept] = await keepWritten(store()).all(home);
    expect(shown(kept ?? null, typed)?.[0]?.[2]).toContain(`Mine. ${LINE}`);
    // one refused is over too, and holds nothing up
    const refused = keeper.save(home, "AGENTS.md", TEXT, "old").catch(() => "refused");
    await keeper.finished();
    expect(await refused).toBe("refused");
    expect(keeper.finished()).toBeNull();
  });

  test("a refused save marks nothing", async () => {
    const keeper = keepWritten(store());
    await expect(keeper.save(home, "AGENTS.md", WITH, "old", "why")).rejects.toThrow();
    await expect(keeper.save(home, "AGENTS.md", WITH, null, "why")).rejects.toThrow();
    expect(await keeper.all(home)).toEqual([]);
  });

  test("moved, its marks go with it; in the bin, or gone from disk, none is shown", async () => {
    const keeper = keepWritten(store());
    for (const note of ["brains/Work/Ideas/a.md", "brains/Work/b.md"])
      await keeper.save(home, note, "x\n", null, "why");
    mkdirSync(at("brains/Work/Plans"));
    writeFileSync(at("brains/Work/Plans/a.md"), "x\n");
    await keeper.moved(home, "brains/Work/Ideas", "brains/Work/Plans");
    expect((await keeper.all(home)).map((w) => w.path).sort()).toEqual([
      "brains/Work/Plans/a.md",
      "brains/Work/b.md",
    ]);
    rmSync(at("brains/Work/b.md"));
    expect((await keeper.all(home)).map((w) => w.path)).toEqual(["brains/Work/Plans/a.md"]);
    await keeper.gone(home, "brains/Work");
    expect(JSON.parse(readFileSync(store(), "utf8"))).toEqual({});
  });

  test("a folder renamed: each note its links are mended in is marked; closed meanwhile, MY.UX waits for all of it", async () => {
    const keeper = keepWritten(store());
    writeFileSync(at("brains/Work/Ideas/a.md"), "x\n");
    const many = Array.from({ length: 12 }, (_, i) => `brains/Work/${i}.md`);
    for (const note of many) writeFileSync(at(note), "[a](Ideas/a.md)\n");
    let along = "";
    // asked for, and not waited for: the person has named it anew, and closes
    void keeper.move(home, "brains/Work/Ideas", "brains/Work/Plans", async (now) => {
      along = now;
    });
    expect(keeper.finished()).not.toBeNull();
    await keeper.finished();
    expect(along).toBe("brains/Work/Plans");
    for (const note of many) expect(readFileSync(at(note), "utf8")).toBe("[a](Plans/a.md)\n");
    const marked = await keepWritten(store()).all(home);
    expect(marked.map((w) => w.path).sort()).toEqual([...many].sort());
    expect(marked[0]?.places[0]).toMatchObject({
      was: ["[a](Ideas/a.md)"],
      put: ["[a](Plans/a.md)"],
      why: "Ideas is now Plans",
    });
    expect(keeper.finished()).toBeNull();
  });

  test("a note deleted and made anew by the person: only what MY.UX wrote and still stands is marked", async () => {
    const keeper = keepWritten(store());
    const note = "brains/Work/d.md";
    const { version } = await keeper.save(home, note, "x\n", null);
    await keeper.save(home, note, `x\n\n${LINE}\n`, version, "why");
    rmSync(at(note));
    await keeper.save(home, note, "All mine.\n", null);
    expect(await keeper.all(home)).toEqual([]);
  });

  test("a record that cannot be read is never written over, and the person's save goes on", async () => {
    mkdirSync(store(), { recursive: true }); // a folder in its place: there, and not to be read
    const keeper = keepWritten(store());
    await expect(keeper.save(home, "brains/Work/e.md", "x\n", null, "why")).rejects.toThrow();
    expect(existsSync(at("brains/Work/e.md"))).toBe(false);
    await keeper.save(home, "brains/Work/e.md", "mine\n", null);
    expect(readFileSync(at("brains/Work/e.md"), "utf8")).toBe("mine\n");
  });

  test("a broken record marks nothing and is written anew", async () => {
    mkdirSync(path.dirname(store()));
    writeFileSync(store(), `{"${home.replaceAll("\\", "\\\\")}": {"AGENTS.md": {"made": 3}}}`);
    const keeper = keepWritten(store());
    expect(await keeper.all(home)).toEqual([]);
    writeFileSync(store(), "{");
    await keeper.save(home, "brains/Work/c.md", "x\n", null, "why");
    expect((await keeper.all(home)).map((w) => w.path)).toEqual(["brains/Work/c.md"]);
  });
});
