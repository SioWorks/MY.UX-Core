import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { markdown } from "../../src/kit/markdown";
import {
  figure,
  finishedNow,
  infoOf,
  lastWritten,
  logEntries,
  logKey,
  ongoingOf,
  parseLog,
  sameLog,
  shelve,
  summariesOf,
} from "../../src/parts/logs/read";
import type { NoteEntry } from "../../src/shared/bridge";
import { wordsIn } from "../../src/shared/words";
import { worked } from "./worked";

// THE LOGS' READER: a log read as a home's rules write it — its front matter, its turns, a heading
// in a code fence that is no turn; where logs lie, which are finished, how they are ordered;
// and a turn's words drawn as they read, nothing in them ever taken as HTML.

const prompt = (n: number) => `## Prompt ${n}:`;
const answer = (n: number) => `### Answer ${n}:`;

/** A log with `turns` written and `slots` slots in all. */
function log(front: string, turns: [string, string][], slots: number): string {
  const lines = ["---", front, "---", "", "> the brains this session knows", ""];
  for (let n = 1; n <= slots; n++) {
    const [p, a] = turns[n - 1] ?? ["", ""];
    lines.push(prompt(n), p, "", answer(n), a, "");
  }
  return lines.join("\n");
}

const note = (path: string, changed = 1): NoteEntry => ({ path, kind: "note", changed });

describe("a log, read", () => {
  test("its front matter and its turns, empty slots kept", () => {
    const text = log(
      "session: Book.2\ndate: 03.01.2027\ntitle: The second chapter\nmodel: An AI",
      [
        ["Write the opening.", "**Written.** It begins at the harbour."],
        ["Shorter.", ""],
      ],
      5,
    );
    const { front, turns } = parseLog(text);
    expect(front).toMatchObject({ session: "Book.2", date: "03.01.2027", model: "An AI" });
    expect(turns.map((t) => t.n)).toEqual([1, 2, 3, 4, 5]);
    expect(turns[0]).toMatchObject({
      n: 1,
      prompt: "Write the opening.",
      answer: "**Written.** It begins at the harbour.",
    });
    expect(turns[1]?.answer).toBe("");
    expect(turns[4]).toMatchObject({ n: 5, prompt: "", answer: "" });
    expect(lastWritten(turns)).toBe(2);
  });

  test("a heading inside a code fence is no turn; Windows' line ends are read", () => {
    const text = [
      prompt(1),
      "How is a slot written?",
      answer(1),
      "Like this:",
      "```markdown",
      prompt(9),
      "~~~",
      answer(9),
      "```",
      "And that is all.",
      prompt(2),
      "",
      answer(2),
      "",
    ].join("\r\n");
    const { turns } = parseLog(text);
    expect(turns.map((t) => t.n)).toEqual([1, 2]);
    expect(turns[0]?.answer).toContain(prompt(9));
    expect(turns[0]?.answer.endsWith("And that is all.")).toBe(true);
    expect(turns[0]?.answer).not.toContain("\r");
  });

  test("a return alone ends no line: a program's progress, pasted, moves no heading", () => {
    const text = [prompt(1), "Load it.", answer(1), "10%\r50%\r100%", prompt(2), ""].join("\n");
    const { turns } = parseLog(text);
    expect(turns[0]?.answer).toBe("10%\r50%\r100%");
    expect(text.split("\n")[(turns[1]?.promptLine ?? 0) - 1]).toBe(prompt(2));
  });

  test("one text is read once, however many ask for it; another one anew", () => {
    const text = log("session: Book.5", [["One.", "Answered."]], 3);
    const read = parseLog(text);
    expect(parseLog(`${text}`)).toBe(read);
    expect(parseLog(text.replace("One.", "Two.")).turns[0]?.prompt).toBe("Two.");
    expect(parseLog(text)).toBe(read);
  });

  test("code in three backticks on one line hides nothing after it", () => {
    const { turns } = parseLog(
      [prompt(1), "```npm run dev```", answer(1), "Done.", prompt(2), "Next."].join("\n"),
    );
    expect(turns.map((t) => [t.prompt, t.answer])).toEqual([
      ["```npm run dev```", "Done."],
      ["Next.", ""],
    ]);
  });

  test("a heading there twice: what stands under both is read", () => {
    const { turns } = parseLog(
      [prompt(1), "Said.", answer(1), "Answered.", answer(1), "", prompt(1), "Again."].join("\n"),
    );
    expect(turns).toHaveLength(1);
    expect(turns[0]).toMatchObject({ prompt: "Said.\n\nAgain.", answer: "Answered." });
    expect(turns[0]?.promptLine).toBe(1);
  });

  test("words after a heading's colon are its first line; an answer without its prompt stands", () => {
    const { turns } = parseLog(`${prompt(1)} inline\nmore\n${answer(3)}\nonly an answer`);
    expect(turns[0]?.prompt).toBe("inline\nmore");
    expect(turns.find((t) => t.n === 3)).toMatchObject({
      n: 3,
      prompt: "",
      answer: "only an answer",
    });
  });

  test("each heading's line in the file, front matter counted", () => {
    const text = log(
      "session: Book.3",
      [
        ["One.", "Answered."],
        ["Two.", ""],
      ],
      4,
    );
    const { turns } = parseLog(text);
    const lines = text.split("\n");
    // every line counted from 1, as an editor counts them
    expect(lines[(turns[0]?.promptLine ?? 0) - 1]).toBe(prompt(1));
    expect(lines[(turns[1]?.answerLine ?? 0) - 1]).toBe(answer(2));
  });

  test("no front matter: the turns alone", () => {
    expect(parseLog(`${prompt(1)}\nhi\n`).front).toEqual({});
  });
});

describe("where logs lie, and their state", () => {
  const entries: NoteEntry[] = [
    note("brains/Sessions/PROMPT LOGS.md"),
    { path: "brains/Sessions/Book", kind: "folder" },
    note("brains/Sessions/Book/Prompt Logs/Book.1 - Prompt Log - 01.01.2027 -- First.md", 10),
    note("brains/Sessions/Book/Prompt Logs/Book.2 - Prompt Log - 03.01.2027 -- Second.md", 20),
    note("brains/Sessions/Book/Summaries/Book.1 - Summary - 01.01.2027 -- First.md"),
    note("brains/Sessions/Book/notes.md"),
    note("brains/Sessions/Archive/Old/Prompt Logs/Old.1 - Prompt Log - 05.05.2026 -- Gone.md", 5),
    note("brains/Work/Diary/Prompt Logs/D.1 - Prompt Log - 02.01.2027 -- Day.md", 7),
  ];

  test("a log is a note in a folder named Prompt Logs", () => {
    expect(logEntries(entries).map((e) => e.path.split("/").pop())).toEqual([
      "Book.1 - Prompt Log - 01.01.2027 -- First.md",
      "Book.2 - Prompt Log - 03.01.2027 -- Second.md",
      "Old.1 - Prompt Log - 05.05.2026 -- Gone.md",
      "D.1 - Prompt Log - 02.01.2027 -- Day.md",
    ]);
  });

  const summaries = summariesOf(entries);
  const infos = logEntries(entries).map((e) =>
    infoOf(
      e,
      parseLog(log("", [["a", "b"]], 3)),
      summaries.get(e.path.split("/").slice(0, -2).join("/")) ?? [],
    ),
  );

  test("its place, and what its name says when its front matter is silent", () => {
    const first = infos[0];
    expect(first).toMatchObject({
      brain: "Sessions",
      series: "brains/Sessions/Book",
      seriesName: "Book",
      archived: false,
      session: "Book.1",
      number: 1,
      date: "01.01.2027",
      title: "First",
      filled: 1,
      words: [
        [1, 1],
        [0, 0],
        [0, 0],
      ],
    });
    expect(infos[2]).toMatchObject({ seriesName: "Old", archived: true });
  });

  test("what was said, in short: the question in one line, the answer's first paragraphs whole", () => {
    const [entry] = logEntries(entries);
    if (!entry) throw new Error("no log");
    const long = "w ".repeat(200).trim();
    const text = log(
      "title: x",
      [
        ["Where\n\ndo  they go?", `First.\n\n${long}\n\nNot this.`],
        ["", ""],
        ["And now?", ""],
      ],
      4,
    );
    const { said, filled, words } = infoOf(entry, parseLog(text), []);
    expect(said.map(({ n, slot, ask, tell }) => ({ n, slot, ask, tell }))).toEqual([
      { n: 1, slot: 0, ask: "Where do they go?", tell: `First.\n\n${long}` },
      { n: 3, slot: 2, ask: "And now?", tell: "" },
    ]);
    expect(filled).toBe(2);
    expect(words[2]).toEqual([2, 0]);
    // where a press leads: the line its prompt stands under
    const lines = text.split("\n");
    expect(said.map((s) => lines[s.line - 1])).toEqual([`## Prompt ${1}:`, `## Prompt ${3}:`]);
  });

  test("finished by its summary; the log's own word wins over it", () => {
    expect(infos.map((l) => l.finished)).toEqual([true, false, false, false]);
    const [first, second] = logEntries(entries);
    if (!first || !second) throw new Error("no logs");
    const book1 = summaries.get("brains/Sessions/Book") ?? [];
    expect(infoOf(first, parseLog("---\nstate: ongoing\n---\n"), book1).finished).toBe(false);
    expect(infoOf(second, parseLog("---\nstate: finished\n---\n"), book1).finished).toBe(true);
  });

  test("not known before its series' summaries were looked at, unless the log says it itself", () => {
    const [first, second] = infos;
    if (!first || !second) throw new Error("no logs");
    expect(finishedNow(first, undefined)).toBeNull();
    expect(finishedNow(first, summaries)).toBe(true);
    expect(finishedNow(second, summaries)).toBe(false);
    expect(finishedNow({ ...second, stated: true, finished: true }, undefined)).toBe(true);
  });

  test("shelved by brain and series, the archived last, the newest first; ongoing by day", () => {
    const shelf = shelve(infos);
    expect(shelf.map((b) => b.brain)).toEqual(["Sessions", "Work"]);
    expect(shelf[0]?.series.map((s) => s.name)).toEqual(["Book", "Old"]);
    expect(shelf[0]?.series[0]?.logs.map((l) => l.session)).toEqual(["Book.2", "Book.1"]);
    // one put away is over, with a summary or without
    expect(ongoingOf(infos).map((l) => l.session)).toEqual(["Book.2", "D.1"]);
  });
});

describe("a log given its title", () => {
  const at = (name: string) => `brains/Sessions/Book/Prompt Logs/${name}.md`;
  const was = at("B.2 - Prompt Log - 03.01.2027 -- Write the opening of the");

  test("the same session in the same folder is the same log, whatever its title", () => {
    expect(sameLog(was, at("B.2 - Prompt Log - 03.01.2027 -- The harbour"))).toBe(true);
  });
  test("what was typed for it is found again under its new name", () => {
    const at = "brains/Sessions/Book/Prompt Logs";
    expect(logKey(`${at}/Book.3 - Prompt Log - 01.01.2027 -- Its first words.md`)).toBe(
      logKey(`${at}/Book.3 - Prompt Log - 01.01.2027 -- A better title.md`),
    );
    expect(logKey(`${at}/notes.md`)).not.toBe(logKey(`${at}/more.md`));
  });
  test("another session, another folder, a summary, a note that is no log are not", () => {
    expect(sameLog(was, at("B.21 - Prompt Log - 03.01.2027 -- The harbour"))).toBe(false);
    expect(sameLog(was, was.replace("Book", "Garden"))).toBe(false);
    expect(sameLog(was, at("B.2 - Summary - 03.01.2027 -- The harbour"))).toBe(false);
    expect(sameLog("brains/Sessions/a.md", "brains/Sessions/b.md")).toBe(false);
  });
});

describe("a turn's words, drawn", () => {
  const html = (text: string) => renderToStaticMarkup(markdown(text));

  test("marks become what they mean, and are not shown", () => {
    const out = html(
      "**Bold** and *soft* and `code`.\n\n- one\n- two\n\n3. three\n4. four\n\n> said\n\n## A heading",
    );
    expect(out).toContain("<strong>Bold</strong>");
    expect(out).toContain("<em>soft</em>");
    expect(out).toContain("<code>code</code>");
    expect(out).toContain("<ul><li><p>one</p></li><li><p>two</p></li></ul>");
    expect(out).toContain('<ol start="3">');
    expect(out).toContain("<blockquote><p>said</p></blockquote>");
    expect(out).toContain("<h2> A heading</h2>");
    expect(out).not.toMatch(/\*\*|`|^- |## /m);
  });

  test("code, tables and links' words", () => {
    const out = html(
      "```js\nconst a = 1;\n```\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\nSee [the guide](docs/guide.md).",
    );
    expect(out).toContain("<pre><code>const a = 1;</code></pre>");
    expect(out).toContain("<th>a</th><th>b</th>");
    expect(out).toContain("<td>1</td><td>2</td>");
    expect(out).toContain('<a title="docs/guide.md">the guide</a>');
  });

  test("HTML in a log is shown as text, never taken as HTML", () => {
    const out = html('<script>alert("x")</script>\n\nand <b onclick="x">this</b>');
    expect(out).not.toContain("<script>");
    expect(out).not.toContain("<b onclick");
    expect(out).toContain("&lt;script&gt;");
  });
});

test("words are counted, not the marks between them", () => {
  expect(wordsIn("**Written.** It begins at the harbour.\n\n- the boat\n- the rope")).toBe(10);
  expect(wordsIn("# 3 things — über 4.5 : 1\n\n---\n\n> `a_b`")).toBe(6);
  expect(wordsIn(" \n - \n ")).toBe(0);
  // a terminal's long line is one look, not one from each of its dashes
  const took = worked();
  expect(wordsIn(`a ${"─".repeat(20_000)} b`)).toBe(2);
  expect(took()).toBeLessThan(1000);
  expect([figure(12), figure(1568)]).toEqual(["12", "1,568"]);
});
