import { describe, expect, test } from "vitest";
import {
  freeLetters,
  holdsPrompt,
  initials,
  lettersOf,
  lettersRefused,
  nextNumber,
  openingLine,
  planLog,
  provisional,
  takenBy,
  tidied,
} from "../../src/parts/logs/newlog";
import { dotted, type LogInfo, parseLog } from "../../src/parts/logs/read";

// A NEW LOG, BY A HOME'S RULES: the series from its folder, the number one past the highest, the
// name from the prompt's first words, forty slots with the prompt in the first — and the file
// read back as the log it is meant to be.

/** A log of the list, as the reader gives it: only what the plan looks at. */
const log = (session: string | null, number: number | null, changed = 0): LogInfo => ({
  path: `brains/Sessions/Book/Prompt Logs/${session ?? "x"}.md`,
  brain: "Sessions",
  series: "brains/Sessions/Book",
  seriesName: "Book",
  archived: false,
  session,
  number,
  date: null,
  title: "",
  model: null,
  finished: false,
  stated: false,
  words: [],
  said: [],
  filled: 0,
  changed,
});

describe("a series' letters and its next number", () => {
  test("the initials of a folder's name, by the rules", () => {
    expect(initials("Spring Sowing")).toBe("S.S");
    expect(initials("Book")).toBe("B");
    expect(initials("LAB")).toBe("LAB");
    expect(initials("LAB Log")).toBe("LAB");
    expect(initials("ÄÖ2")).toBe("ÄÖ2");
    expect(initials("Seeds and Tools")).toBe("S.A.T");
    // "Log" alone is not counted, as the rules say
    expect(initials("Garden Logs")).toBe("G.L");
    // a letter and its sign written apart are one letter
    expect(initials("U\u0308ber Nacht")).toBe("\u00dc.N");
    // letters and figures only: a sign before a word is none of its letters
    expect(initials("\u{1F331} Garden (new)")).toBe("G.N");
    expect(initials("")).toBe("");
  });

  test("a series that has logs keeps their letters; one without has none yet", () => {
    expect(lettersOf([log("Book.1", 1), log("Book.2", 2)])).toBe("Book");
    expect(lettersOf([log("T.3", 3)])).toBe("T");
    expect(lettersOf([log(null, null)])).toBeNull();
    expect(lettersOf([])).toBeNull();
  });

  const taken = takenBy([
    { ...log("B.4", 4), seriesName: "Book" },
    { ...log("G.N.1", 1), seriesName: "Garden Notes", archived: true },
    { ...log("LAB.2", 2), seriesName: "LAB" },
    log(null, null),
  ]);

  test("a new series' letters, by themselves never another's: the first word longer while they are taken", () => {
    expect(freeLetters("Trading", taken)).toBe("T");
    expect(freeLetters("Bikes", taken)).toBe("BI");
    expect(freeLetters("Green Notes", taken)).toBe("GR.N");
    expect(freeLetters("Bikes", new Map([...taken, ["bi", "Birds"]]))).toBe("BIK");
    // nothing longer is left: the person chooses
    expect(freeLetters("LAB", taken)).toBe("LAB");
    expect(lettersRefused(freeLetters("LAB", taken), taken)).toContain("the series LAB");
  });

  test("letters given by hand: any that no other series has, large or small, archived or not", () => {
    expect(lettersRefused("BOOKS", taken)).toBeNull();
    expect(lettersRefused("My-Book.2", taken)).toBeNull();
    expect(lettersRefused("Ä", taken)).toBeNull();
    expect(lettersRefused("\u092e\u0947", taken)).toBeNull();
    expect(lettersRefused("B", taken)).toBe(
      "B is already taken by the series Book. Choose other letters.",
    );
    expect(lettersRefused("b", taken)).toContain("the series Book");
    expect(lettersRefused("g.n", taken)).toContain("the series Garden Notes");
    for (const no of ["", "A/B", "A B", "A..B", "A:B", "?"])
      expect(lettersRefused(no, taken)).not.toBeNull();
    expect(tidied(" .GN. ")).toBe("GN");
  });

  test("the plan takes the letters given, and a series with logs keeps its own", () => {
    const ask = {
      series: "brains/Sessions/Book",
      letters: "NOVEL",
      prompt: "Go.",
      model: "An AI",
      day: new Date(2027, 0, 3),
    };
    const first = planLog({ ...ask, logs: [] });
    expect(first.path).toContain("/NOVEL.1 - Prompt Log - 03.01.2027 -- Go.md");
    expect(first.text).toContain("tags: [log, novel]\nsession: NOVEL.1\n");
    expect(planLog({ ...ask, logs: [log("B.4", 4)] }).session).toBe("B.5");
  });

  test("one past the highest; never restarting; one past how many when none says", () => {
    expect(nextNumber("Book", [log("Book.1", 1), log("Book.7", 7)])).toBe(8);
    expect(nextNumber("Book", [log("Book", null), log("Book", null)])).toBe(3);
    expect(nextNumber("Book", [])).toBe(1);
  });

  test("a number whose log is gone and whose summary is there is not given again", () => {
    const summaries = [
      "Book.8 - Summary - 03.01.2027 -- The end.md",
      "B.40 - Summary - 03.01.2027 -- Of other letters.md",
      "Notes.md",
    ];
    expect(nextNumber("Book", [log("Book.7", 7)], summaries)).toBe(9);
    expect(nextNumber("Book", [log("Book.12", 12)], summaries)).toBe(13);
    const plan = planLog({
      series: "brains/Sessions/Book",
      logs: [log("Book.7", 7)],
      summaries,
      prompt: "Go on.",
      model: "An AI",
      day: new Date(2027, 0, 4),
    });
    expect(plan.session).toBe("Book.9");
  });
});

describe("its name and its day", () => {
  test("the prompt's first six words, every mark taken out", () => {
    expect(provisional("We start the Book.5 session.")).toBe("We start the Book 5 session");
    expect(provisional("One: two? three* four / five | six seven")).toBe(
      "One two three four five six",
    );
    expect(provisional("  ")).toBe("Untitled");
  });

  test("a word keeps the signs that belong to its letters", () => {
    const hindi = "\u092e\u0947\u0930\u0940 \u0915\u093f\u0924\u093e\u092c";
    expect(provisional(`${hindi}!`)).toBe(hindi);
    // written apart, as names copied from a Mac are
    expect(provisional("fu\u0308r u\u0308ber O\u0308l")).toBe("f\u00fcr \u00fcber \u00d6l");
  });

  test("never longer than a file's name can hold", () => {
    expect(provisional("w".repeat(400))).toBe("w".repeat(60));
  });

  test("a day as the logs write it", () => {
    expect(dotted(new Date(2027, 0, 3))).toBe("03.01.2027");
  });
});

describe("the log, planned whole", () => {
  const plan = planLog({
    series: "brains/Sessions/Book",
    logs: [log("Book.4", 4)],
    prompt: "We start the fifth.\n\n- with a list",
    model: "An AI",
    day: new Date(2027, 0, 3),
  });

  test("its session, its name and where it goes", () => {
    expect(plan).toMatchObject({ code: "Book", session: "Book.5", date: "03.01.2027" });
    expect(plan.path).toBe(
      "brains/Sessions/Book/Prompt Logs/Book.5 - Prompt Log - 03.01.2027 -- We start the fifth with a.md",
    );
  });

  test("read back, it is the log it is meant to be: forty slots, the prompt in the first", () => {
    const { front, turns } = parseLog(plan.text);
    expect(front).toEqual({
      tags: "[log, book]",
      session: "Book.5",
      date: "03.01.2027",
      title: "We start the fifth with a",
      model: "An AI",
    });
    expect(turns).toHaveLength(40);
    expect(turns[0]).toMatchObject({ prompt: "We start the fifth.\n\n- with a list", answer: "" });
    expect(turns.slice(1).every((t) => t.prompt === "" && t.answer === "")).toBe(true);
  });

  test("a first prompt that would break the log is seen before it is made", () => {
    const plan = (prompt: string) =>
      planLog({
        series: "brains/Sessions/Garden Notes",
        logs: [],
        prompt,
        model: "",
        day: new Date(2027, 0, 1),
      }).text;
    const holds = (prompt: string) => holdsPrompt(plan(prompt), prompt);
    expect(holds("Where do the beans go?\r\n\r\n```\nx\n```\n")).toBe(true);
    expect(holds("\n    indented as written")).toBe(true);
    expect(plan("\n    indented as written")).toContain("\n    indented as written\n");
    expect(holds("```\nnever closed")).toBe(false);
    expect(holds(`Like this:\n## Prompt ${3}:\nx`)).toBe(false);
  });

  test("the opening line names what the home has: AGENTS.md, CLAUDE.md alone, or neither", () => {
    expect(openingLine("a.md", { root: "CLAUDE.md" })).toMatch(/^Read CLAUDE\.md and what/);
    expect(openingLine("a.md", { root: null })).toBe(
      'Take up the log at "a.md" and answer its first prompt.',
    );
    expect(openingLine("a.md", { root: null, first: "b.md" })).toBe(
      'Read "b.md" and the notes it names, then take up the log at "a.md" and answer its first prompt.',
    );
  });

  test("the AI's opening line names the foundation first, then the log", () => {
    expect(openingLine(plan.path)).toBe(
      `Read AGENTS.md and what it brings in, then take up the log at "${plan.path}" and answer its first prompt.`,
    );
  });
});
