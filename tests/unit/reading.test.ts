import type { PartNotes } from "@myux/kit";
import { describe, expect, test } from "vitest";
import type { Library } from "../../src/parts/logs/library";
import { openingLine, planLog } from "../../src/parts/logs/newlog";
import { parseLog } from "../../src/parts/logs/read";
import {
  changed,
  fileAt,
  newestSummary,
  notesNamed,
  READ_FIRST,
  readFirstOf,
  rewritten,
  summaryName,
  withNote,
  withoutNote,
  wordsTogether,
} from "../../src/parts/logs/reading";
import { RULES_TEXT } from "../../src/parts/logs/rules";
import { gather } from "../../src/parts/logs/useReading";

// WHAT A SESSION READS FIRST: a series' list — made, added to, a note taken out of it, the rest
// as the person wrote it — and a log's own line, both read back as what they name; and the AI
// told of them, by the rules and by the opening line.

const SERIES = "brains/Sessions/Book";
const LIST = readFirstOf(SERIES);
const STYLE = "brains/Novel/How I write.md";
const PEOPLE = "brains/Novel/The characters.md";
const HARBOUR = "brains/Novel/Places/The harbour.md";
const NOTES = [STYLE, PEOPLE, HARBOUR, LIST];
const named = (text: string) => notesNamed(text, LIST, NOTES).map((n) => n.path ?? n.key);

describe("a series' list", () => {
  test("made with its first note, in the person's voice, and added to in order", () => {
    const one = withNote(null, SERIES, STYLE);
    expect(one).toBe(
      "# Book: read first\n\nBefore you answer my first prompt in a session of this series, read these notes, in this order:\n\n1. [How I write](../../Novel/How%20I%20write.md)\n",
    );
    const two = withNote(one, SERIES, PEOPLE);
    expect(two).toBe(`${one}2. [The characters](../../Novel/The%20characters.md)\n`);
    expect(named(two)).toEqual([STYLE, PEOPLE]);
  });

  test("a note taken out: its line goes, the numbers move up, the rest stands", () => {
    const three = [STYLE, PEOPLE, HARBOUR].reduce<string | null>(
      (text, note) => withNote(text, SERIES, note),
      null,
    ) as string;
    const left = withoutNote(three, SERIES, PEOPLE, NOTES);
    expect(named(left)).toEqual([STYLE, HARBOUR]);
    expect(left).toContain("\n2. [The harbour](");
    expect(left).not.toContain("3.");
    const last = withoutNote(three, SERIES, STYLE, NOTES);
    expect(last).toContain("\n1. [The characters](");
    expect(last).toContain("\n2. [The harbour](");
    expect(withoutNote(three, SERIES, "brains/Novel/Else.md", NOTES)).toBe(three);
  });

  test("a list the person wrote keeps its shape: dashes, words beside a note, lines between", () => {
    const own = [
      "My book.",
      "",
      "- [How I write](../../Novel/How%20I%20write.md), above all",
      "  the part on dialogue",
      "",
      "- [[The characters]]",
      "",
      "And ask me when a name is missing.",
      "",
    ].join("\r\n");
    expect(named(own)).toEqual([STYLE, PEOPLE]);
    const more = withNote(own, SERIES, HARBOUR);
    expect(more).toBe(
      own.replace(
        "- [[The characters]]\r\n",
        "- [[The characters]]\r\n- [The harbour](../../Novel/Places/The%20harbour.md)\r\n",
      ),
    );
    expect(withoutNote(own, SERIES, STYLE, NOTES)).toBe(
      "My book.\r\n\r\n- [[The characters]]\r\n\r\nAnd ask me when a name is missing.\r\n",
    );
  });

  test("put in before an item that names no note, the numbers after it move on", () => {
    const own = "1. [[The characters]]\n2. And my notes in the margin.\n";
    expect(withNote(own, SERIES, HARBOUR)).toBe(
      "1. [[The characters]]\n2. [The harbour](../../Novel/Places/The%20harbour.md)\n3. And my notes in the margin.\n",
    );
  });

  test("what is set in under a note goes with it, and never to the note above", () => {
    const own = [
      "1. [[The harbour]]",
      "2. [[How I write]]",
      "   - only the part on dialogue",
      "",
      "   and slowly",
      "3. [[The characters]]",
      "",
    ].join("\n");
    expect(withoutNote(own, SERIES, STYLE, NOTES)).toBe(
      "1. [[The harbour]]\n2. [[The characters]]\n",
    );
    // it names another note: that one stays, where it stands
    const within = "1. [[How I write]]\n   - with [[The harbour]]\n2. [[The characters]]\n";
    const left = withoutNote(within, SERIES, STYLE, NOTES);
    expect(left).toBe("1. How I write\n   - with [[The harbour]]\n2. [[The characters]]\n");
    expect(named(left)).toEqual([HARBOUR, PEOPLE]);
  });

  test("the last note named in a list within the list: the new one stands at the end of the outer", () => {
    const own = "1. [[How I write]]\n   - with [[The harbour]]\n   - and care\n\nThank you.\n";
    expect(withNote(own, SERIES, PEOPLE)).toBe(
      "1. [[How I write]]\n   - with [[The harbour]]\n   - and care\n2. [The characters](../../Novel/The%20characters.md)\n\nThank you.\n",
    );
  });

  test("a note with brackets in its name is found again", () => {
    const odd = "brains/Novel/Notes (old) [1].md";
    const text = withNote(null, SERIES, odd);
    expect(notesNamed(text, LIST, [odd]).map((n) => n.path)).toEqual([odd]);
  });

  test("named in a sentence, a note taken out keeps its name and leads nowhere", () => {
    const text =
      "Begin with [How I write](../../Novel/How%20I%20write.md) and [[The characters]].\n";
    const left = withoutNote(text, SERIES, STYLE, NOTES);
    expect(left).toBe("Begin with How I write and [[The characters]].\n");
    expect(named(left)).toEqual([PEOPLE]);
  });

  test("a note that is gone is still listed, and can be taken out", () => {
    const text = "1. [Lost](../../Novel/Lost.md)\n2. [[The characters]]\n";
    const list = notesNamed(text, LIST, NOTES);
    expect(list[0]).toEqual({ key: "../../Novel/Lost.md", path: null, name: "Lost" });
    expect(withoutNote(text, SERIES, "../../Novel/Lost.md", NOTES)).toBe("1. [[The characters]]\n");
  });

  test("a file of the home that is no note of a brain is found by its path", () => {
    const text = "1. [How it is built](../../../github/beans/docs/how%20it%20is.md#start)\n";
    const [it] = notesNamed(text, LIST, NOTES);
    expect(it?.path).toBeNull();
    expect(fileAt(LIST, it?.key ?? "")).toBe("github/beans/docs/how it is.md");
    expect(fileAt(LIST, "../../../../elsewhere.md")).toBeNull();
    for (const no of ["The characters", "../map.png"]) expect(fileAt(LIST, no)).toBeNull();
  });

  test("the words together: a file named twice counts once, one that is missing not at all", () => {
    const read = (path: string | null, words: number | null) => ({ key: path ?? "x", path, words });
    expect(wordsTogether([read(STYLE, 5), read(PEOPLE, 7), read(STYLE, 5), read(null, null)])).toBe(
      12,
    );
  });

  test("changed beside a new log: shown at once, written once, never twice", () => {
    const text = withNote(null, SERIES, STYLE);
    const change = { add: [PEOPLE], out: [STYLE] };
    expect(changed(notesNamed(text, LIST, NOTES), change).map((n) => n.path)).toEqual([PEOPLE]);
    const now = rewritten(text, SERIES, change, NOTES) as string;
    expect(named(now)).toEqual([PEOPLE]);
    // the same once more — the log itself was refused — changes nothing
    expect(rewritten(now, SERIES, change, NOTES)).toBeNull();
    expect(rewritten(null, SERIES, { add: [], out: [] }, NOTES)).toBeNull();
  });
});

describe("a session's own notes, and its last summary", () => {
  test("named in the log's front matter, and read back", () => {
    const plan = planLog({
      series: SERIES,
      logs: [],
      prompt: "Go on.",
      model: "An AI",
      day: new Date(2027, 0, 3),
      reads: [HARBOUR, STYLE],
    });
    const { front, turns } = parseLog(plan.text);
    expect(front.model).toBe("An AI");
    expect(notesNamed(front.read ?? "", plan.path, NOTES).map((n) => n.path)).toEqual([
      HARBOUR,
      STYLE,
    ]);
    expect(turns).toHaveLength(40);
  });

  test("the newest summary is the one with the highest number", () => {
    const names = [
      "B.9 - Summary - 01.02.2027 -- Nine.md",
      "B.10 - Summary - 01.01.2027 -- Ten.md",
      "Notes.md",
    ];
    expect(newestSummary(SERIES, names)).toBe(`${SERIES}/Summaries/${names[1]}`);
    expect(newestSummary(SERIES, ["Notes.md"])).toBeNull();
    expect(summaryName(`${SERIES}/Summaries/${names[1]}`)).toBe("B.10 · Ten");
    expect(summaryName(`${SERIES}/Summaries/Notes.md`)).toBe("Notes");
  });
});

describe("all of it, gathered", () => {
  const RULES = "brains/Sessions/PROMPT LOGS.md";
  const BUILT = "github/beans/docs/built.md";
  const files: Record<string, string> = {
    "AGENTS.md": "My rules.",
    [RULES]: "# Our own rules",
    [STYLE]: "Short sentences.",
    [PEOPLE]: "Ada and Finn.",
    [BUILT]: "Of wood and glue.",
    [LIST]: `1. [[How I write]]\n2. [Built](../../../${BUILT})\n3. [[PROMPT LOGS]]\n4. [Lost](Lost.md)\n`,
  };
  const home = (there: Record<string, string>) =>
    ({
      all: async () => ({ ok: true, value: Object.keys(there).filter((p) => p !== BUILT) }),
      foundation: async () => ({
        ok: true,
        value: ["AGENTS.md", RULES].map((path) => ({ path, inside: true, there: true, words: 3 })),
      }),
      read: async (path: string) =>
        path in there
          ? { ok: true, value: { path, text: there[path], version: "" } }
          : { ok: false, reason: "missing" },
    }) as unknown as PartNotes;
  const library = { summaries: new Map() } as unknown as Library;
  const rows = (reads: { name: string; words: number | null }[]) =>
    reads.map((r) => [r.name, r.words]);

  test("the list itself first; a repository's file read, one that is gone missing; each file once in the sum", async () => {
    const all = await gather(home(files), library, SERIES, { add: [], out: [] }, []);
    expect(all && rows(all.list ? [all.list] : [])).toEqual([["READ FIRST", 11]]);
    expect(all && rows(all.series)).toEqual([
      ["How I write", 2],
      ["Built", 4],
      ["PROMPT LOGS", 3],
      ["Lost", null],
    ]);
    expect(all?.words).toBe(3 + 3 + 11 + 2 + 4);
  });

  test("no list yet: none, until a note is put into it", async () => {
    const { [LIST]: _, ...rest } = files;
    const none = await gather(home(rest), library, SERIES, { add: [], out: [] }, [PEOPLE]);
    expect(none?.list).toBeNull();
    expect(none?.words).toBe(3 + 3 + 3);
    const one = await gather(home(rest), library, SERIES, { add: [STYLE], out: [] }, []);
    expect(one?.list).toMatchObject({ path: null, name: "READ FIRST" });
    expect(one?.list?.words).toBeGreaterThan(10);
    expect(one && rows(one.series)).toEqual([["How I write", 2]]);
  });
});

describe("the AI is told", () => {
  const log = `${SERIES}/Prompt Logs/B.1 - Prompt Log - 03.01.2027 -- Go on.md`;

  test("by the rules, in the order the list shows", () => {
    const at = (words: string) => RULES_TEXT.indexOf(words);
    const steps = [
      "1. Read `AGENTS.md`",
      `2. Read \`${READ_FIRST}\` in the folder of the series`,
      "3. Read the newest summary",
      "4. Read the notes the log names at `read:`",
      "5. **If the log has no answer yet",
    ].map(at);
    expect(steps.every((i) => i > 0)).toBe(true);
    expect(steps).toEqual([...steps].sort((a, b) => a - b));
  });

  test("by the opening line, whatever the home's own rules say", () => {
    expect(openingLine(log, { first: LIST })).toBe(
      `Read AGENTS.md and what it brings in, then "${LIST}" and the notes it names, then take up the log at "${log}" and answer its first prompt.`,
    );
    expect(openingLine(log, { own: true })).toBe(
      `Read AGENTS.md and what it brings in, then take up the log at "${log}", read the notes it names at \`read:\`, and answer its first prompt.`,
    );
  });
});
