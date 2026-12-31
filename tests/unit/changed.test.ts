import { describe, expect, test } from "vitest";
import { firstInTurns, changedIn as inTurn, toldInLog } from "../../src/parts/logs/changed";
import { parseLog } from "../../src/parts/logs/read";
import { changedIn, likeness, tellChanges, toldLines } from "../../src/shared/changed";
import { typedIn, wroteIn } from "../../src/shared/written";
import { worked } from "./worked";

// What changed outside since a note was last seen: told apart, line by line, where it stands now;
// and in a log, told as a log is read.

const NOTE = `# The garden

The beds come first.

- Beans along the wall
- Tomatoes in the old bed
- Onions wherever there is room
- Potatoes behind the shed

The end.
`;
/** What is shown of the way from one text to another. */
const shown = (was: string, now: string) =>
  changedIn(now, wroteIn(null, was, now, "")?.places ?? []).map((c) => [
    c.kind,
    c.line,
    c.was,
    c.put,
  ]);

describe("a note changed outside", () => {
  test("lines beside each other are told apart: one in other words, one added, one deleted", () => {
    const now = NOTE.replace(
      "- Tomatoes in the old bed\n",
      "- Tomatoes in the new bed, a hand apart\n- Lettuce between the rows\n",
    ).replace("- Potatoes behind the shed\n", "");
    expect(shown(NOTE, now)).toEqual([
      ["changed", 6, ["- Tomatoes in the old bed"], ["- Tomatoes in the new bed, a hand apart"]],
      ["added", 7, [], ["- Lettuce between the rows"]],
      ["deleted", 8, ["- Potatoes behind the shed"], []],
    ]);
    expect(
      tellChanges(toldLines(changedIn(now, wroteIn(null, NOTE, now, "")?.places ?? []))),
    ).toEqual([
      { kind: "added", words: "1 line added" },
      { kind: "changed", words: "1 changed" },
      { kind: "deleted", words: "1 deleted" },
    ]);
  });

  test("a line in the place of one that says something else: one deleted, one added", () => {
    const now = NOTE.replace("- Potatoes behind the shed", "- Who looks after it in July");
    expect(shown(NOTE, now)).toEqual([
      ["deleted", 7, ["- Potatoes behind the shed"], []],
      ["added", 8, [], ["- Who looks after it in July"]],
    ]);
  });

  test("a paragraph written on is that paragraph, however much came to it", () => {
    const more = `The beds come first. ${"They are the warmest, and the wall keeps the frost away. ".repeat(4)}`;
    expect(shown(NOTE, NOTE.replace("The beds come first.", more))).toEqual([
      ["changed", 3, ["The beds come first."], [more]],
    ]);
    // a line of one word too, when the new one begins with it; else it is another line
    expect(shown("Water\n", "Water in the evening\n")).toEqual([
      ["changed", 1, ["Water"], ["Water in the evening"]],
    ]);
    expect(likeness("Water", "Never water at noon")).toBeLessThan(0.5);
    expect(likeness("One.", "Two.")).toBe(0);
  });

  test("at the very top, at the very end, and everything", () => {
    expect(shown("Gone.\n\nStays.\n", "Stays.\n")).toEqual([["deleted", 0, ["Gone."], []]]);
    expect(shown("Stays.\n\nGone.\n", "Stays.\n")).toEqual([["deleted", 1, ["Gone."], []]]);
    expect(shown("Was.\n", "")).toEqual([["deleted", 0, ["Was."], []]]);
    expect(shown("", "Is.\n")).toEqual([["added", 1, [], ["Is."]]]);
    // only the line ends, or empty lines: nothing to show
    expect(shown(NOTE, NOTE.replaceAll("\n", "\r\n"))).toEqual([]);
    expect(shown(NOTE, NOTE.replace("\n\n", "\n\n\n"))).toEqual([]);
  });

  test("the person's own typing is not marked, and what is marked goes along with it", () => {
    const now = NOTE.replace("The end.", "The end.\n\nBy another hand.");
    const marks = wroteIn(null, NOTE, now, "");
    const typed = now.replace("# The garden\n", "# The garden\n\nMine.\n");
    const after = marks && typedIn(marks, now, typed);
    expect(changedIn(typed, after?.places ?? [])).toEqual([
      { kind: "added", line: 14, was: [], put: ["By another hand."] },
    ]);
    // and another change from outside comes to it
    const again = typed.replace("- Beans along the wall\n", "");
    expect(
      changedIn(again, wroteIn(after, typed, again, "")?.places ?? []).map((c) => c.kind),
    ).toEqual(["deleted", "added"]);
  });

  test("a very long text is held against another in a moment", () => {
    const was = Array.from({ length: 400 }, (_, i) => `line ${i} says ${i * 7}`).join("\n");
    const now = Array.from({ length: 400 }, (_, i) => `row ${i} tells ${i * 3}`).join("\n");
    const took = worked();
    expect(shown(was, now).length).toBeGreaterThan(0);
    expect(took()).toBeLessThan(3000);
  });
});

describe("a log changed outside", () => {
  const log = (turns: [string, string][], title = "Beans") =>
    `---\nsession: G.N.3\ntitle: ${title}\n---\n\n${turns
      .map(([p, a], i) => {
        const n = i + 1;
        return `## Prompt ${n}:\n${p && `${p}\n`}\n### Answer ${n}:\n${a && `${a}\n`}`;
      })
      .join("\n")}`;
  const told = (was: string, now: string) =>
    toldInLog(now, changedIn(now, wroteIn(null, was, now, "")?.places ?? []));
  const was = log([
    ["Where?", "By the wall.\n\nIt is warm there."],
    ["And then?", ""],
    ["", ""],
  ]);

  test("an answer written is new, whole; one changed is changed; one taken out is deleted", () => {
    const now = log([
      ["Where?", "By the wall.\n\nIt is warm there."],
      ["And then?", "Water.\n\n- in the evening\n- never at noon"],
      ["", ""],
    ]);
    const [answer, ...more] = told(was, now);
    expect(more).toEqual([]);
    expect(answer).toMatchObject({ kind: "added", many: 1, of: ["answer", "answers"] });
    expect(now.split("\n")[(answer?.line ?? 0) - 1]).toBe(`### Answer ${2}:`);
    expect(tellChanges(told(was, now))).toEqual([{ kind: "added", words: "1 answer added" }]);

    const other = log([
      ["Where?", "By the south wall.\n\nIt is warm there."],
      ["And then?", ""],
      ["", ""],
    ]);
    expect(tellChanges(told(was, other))).toEqual([{ kind: "changed", words: "1 answer changed" }]);
    const gone = log([
      ["Where?", ""],
      ["And then?", ""],
      ["", ""],
    ]);
    expect(tellChanges(told(was, gone))).toEqual([{ kind: "deleted", words: "1 answer deleted" }]);
  });

  test("one written anew in other words is changed, though every line of it is new", () => {
    const other = log([
      ["Where?", "Under the old apple tree."],
      ["And then?", ""],
      ["", ""],
    ]);
    expect(tellChanges(told(was, other))).toEqual([{ kind: "changed", words: "1 answer changed" }]);
  });

  const empty = (from: number, to: number) => {
    const slots = Array.from({ length: to - from + 1 }, (_, i) => from + i);
    return slots.map((n) => `\n## Prompt ${n}:\n\n### Answer ${n}:\n`).join("");
  };

  test("empty slots, added or taken out, say nothing", () => {
    const longer = `${was}${empty(4, 13)}`;
    expect(told(was, longer)).toEqual([]);
    expect(told(longer, was)).toEqual([]);
  });

  test("a turn written where no slot stood yet: its prompt and its answer; taken out again, other lines", () => {
    const longer = `${was}\n## Prompt ${4}:\nAnd now?\n\n### Answer ${4}:\nRest.\n${empty(5, 14)}`;
    const both = told(was, longer);
    expect(tellChanges(both)).toEqual([
      { kind: "added", words: "1 prompt added" },
      { kind: "added", words: "1 answer added" },
    ]);
    const lines = longer.split("\n");
    expect(both.map((t) => lines[t.line - 1])).toEqual([`## Prompt ${4}:`, `### Answer ${4}:`]);
    const gone = told(longer, was);
    expect(tellChanges(gone)).toEqual([{ kind: "deleted", words: "2 other lines deleted" }]);
    // it stood under an empty slot, which is as it was
    for (const turn of parseLog(was).turns)
      expect(inTurn(turn, gone)).toEqual({ prompt: undefined, answer: undefined });
  });

  test("the log opens at the first change in a turn, not at one over them", () => {
    const now = log(
      [
        ["Where?", "By the wall.\n\nIt is warm there."],
        ["And then?", "Water."],
        ["", ""],
      ],
      "Beans and water",
    );
    const line = firstInTurns(parseLog(now).turns, told(was, now));
    expect(now.split("\n")[(line ?? 0) - 1]).toBe(`### Answer ${2}:`);
    const titled = was.replace("title: Beans", "title: Beans and water");
    expect(told(was, titled)).toHaveLength(1);
    expect(firstInTurns(parseLog(titled).turns, told(was, titled))).toBeNull();
    expect(firstInTurns([], [])).toBeNull();
  });

  test("a whole turn and a new title: a prompt, an answer, and another line", () => {
    const now = log(
      [
        ["Where?", "By the wall.\n\nIt is warm there."],
        ["And then?", "Water."],
        ["How much?", "A can."],
      ],
      "Beans and water",
    );
    expect(tellChanges(told(was, now)).map((t) => t.words)).toEqual([
      "2 answers added",
      "1 prompt added",
      "1 other line changed",
    ]);
  });
});
