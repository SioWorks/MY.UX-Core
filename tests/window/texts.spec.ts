import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { type ElectronApplication, expect, type Locator, type Page, test } from "@playwright/test";
import { launch, settled, sized } from "./launch";
import { addKey, api, menu as apiMenu, CLAUDE, now, standIn, stood } from "./stand-in";

// A RIGHT-CLICK ON A TEXT: Copy, Paste and Correct where one writes, Copy where one only reads; on
// what is chosen, or on the paragraph under the pointer. The AI, the clipboard and the lock are
// stood in for: nothing of the person's is read or written.

test.use({ actionTimeout: 9000 });

const NOTE =
  "# The wall\n\ni think the the wall is warm, and it checks the gramar.\n\n- Water it\n\nMore then enough for that.\n";

let root: string;
let home: string;
let file: string;
test.beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "my-ux-texts-"));
  home = path.join(root, "Mine");
  file = path.join(home, "brains", "Garden", "Wall.md");
  const logs = path.join(home, "brains", "Sessions", "Garden", "Prompt Logs");
  for (const folder of [
    path.dirname(file),
    logs,
    path.join(home, "parts"),
    path.join(root, "user"),
  ])
    mkdirSync(folder, { recursive: true });
  writeFileSync(file, NOTE);
  writeFileSync(
    path.join(logs, "G.1 - Prompt Log - 01.12.2026 -- The beds.md"),
    `---\nsession: G.1\ndate: 01.12.2026\ntitle: The beds\nmodel: An AI\n---\n\n## Prompt ${1}:\nWhere do the **beans** go?\n\n### Answer ${1}:\nAlong the wall.\n\nThey need a frame.\n\n## Prompt ${2}:\n\n### Answer ${2}:\n`,
  );
  writeFileSync(path.join(home, "AGENTS.md"), "# AGENTS.md\n");
  writeFileSync(path.join(home, "my.ux.json"), JSON.stringify({ format: 1, added: ["logs"] }));
  writeFileSync(path.join(root, "user", "computer.json"), JSON.stringify({ home }));
});
test.afterEach(() => rmSync(root, { recursive: true, force: true }));

/** The clipboard, on both sides: what the window copies is kept on its page, what the engine reads is said here. */
async function clipboardSays(app: ElectronApplication, page: Page, words: string): Promise<void> {
  await app.evaluate(({ clipboard }, said) => {
    clipboard.readText = (async () => said) as unknown as typeof clipboard.readText;
  }, words);
  await page.evaluate(() => {
    Object.defineProperty(navigator.clipboard, "writeText", {
      configurable: true,
      value: async (text: string) => Object.assign(window, { copied: text }),
    });
  });
}
const copied = (page: Page) =>
  page.evaluate(() => (window as unknown as { copied?: string }).copied);

async function start() {
  const { app, page } = await launch(path.join(root, "user"));
  await standIn(app);
  // the page has asked by now whether this computer can lock a key, and where Linux has no keyring
  // it was told no: loaded anew, it asks the one that stands in
  await page.reload();
  await clipboardSays(app, page, "from elsewhere");
  await sized(app, 1280, 820);
  await page
    .getByRole("navigation", { name: "MY.UX" })
    .getByRole("button", { name: /^Desk/ })
    .click();
  return { app, page };
}
async function openWall(page: Page): Promise<Locator> {
  await page
    .getByRole("navigation", { name: "Brains" })
    .getByRole("button", { name: "Garden", exact: true })
    .click();
  await page.getByRole("button", { name: "Wall", exact: true }).click();
  const note = page.getByRole("textbox", { name: "The note" });
  await expect(note).toContainText("Water it");
  await settled(page);
  return note;
}
const menu = (page: Page) => page.getByRole("menu", { name: "Actions for this text" });
const items = (page: Page) => menu(page).getByRole("menuitem").allInnerTexts();
const names = async (page: Page) => (await items(page)).map((i) => i.split("\n")[0]);
const press = (page: Page, name: RegExp) => menu(page).getByRole("menuitem", { name }).click();
const lineOf = (note: Locator, words: string) => note.locator(".cm-line", { hasText: words });
/** A right-click in a line, so far from its left. */
const ask = (line: Locator, x = 60) => line.click({ button: "right", position: { x, y: 9 } });
const key = async (page: Page) => {
  await api(page).click();
  await addKey(page, "Claude", CLAUDE);
  await expect(apiMenu(page).getByText("Works")).toBeVisible();
  await page.keyboard.press("Escape");
};

test("in a note: the paragraph lit, or what is chosen; copied, and pasted where the pointer is", async () => {
  const { app, page } = await start();
  const note = await openWall(page);

  // Nothing chosen: the paragraph under the pointer lies in light, and is what is copied.
  await ask(lineOf(note, "gramar"));
  expect(await names(page)).toEqual(["Copy", "Paste", "Correct"]);
  await expect(menu(page)).toContainText("needs a key");
  const light = page.locator(".mx-meant");
  await expect(light).toHaveCount(1);
  const [lit, line] = [await light.boundingBox(), await lineOf(note, "gramar").boundingBox()];
  expect(Math.abs((lit?.y ?? 0) - (line?.y ?? 99))).toBeLessThan(8);
  await page.screenshot({ path: test.info().outputPath("paragraph.png") });
  await press(page, /^Copy/);
  await expect(light).toHaveClass(/done/);
  await expect(menu(page)).toHaveCount(0);
  await expect(light).toHaveCount(0);
  expect(await copied(page)).toBe("i think the the wall is warm, and it checks the gramar.");

  // An empty line holds nothing to copy or correct; pasted into, it holds what the clipboard held.
  await ask(note.locator(".cm-line").nth(3), 4);
  await expect(menu(page).getByRole("menuitem", { name: /^Copy/ })).toBeDisabled();
  await expect(menu(page).getByRole("menuitem", { name: /^Correct/ })).toBeDisabled();
  await press(page, /^Paste/);
  await expect(note.locator(".cm-line").nth(3)).toHaveText("from elsewhere");
  await expect(note).toBeFocused();
  expect(readFileSync(file, "utf8")).toBe(NOTE);
  await page.keyboard.press("ControlOrMeta+z");
  await expect(note).not.toContainText("from elsewhere");

  // Chosen words are what is meant, and stay chosen; pasted over, they are gone.
  await lineOf(note, "Water it").dblclick({ position: { x: 34, y: 9 } });
  const chosen = () => page.evaluate(() => getSelection()?.toString());
  const word = await chosen();
  expect(word).toMatch(/^(Water|it)$/);
  await ask(lineOf(note, "Water it"), 34);
  await expect(light).toHaveCount(0);
  expect(await chosen()).toBe(word);
  // with the keys: down to Copy, and Enter
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect.poll(() => copied(page)).toBe(word);
  await expect(menu(page)).toHaveCount(0);
  await ask(lineOf(note, "Water it"), 34);
  await press(page, /^Paste/);
  await expect(lineOf(note, "from elsewhere")).toHaveCount(1);
  await page.keyboard.press("ControlOrMeta+z");

  // Words chosen with the keys, and the key for the menu: those words are meant, not what was chosen
  // before. The check has no such key; what it sends is what the browser sends then.
  const enough = lineOf(note, "More then");
  await enough.click();
  await page.keyboard.press("Home");
  for (let i = 0; i < 5; i++) await page.keyboard.press("Shift+ArrowRight");
  const box = await enough.boundingBox();
  // Playwright's own `dispatchEvent` knows no place for this one
  await enough.evaluate(
    (line, at) =>
      line.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, ...at })),
    { clientX: (box?.x ?? 0) + 12, clientY: (box?.y ?? 0) + 9 },
  );
  await press(page, /^Copy/);
  await expect.poll(() => copied(page)).toBe("More ");
  await expect(menu(page)).toHaveCount(0);

  // Esc, a press beside it and any other key close it; the key still does its work.
  await ask(lineOf(note, "More then"));
  await page.keyboard.press("Escape");
  await expect(menu(page)).toHaveCount(0);
  await ask(lineOf(note, "More then"));
  await page.getByRole("heading", { level: 2 }).first().click();
  await expect(menu(page)).toHaveCount(0);
  await ask(lineOf(note, "More then"), 2);
  await page.keyboard.type("Oh. ");
  await expect(menu(page)).toHaveCount(0);
  await expect(lineOf(note, "More then")).toContainText("Oh.");
  await app.close();
});

test("Correct in a note: only the paragraph is sent, the words stand, one's own come back", async () => {
  const { app, page } = await start();
  const note = await openWall(page);
  const foot = page.locator(".desk-foot");

  // Without a key the API opens.
  await ask(lineOf(note, "gramar"));
  await press(page, /^Correct/);
  await expect(apiMenu(page)).toBeVisible();
  await addKey(page, "Claude", CLAUDE);
  await expect(apiMenu(page).getByText("Works")).toBeVisible();
  await page.keyboard.press("Escape");

  await now(app, { wait: 700 });
  await ask(lineOf(note, "gramar"));
  await expect(menu(page)).toContainText("Claude · Haiku 5.5");
  await press(page, /^Correct/);
  await expect(foot).toContainText("Reading");
  await expect(note.locator(".cm-reading")).toHaveText(
    "i think the the wall is warm, and it checks the gramar.",
  );
  await expect(lineOf(note, "I think the wall is warm, and it checks the grammar.")).toHaveCount(1);
  expect((await stood(app)).asked.at(-1)?.text).toBe(
    "i think the the wall is warm, and it checks the gramar.",
  );
  await expect(foot).toContainText("3 corrected");
  await expect(foot).toContainText("Not saved");
  await page.screenshot({ path: test.info().outputPath("drop.png") });
  // the drop ends by itself, and the note's text was never more than its words
  await expect(note.locator(".cm-fell")).toHaveCount(0);
  await expect(note.locator(".arrives")).toHaveCount(0);
  const marks = note.locator(".cm-corrected");
  await expect(marks).toHaveCount(3);
  await expect(marks.last()).toHaveAttribute("data-was", "gramar");
  await marks.last().hover();
  expect(await marks.last().evaluate((m) => getComputedStyle(m, "::after").content)).toBe(
    '"gramar"',
  );
  await page.screenshot({ path: test.info().outputPath("corrected.png") });
  expect(readFileSync(file, "utf8")).toBe(NOTE);

  // A second place, chosen words only; written on elsewhere, the marks go along.
  await now(app, { wait: 0 });
  await lineOf(note, "More then").click({ clickCount: 3 });
  await ask(lineOf(note, "More then"), 40);
  await press(page, /^Correct/);
  await expect(foot).toContainText("4 corrected");
  expect((await stood(app)).asked.at(-1)?.text).toContain("More then enough for that.");
  await note
    .locator(".cm-line")
    .first()
    .click({ position: { x: 4, y: 9 } });
  await page.keyboard.type("x");
  await expect(foot).toContainText("4 corrected");

  // Another tab and back: they still stand; Put mine back brings every word back, and what was typed since stays.
  const tab = (name: RegExp) =>
    page.getByRole("navigation", { name: "MY.UX" }).getByRole("button", { name }).click();
  await tab(/^Deck/);
  await tab(/^Desk/);
  await expect(foot).toContainText("4 corrected");
  await foot.getByRole("button", { name: "Put mine back" }).click();
  await expect(marks).toHaveCount(0);
  await expect(foot).not.toContainText("corrected");
  await expect(lineOf(note, "i think the the wall is warm, and it checks the gramar.")).toHaveCount(
    1,
  );
  await expect(note.locator(".cm-line").first()).toHaveText(/x/);

  // One step of undo takes a correction back, and only that.
  await ask(lineOf(note, "gramar"));
  await press(page, /^Correct/);
  await expect(foot).toContainText("3 corrected");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(lineOf(note, "i think the the wall is warm, and it checks the gramar.")).toHaveCount(
    1,
  );
  await expect(marks).toHaveCount(0);

  // Nothing to correct; written into while it is read; no credit: each is said, and nothing changes.
  await ask(lineOf(note, "Water it"));
  await press(page, /^Correct/);
  await expect(foot).toContainText("Nothing to correct");
  await now(app, { wait: 900 });
  await ask(lineOf(note, "gramar"), 60);
  await press(page, /^Correct/);
  await expect(note.locator(".cm-reading")).toHaveCount(1);
  await page.keyboard.type("w");
  await expect(foot).toContainText("You kept writing there, so nothing was changed.");
  // the note away while it is read, and back: nothing reads any more, and nothing was changed
  await now(app, { wait: 900 });
  await ask(lineOf(note, "gramar"), 60);
  await press(page, /^Correct/);
  await expect(foot).toContainText("Reading");
  await page.getByRole("button", { name: "MY.UX's own files" }).click();
  await page.getByRole("button", { name: "README.md", exact: true }).click();
  await expect(note).not.toContainText("gramar");
  await page
    .getByRole("navigation", { name: "Brains" })
    .getByRole("button", { name: "Garden", exact: true })
    .click();
  await expect(note).toContainText("gramar");
  await expect(foot).not.toContainText("Reading");
  await now(app, { wait: 0, status: 402 });
  await ask(lineOf(note, "More then"));
  await press(page, /^Correct/);
  await expect(foot.getByRole("status")).toContainText(/credit/i);
  await expect(marks).toHaveCount(0);
  await app.close();
});

test("a part of a prompt; what was said, only copied; names, the search and a key", async () => {
  const { app, page } = await start();
  await key(page);
  await page
    .getByRole("navigation", { name: "Brains" })
    .getByRole("button", { name: "Sessions", exact: true })
    .click();
  await page
    .getByRole("region", { name: "Logs" })
    .getByRole("button", { name: /The beds/ })
    .click();
  const log = page.getByRole("region", { name: "Note" });
  await expect(log.getByRole("region", { name: "Turn 2" })).toBeVisible();
  await settled(page);

  // What was said stands: an earlier prompt and an answer are copied, as they read.
  await log.getByText("They need a frame.").click({ button: "right" });
  expect(await names(page)).toEqual(["Copy"]);
  await press(page, /^Copy/);
  await expect.poll(() => copied(page)).toBe("They need a frame.");
  await expect(menu(page)).toHaveCount(0);
  await log.getByText("Where do the").click({ button: "right" });
  expect(await names(page)).toEqual(["Copy"]);
  await press(page, /^Copy/);
  await expect.poll(() => copied(page)).toBe("Where do the beans go?");
  // words chosen there are what is meant
  await log.getByText("They need a frame.").dblclick({ position: { x: 14, y: 8 } });
  const word = (await page.evaluate(() => getSelection()?.toString()))?.trim();
  await log.getByText("They need a frame.").click({ button: "right", position: { x: 14, y: 8 } });
  await press(page, /^Copy/);
  await expect.poll(async () => (await copied(page))?.trim()).toBe(word);

  // In the prompt being written, the line under the pointer alone is corrected, and falls as ever.
  const turn = log.getByRole("region", { name: "Turn 2" });
  const prompt = turn.getByRole("textbox", { name: `Prompt ${2}` });
  await prompt.fill("i write the gramar.\nMore then enough, and i know.");
  await prompt.click({ button: "right", position: { x: 60, y: 14 + 25 + 10 } });
  expect(await names(page)).toEqual(["Copy", "Paste", "Correct"]);
  await expect(page.locator(".mx-meant")).toHaveCount(1);
  await page.screenshot({ path: test.info().outputPath("prompt.png") });
  await press(page, /^Correct/);
  await expect(prompt).toHaveValue("i write the gramar.\nMore than enough, and I know.");
  expect((await stood(app)).asked.at(-1)?.text).toBe("More then enough, and i know.");
  await expect(turn).toContainText("2 corrected");
  await prompt.click({ button: "right", position: { x: 60, y: 14 + 8 } });
  await press(page, /^Correct/);
  await expect(prompt).toHaveValue("I write the grammar.\nMore than enough, and I know.");
  await expect(turn).toContainText("4 corrected");
  await turn.getByRole("button", { name: "Put mine back" }).click();
  await expect(prompt).toHaveValue("i write the gramar.\nMore then enough, and i know.");

  // A name being typed is not left by asking: pasted into, it is still being typed.
  const tree = page.getByRole("list", { name: "The brain Sessions" });
  await tree.getByRole("button", { name: "Garden", exact: true }).focus();
  await page.keyboard.press("F2");
  const name = page.getByRole("textbox", { name: "New name for Garden" });
  await name.click({ button: "right" });
  expect(await names(page)).toEqual(["Copy", "Paste"]);
  await press(page, /^Paste/);
  await expect(name).toBeFocused();
  await expect(name).toHaveValue(/from elsewhere/);
  await page.keyboard.press("Escape");
  await expect(name).toHaveCount(0);

  // The search holds a line; a key goes in and never comes out; and its menu stays open meanwhile.
  const search = page.getByRole("searchbox", { name: "Search all brains" });
  await search.click({ button: "right" });
  await press(page, /^Paste/);
  await expect(search).toHaveValue("from elsewhere");
  await search.fill("");
  await api(page).click();
  await apiMenu(page).getByRole("button", { name: "Add a key for ChatGPT" }).click();
  const field = apiMenu(page).getByRole("textbox", { name: "The key for ChatGPT" });
  await field.fill("sk-secret");
  await field.click({ button: "right" });
  expect(await names(page)).toEqual(["Paste"]);
  await field.press("ControlOrMeta+a");
  await field.click({ button: "right" });
  await press(page, /^Paste/);
  await expect(field).toHaveValue(/from elsewhere/);
  await expect(apiMenu(page)).toBeVisible();
  await page.keyboard.press("Escape");

  // A file's row answers with its own actions, a button with none.
  await tree.getByRole("button", { name: "Garden", exact: true }).click({ button: "right" });
  await expect(page.getByRole("menu", { name: "Actions for Garden" })).toBeVisible();
  await expect(menu(page)).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "New note", exact: true }).click({ button: "right" });
  await expect(page.getByRole("menu")).toHaveCount(0);
  await app.close();
});
