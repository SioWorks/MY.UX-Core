import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { type ElectronApplication, expect, type Page, test } from "@playwright/test";
import { dotted, launch, makeHome, settled, sized } from "./launch";

// THE CHECK: session logs, a module for the Desk. Added to a new home from the modules page —
// what it writes shown before, and only that written — and taken out again, the logs staying as
// notes. A first log made in the Desk, its opening line copied. What its AI reads first, chosen
// beside a new log: a series' list made, changed and marked, a session's own notes in its log. A log shown as a log: its turns,
// its empty slots, the next prompt written in its slot and saved with the Desk's Save; followed
// as an AI writes; changed on disk while a prompt is unsaved: both kept, or the choice offered.

let root: string;
test.beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "my-ux-logs-"));
});
test.afterEach(() => rmSync(root, { recursive: true, force: true }));

const prompt = (n: number) => `## Prompt ${n}:`;
const answer = (n: number) => `### Answer ${n}:`;

function log(front: string, turns: [string, string][], slots: number): string {
  const lines = ["---", front, "---", ""];
  for (let n = 1; n <= slots; n++) {
    const [p, a] = turns[n - 1] ?? ["", ""];
    lines.push(prompt(n), ...(p ? [p, ""] : [""]), answer(n), ...(a ? [a, ""] : [""]));
  }
  return lines.join("\n");
}

const rail = (page: Page) => page.getByRole("navigation", { name: "MY.UX" });
const goTo = (page: Page, place: RegExp) => rail(page).getByRole("button", { name: place }).click();
const module = (page: Page) => page.getByRole("region", { name: "Session logs", exact: true });

/** The modules page, at this module: it opens at the first one not added yet. */
async function toModule(page: Page): Promise<void> {
  await goTo(page, /^Modules/);
  await page
    .getByRole("region", { name: "Modules" })
    .getByRole("button", { name: "Session logs" })
    .click();
}

/** A home with the logs' brain in it already, and the module added by hand. */
async function withLogs(home: string, app: ElectronApplication, page: Page): Promise<void> {
  await makeHome(app, page, home);
  mkdirSync(path.join(home, "brains", "Sessions"), { recursive: true });
  writeFileSync(path.join(home, "brains", "Sessions", "PROMPT LOGS.md"), "# Our own rules\n");
  await toModule(page);
  await expect(module(page)).toContainText("Sessions, already there");
  await module(page).getByRole("button", { name: "+ Add to home" }).click();
  await expect(module(page).getByText("Added", { exact: true })).toBeVisible();
}

/** The clipboard, answered by the check: what the window copies is kept here, never on the computer's. */
async function answerClipboard(page: Page): Promise<void> {
  await page.evaluate(() => {
    const kept = window as unknown as { copied: string | null };
    kept.copied = null;
    Object.defineProperty(navigator.clipboard, "writeText", {
      value: async (text: string) => {
        kept.copied = text;
      },
    });
  });
}

test("the module: read about, added to the home, and taken out again", async () => {
  const home = path.join(root, "home");
  const { app, page } = await launch(path.join(root, "user"));
  await makeHome(app, page, home);
  await sized(app, 1280, 820);
  const agents = path.join(home, "AGENTS.md");
  const before = readFileSync(agents, "utf8");
  const mark = () => JSON.parse(readFileSync(path.join(home, "my.ux.json"), "utf8"));

  // Until it is added, nothing of it shows; a new brain's name has the way to it beside it.
  await expect(page.getByRole("article", { name: "Session logs" })).toHaveCount(0);
  await goTo(page, /^Desk/);
  await page.getByRole("button", { name: "Or add one from Modules" }).click();
  await expect(module(page)).toContainText("what you asked and what it answered");
  await expect(module(page).getByRole("region", { name: "How it works" })).toContainText("New log");

  // What it will write is shown first, and follows the name given to its brain.
  await module(page).getByRole("textbox", { name: "The brain's name" }).fill("My sessions");
  const line =
    "Read my rules for our session logs before you answer: @brains/My\\ sessions/PROMPT\\ LOGS.md";
  await expect(module(page)).toContainText(line);
  expect(existsSync(path.join(home, "brains", "My sessions"))).toBe(false);
  await settled(page);
  await page.screenshot({ path: test.info().outputPath(`modules-${process.platform}.png`) });

  await module(page).getByRole("button", { name: "+ Add to home" }).click();
  await expect(module(page).getByText("Added", { exact: true })).toBeVisible();
  const rules = path.join(home, "brains", "My sessions", "PROMPT LOGS.md");
  expect(readFileSync(rules, "utf8")).toContain("My rules for writing our sessions down.");
  expect(
    readFileSync(agents, "utf8")
      .split("\n")
      .filter((l) => l === line),
  ).toHaveLength(1);
  expect(mark().added).toEqual(["logs"]);

  // In the Desk: its brain, its rules always read, and New log above the tree.
  await module(page).getByRole("button", { name: "Open in the Desk" }).click();
  await expect(
    page.getByRole("navigation", { name: "Brains" }).getByRole("button", { name: "My sessions" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByRole("region", { name: "Logs" }).getByRole("button", { name: "+ New log" }),
  ).toBeVisible();

  // What it wrote is marked: its rules as new, its line in AGENTS.md, where it stands.
  const found = page.getByRole("region", { name: "Foundation" });
  await expect(
    found.getByRole("button", { name: "brains/My sessions/PROMPT LOGS.md" }).locator(".desk-wrote"),
  ).toHaveText("new");
  await expect(page.getByRole("region", { name: "Written by MY.UX" })).toContainText(
    "MY.UX made this file",
  );
  await found.getByRole("button", { name: "AGENTS.md", exact: true }).click();
  await expect(page.locator(".cm-wrote")).toHaveText(line);
  await expect(page.getByRole("region", { name: "Written by MY.UX" })).toContainText(
    "Session logs added",
  );

  // Taken out: the line goes and nothing else; its brain and its rules stay.
  await toModule(page);
  await module(page).getByRole("button", { name: "Remove" }).click();
  await expect(module(page).getByRole("button", { name: "+ Add to home" })).toBeVisible();
  expect(readFileSync(agents, "utf8")).toBe(before);
  expect(existsSync(rules)).toBe(true);
  expect(mark().added).toEqual([]);
  await goTo(page, /^Desk/);
  await expect(page.getByRole("region", { name: "Logs" })).toHaveCount(0);

  // Added once more: what is there is taken as it is.
  writeFileSync(rules, "# Changed by hand\n");
  await toModule(page);
  await expect(module(page)).toContainText("My sessions, already there");
  await module(page).getByRole("button", { name: "+ Add to home" }).click();
  await expect(module(page).getByText("Added", { exact: true })).toBeVisible();
  expect(readFileSync(rules, "utf8")).toBe("# Changed by hand\n");

  // Its brain gone: it is offered anew, and the line that led nowhere makes way for the new one.
  rmSync(path.join(home, "brains", "My sessions"), { recursive: true });
  await goTo(page, /^Desk/);
  await toModule(page);
  await module(page).getByRole("textbox", { name: "The brain's name" }).fill("Talks");
  await module(page).getByRole("button", { name: "+ Add to home" }).click();
  await expect(module(page).getByText("Added", { exact: true })).toBeVisible();
  expect(readFileSync(agents, "utf8")).toBe(
    before.replace(
      "## This folder",
      "Read my rules for our session logs before you answer: @brains/Talks/PROMPT\\ LOGS.md\n\n## This folder",
    ),
  );
  await app.close();
});

test("a first log: begun in the Desk, made, and its session started", async () => {
  const home = path.join(root, "home");
  const { app, page } = await launch(path.join(root, "user"));
  await withLogs(home, app, page);
  await sized(app, 1280, 820);
  await module(page).getByRole("button", { name: "Open in the Desk" }).click();
  await page.getByRole("button", { name: "+ New log" }).click();

  // Not made yet: nothing to make until it has a series, a model and a prompt.
  const draft = page.getByRole("region", { name: "New log" });
  await expect(draft.getByRole("combobox", { name: "Series" })).toHaveValue("");
  await expect(draft.getByRole("button", { name: "Make the log" })).toBeDisabled();
  await draft.getByRole("textbox", { name: "New series' name" }).fill("Garden Notes");
  await draft.getByRole("combobox", { name: "Model" }).fill("An AI");
  await draft.getByRole("textbox", { name: "First prompt" }).fill("Begin the garden.");
  await expect(draft.getByRole("textbox", { name: "The series' letters" })).toHaveValue("G.N");
  // the first prompt alone: no answer to come, no slots
  await expect(draft.getByRole("list", { name: "Empty slots" })).toHaveCount(0);
  await expect(draft.getByText("Answer")).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Logs" })).toContainText("not made yet");
  await settled(page);
  await page.screenshot({ path: test.info().outputPath(`newlog-${process.platform}.png`) });

  // Another note opened, and back: what was written stands.
  await page.getByRole("button", { name: "PROMPT LOGS", exact: true }).click();
  await expect(draft).toHaveCount(0);
  await page.getByRole("button", { name: "+ New log" }).click();
  await expect(draft.getByRole("textbox", { name: "First prompt" })).toHaveValue(
    "Begin the garden.",
  );
  await draft.getByRole("button", { name: "Make the log" }).click();

  // Written by the rules, its folders made; open in the Desk as a log.
  const date = dotted(new Date());
  const name = `G.N.1 - Prompt Log - ${date} -- Begin the garden.md`;
  const folder = path.join(home, "brains", "Sessions", "Garden Notes");
  const file = path.join(folder, "Prompt Logs", name);
  await expect.poll(() => existsSync(file)).toBe(true);
  expect(existsSync(path.join(folder, "Summaries"))).toBe(true);
  const text = readFileSync(file, "utf8");
  expect(
    text.startsWith(
      `---\ntags: [log, g.n]\nsession: G.N.1\ndate: ${date}\ntitle: Begin the garden\nmodel: An AI\n---\n`,
    ),
  ).toBe(true);
  expect(text.match(/^## Prompt \d+:$/gm)).toHaveLength(40);
  const note = page.getByRole("region", { name: "Note" });
  await expect(note.getByRole("heading", { name: "Begin the garden" })).toBeVisible();
  await expect(note).toContainText("Ongoing");

  // Its session to start: the AI's opening line, copied.
  const start = note.getByRole("region", { name: "Start the session" });
  const line = `Read AGENTS.md and what it brings in, then take up the log at "brains/Sessions/Garden Notes/Prompt Logs/${name}" and answer its first prompt.`;
  await expect(start).toContainText(line);
  await answerClipboard(page);
  await start.getByRole("button", { name: "Copy the opening line" }).click();
  await expect(start.getByText("Copied")).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { copied: string }).copied)).toBe(line);

  // The AI gives it its title, and with it a new name: the page goes along, nothing said gone.
  const titled = path.join(folder, "Prompt Logs", name.replace("Begin the garden", "The beds"));
  renameSync(file, titled);
  await expect(start).toHaveCount(0);
  writeFileSync(titled, text.replace("title: Begin the garden", "title: The beds"));
  await expect(note.getByRole("heading", { name: "The beds" })).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(note.getByRole("textbox", { name: `Prompt ${1}` })).toBeVisible();

  // The deck: the log still being worked in, opened from its tile.
  await goTo(page, /^Deck/);
  const tile = page.getByRole("article", { name: "Session logs" });
  await expect(tile.getByRole("button", { name: /Begin the garden.*no answer yet/ })).toBeVisible();
  await tile.getByRole("button", { name: /The beds/ }).click();
  await expect(note.getByRole("heading", { name: "The beds" })).toBeVisible();
  await app.close();
});

test("the talk on the deck: what was asked last, an answer not seen yet, one series alone", async () => {
  const home = path.join(root, "home");
  const { app, page } = await launch(path.join(root, "user"));
  await withLogs(home, app, page);
  await sized(app, 1460, 900);
  const book = path.join(home, "brains", "Sessions", "Book");
  mkdirSync(path.join(book, "Prompt Logs"), { recursive: true });
  mkdirSync(path.join(book, "Summaries"));
  const words = (n: number) => Array.from({ length: n }, () => "row").join(" ");
  const asked = (n: number): [string, string] => [`Question ${n}?`, words(n * 10)];
  const file = (n: number, title: string) =>
    path.join(book, "Prompt Logs", `B.${n} - Prompt Log - 0${n}.12.2026 -- ${title}.md`);
  const front = (n: number, title: string) =>
    `session: B.${n}\ndate: 0${n}.12.2026\ntitle: ${title}`;
  writeFileSync(file(1, "The plot"), log(front(1, "The plot"), [asked(1), asked(2)], 5));
  writeFileSync(
    path.join(book, "Summaries", "B.1 - Summary - 01.12.2026 -- The plot.md"),
    "Done\n",
  );
  const turns = Array.from({ length: 9 }, (_, i) => asked(i + 1));
  const second = (more: [string, string][]) =>
    writeFileSync(file(2, "The end"), log(front(2, "The end"), [...turns, ...more], 20));
  second([["And who did it?", ""]]);

  // Medium: the log worked in last, its last questions, how long each answer is; one waits.
  await goTo(page, /^Deck/);
  const deck = page.getByRole("region", { name: "Deck" });
  const talk = deck.locator('[data-piece="logs"]');
  const asks = talk.locator(".logs-deck-turn");
  await expect(asks).toHaveText([
    /^7Question 7\?70/,
    /^8Question 8\?80/,
    /^9Question 9\?90/,
    /^10And who did it\?no answer yet$/,
  ]);
  await expect(talk.getByRole("button", { name: /^B\.2 ?The end/ })).toBeVisible();
  // pressed, the log opens at that turn
  await asks.nth(1).click();
  const note = page.getByRole("region", { name: "Note" });
  await expect(note.getByRole("heading", { name: "The end" })).toBeVisible();
  await expect(note.getByText("Question 8?")).toBeInViewport();
  await goTo(page, /^Deck/);
  await expect(talk).not.toContainText("new");

  // Answered meanwhile by an AI: told as new, until the log is opened.
  second([["And who did it?", "The gardener.\n\nWith the spade."]]);
  await expect(talk).toContainText("1 answer new");
  await expect(asks.last()).toHaveClass(/new/);
  await settled(page);
  await page.screenshot({ path: test.info().outputPath(`talk-m-${process.platform}.png`) });

  // Large: the answer under its question, others on a press, the finished logs, all of one series small beside it.
  await page.getByRole("button", { name: "Arrange" }).click();
  const tray = page.getByRole("dialog", { name: "Arrange the deck" });
  await tray.getByRole("button", { name: "Book, Session logs" }).click();
  await talk.getByRole("button", { name: "Large" }).click();
  const alone = deck.locator('[data-piece="logs/brains/Sessions/Book"]');
  await alone.getByRole("button", { name: "Small" }).click();
  await tray.getByRole("button", { name: "Done" }).click();
  await settled(page);
  await expect(asks).toHaveCount(8);
  await expect(talk.locator(".logs-tell")).toHaveText(/^The gardener\.\s*With the spade\.\s*$/);
  await asks.first().click();
  await expect(asks.first()).toHaveAttribute("aria-expanded", "true");
  await expect(talk.locator(".logs-tell")).toHaveText(/^row row/);
  await expect(talk.getByRole("button", { name: "Open at turn 3" })).toBeVisible();
  await settled(page);
  await page.screenshot({ path: test.info().outputPath(`talk-l-${process.platform}.png`) });
  await talk.getByRole("button", { name: "1 finished" }).click();
  await expect(talk.getByRole("group", { name: "Finished logs" }).getByRole("button")).toHaveText([
    /^B\.1The plot2 turns/,
  ]);
  await expect(asks).toHaveCount(2);
  await talk.getByRole("button", { name: "1 ongoing" }).click();
  await expect(asks).toHaveCount(8);

  // Small: every turn a bar, named when pointed at, its log opened there when pressed.
  await alone.scrollIntoViewIfNeeded();
  await expect(alone.locator(".logs-bars button")).toHaveCount(20);
  await expect(alone.locator(".logs-bars button.empty")).toHaveCount(10);
  await expect(alone).toContainText("10 of 20");
  await alone.locator(".logs-bars button").nth(4).hover();
  await expect(alone).toContainText("5 · Question 5?");
  await alone.locator(".logs-bars button").nth(4).click();
  await expect(note.getByText("Question 5?")).toBeInViewport();

  // Seen now. And a new log is begun from the deck.
  await goTo(page, /^Deck/);
  await expect(asks).toHaveCount(8);
  await expect(talk).not.toContainText("answer new");
  await talk.getByRole("button", { name: "+ New log" }).click();
  await expect(page.getByRole("region", { name: "New log" })).toBeVisible();
  await app.close();
});

test("a series' letters: given by its name, changed by hand, never another series'", async () => {
  const home = path.join(root, "home");
  const { app, page } = await launch(path.join(root, "user"));
  await withLogs(home, app, page);
  await sized(app, 1280, 820);
  // two series there already, one of them over
  const pe = path.join(home, "brains", "Sessions");
  const there = (folder: string, session: string) => {
    mkdirSync(path.join(pe, folder, "Prompt Logs"), { recursive: true });
    writeFileSync(
      path.join(pe, folder, "Prompt Logs", `${session} - Prompt Log - 01.12.2026 -- Before.md`),
      `---\nsession: ${session}\ndate: 01.12.2026\nmodel: An AI\n---\n\n## Prompt ${1}:\nBegin.\n`,
    );
  };
  there("Book", "B.4");
  there("Archive/Garden Notes", "G.N.1");
  await module(page).getByRole("button", { name: "Open in the Desk" }).click();
  await page.getByRole("button", { name: "+ New log" }).click();
  const draft = page.getByRole("region", { name: "New log" });
  const letters = draft.getByRole("textbox", { name: "The series' letters" });
  const make = draft.getByRole("button", { name: "Make the log" });
  const no = draft.getByRole("status");

  // A series with logs keeps its letters: nothing to change there.
  await expect(draft).toContainText("B.5");
  await expect(letters).toHaveCount(0);

  // A new one: none before it has a name; then its own, longer where another series has them.
  await draft.getByRole("combobox", { name: "Series" }).selectOption({ label: "New series…" });
  await expect(letters).toHaveValue("");
  await expect(no).toHaveCount(0);
  await expect(draft).not.toContainText("Prompt Logs");
  await draft.getByRole("textbox", { name: "New series' name" }).fill("Green Notes");
  await expect(letters).toHaveValue("GR.N");
  await draft.getByRole("textbox", { name: "First prompt" }).fill("Begin the greens.");
  await expect(make).toBeEnabled();

  // Changed by hand: another series' letters declined, small ones and an archived series' too.
  for (const [typed, whose] of [
    ["B", "Book"],
    ["g.n", "Garden Notes"],
  ] as const) {
    await letters.fill(typed);
    await expect(no).toHaveText(
      `${typed} is already taken by the series ${whose}. Choose other letters.`,
    );
    await expect(make).toBeDisabled();
  }
  await settled(page);
  await page.screenshot({ path: test.info().outputPath(`letters-${process.platform}.png`) });
  await letters.fill("a/b");
  await expect(no).toContainText("letters and numbers");
  await expect(make).toBeDisabled();
  // left empty, its name gives them again
  await letters.fill("");
  await draft.getByRole("textbox", { name: "First prompt" }).click();
  await expect(letters).toHaveValue("GR.N");
  await expect(no).toHaveCount(0);
  await letters.fill("HERBS");
  await make.click();
  const file = path.join(
    pe,
    "Green Notes/Prompt Logs",
    `HERBS.1 - Prompt Log - ${dotted(new Date())} -- Begin the greens.md`,
  );
  await expect.poll(() => existsSync(file)).toBe(true);
  expect(readFileSync(file, "utf8")).toContain("session: HERBS.1\n");

  // Its next log: the letters stand.
  await expect(page.getByRole("button", { name: /^HERBS\.1/ }).first()).toBeVisible();
  await page.getByRole("button", { name: "+ New log" }).click();
  await expect(draft).toContainText("HERBS.2");
  await expect(letters).toHaveCount(0);
  await app.close();
});

test("what is read first: chosen beside a new log, written with it, and told to the AI", async () => {
  const home = path.join(root, "home");
  const { app, page } = await launch(path.join(root, "user"));
  await withLogs(home, app, page);
  await sized(app, 1280, 820);
  const novel = path.join(home, "brains", "Novel");
  mkdirSync(novel);
  writeFileSync(path.join(novel, "How I write.md"), "Short sentences.");
  writeFileSync(path.join(novel, "The characters.md"), "Ada and Finn, on the boat.");
  writeFileSync(path.join(novel, "The harbour.md"), "Grey stone.");
  await module(page).getByRole("button", { name: "Open in the Desk" }).click();
  await page.getByRole("button", { name: "+ New log" }).click();
  const draft = page.getByRole("region", { name: "New log" });
  await draft.getByRole("textbox", { name: "New series' name" }).fill("Book");
  await draft.getByRole("combobox", { name: "Model" }).fill("An AI");
  await draft.getByRole("textbox", { name: "First prompt" }).fill("Begin the book.");

  // What every session reads stands there already, in its order, with its words.
  const reads = page.getByRole("region", { name: "What the AI reads first" });
  const always = reads.getByRole("region", { name: "Always" }).getByRole("listitem");
  await expect(always).toHaveText([/^1CLAUDE1$/, /^2AGENTS\d+$/, /^3PROMPT LOGS3$/]);
  await expect(reads.getByRole("region", { name: "Last session" })).toHaveCount(0);

  // The series' list comes first, with its words as they will be; its notes, found by name; one put in and taken out again; one for this session alone.
  const series = reads.getByRole("region", { name: "Every session of Book" });
  const put = async (to: string, words: string, note: string) => {
    await reads.getByRole("button", { name: `Add a note to ${to}` }).click();
    await reads.getByRole("textbox", { name: `Find a note for ${to}` }).fill(words);
    await reads.getByRole("button", { name: new RegExp(`^${note}`) }).click();
  };
  await put("Book", "how", "How I write");
  await put("Book", "char", "The characters");
  await put("this session", "harb", "The harbour");
  const rows = series.getByRole("listitem");
  await expect(rows).toHaveText(["4READ FIRST28", "5How I write2", "6The characters6"]);
  await expect(
    reads.getByRole("region", { name: "Only this session" }).getByRole("listitem"),
  ).toHaveText("7The harbour2");
  const list = path.join(home, "brains", "Sessions", "Book", "READ FIRST.md");
  await settled(page);
  await page.screenshot({ path: test.info().outputPath(`reads-${process.platform}.png`) });
  expect(existsSync(list)).toBe(false);

  // Made: the list written in the series' folder and marked, the session's own note in its log.
  await draft.getByRole("button", { name: "Make the log" }).click();
  const start = page.getByRole("region", { name: "Start the session" });
  await expect(start).toContainText(
    'then "brains/Sessions/Book/READ FIRST.md" and the notes it names, then take up the log at',
  );
  await expect(start).toContainText("read the notes it names at `read:`, and answer");
  expect(readFileSync(list, "utf8")).toBe(
    "# Book: read first\n\nBefore you answer my first prompt in a session of this series, read these notes, in this order:\n\n1. [How I write](../../Novel/How%20I%20write.md)\n2. [The characters](../../Novel/The%20characters.md)\n",
  );
  const date = dotted(new Date());
  const file = path.join(
    home,
    "brains/Sessions/Book/Prompt Logs",
    `B.1 - Prompt Log - ${date} -- Begin the book.md`,
  );
  expect(readFileSync(file, "utf8")).toContain(
    'model: An AI\nread: "[The harbour](../../../Novel/The%20harbour.md)"\n---\n',
  );
  const tree = page.getByRole("list", { name: "The brain Sessions" });
  await expect(tree.getByRole("button", { name: /^READ FIRST/ }).locator(".desk-wrote")).toHaveText(
    "new",
  );

  // The next session of the series: its list stands, its last summary beside it; one taken out.
  writeFileSync(
    path.join(
      home,
      "brains/Sessions/Book/Summaries",
      `B.1 - Summary - ${date} -- Begin the book.md`,
    ),
    "The first, summed up.",
  );
  await page.getByRole("button", { name: "+ New log" }).click();
  await expect(rows).toHaveText(["4READ FIRST28", "5How I write2", "6The characters6"]);
  await expect(
    reads.getByRole("region", { name: "Last session" }).getByRole("listitem"),
  ).toHaveText("7B.1 · Begin the book4");
  await rows.getByRole("button", { name: "Remove How I write from Book" }).click();
  await expect(rows).toHaveText(["4READ FIRST24", "5The characters6"]);
  await draft.getByRole("textbox", { name: "First prompt" }).fill("Go on.");
  await draft.getByRole("button", { name: "Make the log" }).click();
  await expect(start).toContainText("READ FIRST.md");
  await expect(start).not.toContainText("read:");
  expect(readFileSync(list, "utf8")).toMatch(
    /\n\n1\. \[The characters\]\(\.\.\/\.\.\/Novel\/The%20characters\.md\)\n$/,
  );
  await app.close();
});

test("a log in the Desk: read, written into, and followed as an AI writes", async () => {
  const home = path.join(root, "home");
  const { app, page } = await launch(path.join(root, "user"));
  await withLogs(home, app, page);
  await sized(app, 1280, 820);
  const series = path.join(home, "brains", "Sessions", "Book");
  mkdirSync(path.join(series, "Prompt Logs"), { recursive: true });
  mkdirSync(path.join(series, "Summaries"));
  writeFileSync(
    path.join(series, "Prompt Logs", "Book.1 - Prompt Log - 01.01.2027 -- First.md"),
    log("session: Book.1\ndate: 01.01.2027\ntitle: First", [["Begin.", "Begun."]], 3),
  );
  writeFileSync(
    path.join(series, "Summaries", "Book.1 - Summary - 01.01.2027 -- First.md"),
    "The first, summed up.",
  );
  const front = "session: Book.2\ndate: 03.01.2027\ntitle: Second\nmodel: An AI";
  const second = path.join(series, "Prompt Logs", "Book.2 - Prompt Log - 03.01.2027 -- Second.md");
  const turns: [string, string][] = [
    ["Write the opening.", "**Written.** It begins at the harbour.\n\n- the boat\n- the rope"],
  ];
  writeFileSync(second, log(front, turns, 5));

  // Above the tree, the one still being worked in; pressed, it opens as a log.
  await module(page).getByRole("button", { name: "Open in the Desk" }).click();
  const block = page.getByRole("region", { name: "Logs" });
  await expect(block).toContainText("Ongoing1");
  await block.getByRole("button", { name: /Second/ }).click();
  const note = page.getByRole("region", { name: "Note" });
  await expect(note.getByRole("heading", { name: "Second" })).toBeVisible();
  await expect(note).toContainText("03.01.2027 · An AI");
  // The bar's menu has it too, from any page; and New log, where the last was worked in.
  const desk = rail(page).getByRole("button", { name: /^Desk/ });
  const menu = page.getByRole("dialog", { name: "Desk", exact: true });
  await goTo(page, /^Deck/);
  await desk.hover();
  await menu.getByRole("button", { name: "+ New log" }).click();
  await expect(page.getByRole("button", { name: "Make the log" })).toBeVisible();
  await expect(page.getByRole("list", { name: "The brain Sessions" })).toBeVisible();
  await goTo(page, /^Deck/);
  await desk.hover();
  await menu.getByRole("button", { name: /Second/ }).click();
  await expect(note.getByRole("heading", { name: "Second" })).toBeVisible();
  await expect(note.getByRole("button", { name: "Log" })).toHaveAttribute("aria-pressed", "true");
  const first = note.getByRole("region", { name: "Turn 1" });
  await expect(first.locator("strong")).toHaveText("Written.");
  await expect(first.getByRole("listitem")).toHaveCount(2);
  // The prompt in its frame, the answer open under its line: each with how long it is.
  await expect(first.locator(".logs-asked")).toContainText("Write the opening.");
  await expect(first.locator(".logs-asked")).not.toContainText("harbour");
  await expect(first.locator(".logs-count")).toHaveText(["3 words", "10 words"]);
  await expect(note.getByRole("list", { name: "Empty slots" }).getByRole("listitem")).toHaveText([
    "3",
    "4",
    "5",
  ]);
  // In the tree its row carries its session and its state, and its folders stand open.
  const tree = page.getByRole("list", { name: "The brain Sessions" });
  await expect(tree.getByRole("button", { name: /^Book\.2/ })).toContainText("ongoing");
  await expect(tree.getByRole("button", { name: /^Book\.1/ })).toContainText("finished");

  // The side slides up and down only, whatever stands in it.
  const slides = () =>
    page.locator(".desk-column-body").evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(await slides()).toBe(0);

  // The next prompt, written in its slot; saved with the Desk's Save, exactly there.
  const box = note.getByRole("textbox", { name: `Prompt ${2}` });
  await box.fill("Shorter, please.\n\nAnd a list.");
  await expect(note.getByText("Not saved")).toBeVisible();
  await expect(note).toContainText("turn 2 · 5 words");
  const index = page.getByRole("region", { name: "Turns" });
  const head = index.getByRole("button", { name: /^Turns/ });
  await expect(head).toHaveText("Turns2 of 5");
  const listed = index.locator(".logs-ix[aria-current], button.logs-ix");
  await expect(listed).toHaveText(["1Write the opening.", "2Shorter, please.no answer yet"]);
  // The dial over them: the words of the session, in and out; what is being written is in it already.
  const dial = index.getByRole("slider", { name: "The words of each turn" });
  const says = (words: string) => expect(dial).toHaveAttribute("aria-valuetext", words);
  await says("All turns: 8 words in, 10 out");
  await expect(dial.locator(".logs-dial-said")).toHaveText("10out8 in");
  await expect(dial.locator("line.in")).toHaveCount(2);
  await expect(dial.locator("line.out")).toHaveCount(1);
  await expect(dial.locator("circle")).toHaveCount(3);
  // A turn pointed at, on the dial or in the list, or gone to with the keys, says its own.
  const ring = await dial.boundingBox();
  if (!ring) throw new Error("the dial has no place");
  const [middle, high] = [ring.x + ring.width / 2, ring.y + ring.height / 2];
  // pointed at again until it says so: the computer's own pointer may come between
  const pointed = (at: () => Promise<void>, words: string) =>
    expect(async () => {
      await page.mouse.move(middle, high);
      await at();
      await expect(dial).toHaveAttribute("aria-valuetext", words, { timeout: 300 });
    }).toPass();
  await pointed(
    () => page.mouse.move(middle + ring.width * 0.24, high - ring.width * 0.2),
    "Turn 1: 3 words in, 10 out",
  );
  await pointed(() => listed.nth(1).hover(), "Turn 2: 5 words in, 0 out");
  await pointed(() => page.mouse.move(middle, high), "All turns: 8 words in, 10 out");
  await dial.focus();
  await page.keyboard.press("Home");
  await says("Turn 1: 3 words in, 10 out");
  await expect(dial.locator(".logs-dial-said")).toHaveText("Turn 110out3 in");
  await page.keyboard.press("ArrowRight");
  await says("Turn 2: 5 words in, 0 out");
  await box.focus();
  // A press on its head folds the list away, its count still there; it stays so when the window opens anew.
  await head.click();
  await expect(head).toHaveAttribute("aria-expanded", "false");
  await expect(listed).toHaveCount(0);
  await expect(dial).toBeVisible();
  await expect(head).toHaveText("Turns2 of 5");
  expect(await page.evaluate(() => localStorage.getItem("myux.logs.turns-folded"))).toBe("true");
  await head.click();
  await expect(listed).toHaveCount(2);
  await settled(page);
  await page.screenshot({ path: test.info().outputPath(`log-${process.platform}.png`) });
  await page.keyboard.press("ControlOrMeta+s");
  await expect(note.getByText("Saved", { exact: true })).toBeVisible();
  turns[1] = ["Shorter, please.\n\nAnd a list.", ""];
  expect(readFileSync(second, "utf8")).toBe(log(front, turns, 5));

  // What would hide the turns after it does not go in, and that is said.
  await box.fill("```\nleft open");
  await expect(note.getByText(/Not in the log yet/)).toBeVisible();
  await expect(note.getByText("Saved", { exact: true })).toBeVisible();
  // Another note and back: it stands where it was typed.
  await tree.getByRole("button", { name: "PROMPT LOGS", exact: true }).click();
  await expect(box).toHaveCount(0);
  await block.getByRole("button", { name: /Second/ }).click();
  await expect(box).toHaveValue("```\nleft open");
  await box.fill("Shorter, please.\n\nAnd a list.");
  await expect(note.getByText(/Not in the log yet/)).toHaveCount(0);

  // An answer from outside, as an AI writes it: there at once, and the box goes on to the next slot.
  turns[1] = ["Shorter, please.\n\nAnd a list.", "Shortened: *one line.*"];
  writeFileSync(second, log(front, turns, 5));
  await expect(note.getByRole("region", { name: "Turn 2" }).locator("em")).toHaveText("one line.");
  const next = note.getByRole("textbox", { name: `Prompt ${3}` });
  await expect(next).toHaveValue("");

  // Written here and changed elsewhere in the log at once: both stand, what was typed still to be saved.
  await next.fill("Mine, unsaved.");
  turns[1] = ["Shorter, please.\n\nAnd a list.", "Another answer."];
  writeFileSync(second, log(front, turns, 5));
  await expect(note.getByRole("region", { name: "Turn 2" })).toContainText("Another answer.");
  await expect(next).toHaveValue("Mine, unsaved.");
  await expect(next).toBeFocused();
  await expect(note.getByText("Not saved")).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await page.keyboard.press("ControlOrMeta+s");
  await expect(note.getByText("Saved", { exact: true })).toBeVisible();
  turns[2] = ["Mine, unsaved.", ""];
  expect(readFileSync(second, "utf8")).toBe(log(front, turns, 5));

  // Its own slot changed on disk: nothing is written over, the choice is offered.
  await next.fill("Mine again.");
  turns[2] = ["Somebody else's.", ""];
  writeFileSync(second, log(front, turns, 5));
  await expect(page.getByRole("alert")).toContainText("Changed on disk.");
  await expect(next).toHaveValue("Mine again.");
  await page.getByRole("alert").getByRole("button", { name: "Load the file" }).click();
  await expect(next).toHaveValue("Somebody else's.");

  // In a small window its title keeps its room: the ways to show it go under it.
  await sized(app, 1024, 768);
  const title = note.getByRole("heading", { name: "Second" });
  await expect.poll(async () => (await title.boundingBox())?.width ?? 0).toBeGreaterThan(140);
  await sized(app, 1280, 820);

  // The same file, live: one press apart.
  await note.getByRole("button", { name: "Live" }).click();
  await expect(note.getByRole("textbox", { name: "The note" })).toContainText("the harbour");
  await note.getByRole("button", { name: "Log" }).click();

  // Its summary written: finished, read and no longer written.
  writeFileSync(
    path.join(series, "Summaries", "Book.2 - Summary - 03.01.2027 -- Second.md"),
    "The second, summed up.",
  );
  await expect(note).toContainText("Finished");
  await expect(next).toHaveCount(0);

  // A search's finding opens the log at its turn.
  await page.getByRole("searchbox", { name: "Search all brains" }).fill("Begun");
  await page.getByRole("list", { name: "Found" }).getByRole("button").first().click();
  await expect(note.getByRole("heading", { name: "First" })).toBeVisible();
  await expect(note.getByRole("region", { name: "Turn 1" })).toContainText("Begun.");

  // A note that is no log has no such way of being shown.
  await page.getByRole("searchbox", { name: "Search all brains" }).fill("");
  await tree.getByRole("button", { name: "PROMPT LOGS", exact: true }).click();
  await expect(note.getByRole("button", { name: "Log" })).toHaveCount(0);
  await app.close();
});
