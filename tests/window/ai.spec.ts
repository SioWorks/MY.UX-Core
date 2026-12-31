import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { type ElectronApplication, expect, type Locator, type Page, test } from "@playwright/test";
import { launch, makeHome, settled, sized } from "./launch";
import { addKey, api, CLAUDE, GPT, menu, now, standIn, stood } from "./stand-in";

// THE CHECK: the API at the top, and Correct and Copy at a prompt. A key added, tried, kept locked
// on this computer and nowhere in the home, shown by its ends, removed; a model chosen, and kept
// with the home. A prompt corrected: the text changed at once, the drop seen over it and gone, the
// places underlined, their old words shown, Put mine back; nothing in the file before Save. The
// AIs, the system's lock, the browser and the clipboard are all stood in for: no key here is one,
// nothing leaves the machine.

let root: string;
let home: string;
test.beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "my-ux-ai-"));
  home = path.join(root, "home");
});
test.afterEach(() => rmSync(root, { recursive: true, force: true }));

test("the API: a key added, tried, kept locked on this computer, and a model chosen", async () => {
  const user = path.join(root, "user");
  let { app, page } = await launch(user);
  await standIn(app);
  await makeHome(app, page, home);
  await sized(app, 1280, 820);

  // Between the clock and the look; without a key there is nothing to choose.
  const order = await page
    .locator(".shell-ends > *")
    .evaluateAll((all) => all.map((e) => e.textContent ?? ""));
  expect(order.indexOf("API")).toBe(order.indexOf("Look") - 1);
  await api(page).click();
  const model = () => menu(page).getByRole("combobox", { name: "The model for Correct" });
  await expect(model()).toBeDisabled();
  await expect(model()).toContainText("Add a key first");
  await expect(menu(page)).toContainText("not in your home");

  // A key of another AI, and one its AI does not take: said, and nothing kept.
  await addKey(page, "ChatGPT", CLAUDE);
  await expect(menu(page).getByRole("status")).toHaveText("That's a key for Claude.");
  expect((await stood(app)).asked).toHaveLength(0);
  const field = menu(page).getByRole("textbox", { name: "The key for ChatGPT" });
  expect(await field.getAttribute("type")).toBe("password");
  await field.fill("sk-made-up-wrong");
  await page.keyboard.press("Enter");
  await expect(menu(page).getByRole("status")).toHaveText("ChatGPT doesn't accept this key.");
  await menu(page).getByRole("button", { name: "Get a key from OpenAI" }).click();
  await expect
    .poll(async () => (await stood(app)).opened)
    .toEqual(["https://platform.openai.com/api-keys"]);

  // The right one, and a second AI's: each shown by its ends.
  await field.fill(GPT);
  await menu(page).getByRole("button", { name: "Add", exact: true }).click();
  await expect(menu(page).getByText("Works")).toHaveCount(1);
  await expect(model()).toHaveValue("gpt-6-luna");
  await addKey(page, "Claude", CLAUDE);
  await expect(menu(page).getByText("Works")).toHaveCount(2);
  await expect(menu(page)).toContainText("sk-ant-…4Qx2");
  await expect(menu(page)).not.toContainText(CLAUDE);
  await model().selectOption({ label: "Sonnet 5.6" });
  const mark = () => JSON.parse(readFileSync(path.join(home, "my.ux.json"), "utf8"));
  await expect.poll(() => mark().ai).toEqual({ correct: "claude-sonnet-5-6" });
  await settled(page);
  await page.screenshot({ path: test.info().outputPath(`api-${process.platform}.png`) });

  // On this computer, locked; in the home, nowhere.
  const kept = readFileSync(path.join(user, "keys.json"), "utf8");
  for (const key of [CLAUDE, GPT]) expect(kept).not.toContain(key);
  for (const file of readdirSync(home, { recursive: true, withFileTypes: true }))
    if (file.isFile())
      expect(readFileSync(path.join(file.parentPath, file.name), "utf8")).not.toMatch(/sk-/);

  // At every width the bar's pieces stand beside each other, and the menu inside the window.
  for (const width of [1280, 1008, 860, 640]) {
    await sized(app, width, 700);
    const at = await page.evaluate(() => {
      const box = (e: Element) => e.getBoundingClientRect();
      const across = [...document.querySelectorAll(".shell-name, .shell-tab, .shell-ends > *")]
        .map(box)
        .filter((b) => b.width > 0);
      const menu = box(document.querySelector(".shell-pour") as Element);
      return {
        over: across.filter((b, i) => i > 0 && b.left < (across[i - 1]?.right ?? 0) - 1).length,
        out: across.filter((b) => b.right > innerWidth).length,
        menu: menu.left >= 0 && menu.right <= innerWidth && menu.bottom <= innerHeight,
      };
    });
    expect(at, `${width} wide`).toEqual({ over: 0, out: 0, menu: true });
  }
  await sized(app, 1280, 820);

  // Esc closes it, a press outside too.
  await page.keyboard.press("Escape");
  await expect(menu(page)).toHaveCount(0);
  await api(page).click();
  await page.getByRole("heading", { level: 1 }).click({ position: { x: 8, y: 8 } });
  await expect(menu(page)).toHaveCount(0);
  await app.close();

  // Started again: the keys and the choice stand. Its key removed, the next AI's model is asked.
  ({ app, page } = await launch(user));
  await standIn(app);
  await api(page).click();
  await expect(model()).toHaveValue("claude-sonnet-5-6");
  await menu(page).getByRole("button", { name: "Remove the key for Claude" }).click();
  await expect(menu(page).getByRole("button", { name: "Add a key for Claude" })).toBeVisible();
  await expect(model()).toHaveValue("gpt-6-luna");
  await app.close();
});

const WAS =
  "i think a cheap model is more then enough for that. On the right side next to the clock we cann add the the key, and it checks the gramar.";
const IS =
  "I think a cheap model is more than enough for that. On the right side, next to the clock we can add the key, and it checks the grammar.";

/** A home with the module added and one log, its first turn answered. */
async function withLog(app: ElectronApplication, page: Page): Promise<string> {
  await makeHome(app, page, home);
  const folder = path.join(home, "brains", "Sessions", "Garden", "Prompt Logs");
  mkdirSync(folder, { recursive: true });
  const file = path.join(folder, "G.1 - Prompt Log - 01.12.2026 -- The beds.md");
  const slot = (n: number, p = "", a = "") => `## Prompt ${n}:\n${p}\n\n### Answer ${n}:\n${a}\n`;
  writeFileSync(
    file,
    `---\nsession: G.1\ndate: 01.12.2026\ntitle: The beds\nmodel: An AI\n---\n\n${[
      slot(1, "Where do the **beans** go?", "Along the wall."),
      slot(2),
      slot(3),
    ].join("\n")}`,
  );
  const mark = path.join(home, "my.ux.json");
  writeFileSync(
    mark,
    JSON.stringify({ ...JSON.parse(readFileSync(mark, "utf8")), added: ["logs"] }),
  );
  await page.reload();
  await page
    .getByRole("article", { name: "Session logs" })
    .getByRole("button", { name: /The beds/ })
    .click();
  return file;
}
/** The clipboard, answered by the check: what is copied is kept on the page. */
const answerClipboard = (page: Page) =>
  page.evaluate(() => {
    Object.defineProperty(navigator.clipboard, "writeText", {
      value: async (text: string) => Object.assign(window, { copied: text }),
    });
  });
const copied = (page: Page) =>
  page.evaluate(() => (window as unknown as { copied?: string }).copied);

test("Correct: the drop, the places marked, Put mine back; Copy", async () => {
  const { app, page } = await launch(path.join(root, "user"));
  await standIn(app);
  const file = await withLog(app, page);
  await sized(app, 1280, 820);
  await answerClipboard(page);
  const note = page.getByRole("region", { name: "Note" });
  const turn = note.getByRole("region", { name: "Turn 2" });
  const prompt = turn.getByRole("textbox", { name: `Prompt ${2}` });
  const correct = turn.getByRole("button", { name: /^(Correct|Reading|Correcting)$/ });
  const stage = turn.locator(".mx-stage");

  // Every prompt can be copied, as it was written; only the one being written is corrected.
  const first = note.getByRole("region", { name: "Turn 1" });
  await expect(first.getByRole("button", { name: "Correct" })).toHaveCount(0);
  await first.getByRole("button", { name: "Copy" }).click();
  await expect(first.getByRole("button", { name: "Copied" })).toBeVisible();
  expect(await copied(page)).toBe("Where do the **beans** go?");
  await expect(first.getByRole("button", { name: "Copy", exact: true })).toBeVisible();

  // Nothing written, nothing to press; without a key the API opens.
  await expect(correct).toBeDisabled();
  await prompt.fill(WAS);
  await correct.click();
  await expect(menu(page)).toBeVisible();
  await addKey(page, "Claude", CLAUDE);
  await expect(menu(page).getByText("Works")).toBeVisible();
  await page.keyboard.press("Escape");

  // Read, then corrected: the words stand at once, the drop is drawn over them, and goes.
  const saved = readFileSync(file, "utf8");
  await now(app, { wait: 900 });
  await correct.click();
  await expect(correct).toHaveText("Reading");
  await page.waitForTimeout(400);
  await page.screenshot({ path: test.info().outputPath(`reading-${process.platform}.png`) });
  await expect(stage).toBeVisible();
  await expect(prompt).toHaveValue(IS);
  await expect(correct).toHaveText("Correcting");
  for (const [i, wait] of [400, 300, 300].entries()) {
    await page.waitForTimeout(wait);
    await page.screenshot({ path: test.info().outputPath(`drop-${i}-${process.platform}.png`) });
  }
  await expect(stage).toHaveCount(0);
  await expect(correct).toHaveText("Correct");
  await expect(turn).toContainText("6 corrected");
  expect((await stood(app)).asked.at(-1)).toMatchObject({ model: "claude-haiku-5-5", text: WAS });

  // The marks lie word for word under the field.
  const marks = turn.locator(".mx-marks mark");
  await expect(marks).toHaveText(["I", "than", ",", "can", "the", "grammar"]);
  // what can be done stands within the box's width
  const right = async (of: Locator) => {
    const b = await of.boundingBox();
    return b ? b.x + b.width : Number.NaN;
  };
  const back = turn.getByRole("button", { name: "Put mine back" });
  expect(await right(back)).toBeLessThanOrEqual((await right(turn.locator(".mx-writing"))) + 1);
  const [field, under] = await Promise.all([
    prompt.evaluate((e) => e.scrollHeight),
    turn.locator(".mx-marks").evaluate((e) => e.scrollHeight),
  ]);
  expect(Math.abs(field - under)).toBeLessThanOrEqual(2);
  const at = await marks.last().boundingBox();
  if (!at) throw new Error("the mark has no place");
  await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
  await expect(turn.locator(".mx-was")).toHaveText("gramar");
  await page.screenshot({ path: test.info().outputPath(`corrected-${process.platform}.png`) });
  await page.mouse.move(at.x + at.width / 2, at.y + 200);
  await expect(turn.locator(".mx-was")).toHaveCount(0);

  // Nothing in the file before Save. Written on, the marks go along; Put mine back leaves what is new.
  expect(readFileSync(file, "utf8")).toBe(saved);
  await prompt.press("ControlOrMeta+End");
  await page.keyboard.type(" Thanks.");
  await expect(turn).toContainText("6 corrected");
  await turn.getByRole("button", { name: "Copy", exact: true }).click();
  expect(await copied(page)).toBe(`${IS} Thanks.`);
  await turn.getByRole("button", { name: "Put mine back" }).click();
  await expect(prompt).toHaveValue(`${WAS} Thanks.`);
  await expect(turn).not.toContainText("corrected");

  // Corrected once more, a key pressed ends the drop where the text already is; another tab and
  // back, the marks still stand; saved, the file holds the corrected words.
  await now(app, { wait: 0 });
  await correct.click();
  await expect(stage).toBeVisible();
  await prompt.press("End");
  await expect(stage).toHaveCount(0);
  await expect(turn).toContainText("6 corrected");
  const rail = page.getByRole("navigation", { name: "MY.UX" });
  await rail.getByRole("button", { name: /^Deck/ }).click();
  await expect(note).toHaveCount(0);
  await rail.getByRole("button", { name: /^Desk/ }).click();
  await expect(turn).toContainText("6 corrected");
  await prompt.press("ControlOrMeta+s");
  await expect.poll(() => readFileSync(file, "utf8")).toContain(`${IS} Thanks.`);

  // Right already; written on while the AI reads; an AI that says no: said, and nothing changed.
  await correct.click();
  await expect(turn.getByRole("button", { name: "Put mine back" })).toBeVisible();
  await expect(turn).toContainText("6 corrected");
  await prompt.fill("Right already.");
  await correct.click();
  await expect(turn.getByRole("status")).toHaveText("Nothing to correct");
  await now(app, { wait: 700 });
  await prompt.fill("and i went on");
  await correct.click();
  await prompt.press("End");
  await page.keyboard.type(" writing");
  await expect(turn.getByRole("status")).toContainText("You kept writing");
  await expect(prompt).toHaveValue("and i went on writing");
  await now(app, { wait: 0, status: 402 });
  await correct.click();
  await expect(turn.getByRole("status")).toContainText("no credit left");
  await api(page).click();
  await expect(menu(page)).toContainText("No credit");
  await page.keyboard.press("Escape");

  // Motion reduced: the words change, nothing falls.
  await now(app, { status: 200 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await correct.click();
  await expect(prompt).toHaveValue("and I went on writing");
  await expect(stage).toHaveCount(0);
  await expect(turn).toContainText("1 corrected");

  // Saved, and written on elsewhere by another AI while this one reads: its words stay, here and in the file.
  await prompt.fill(WAS);
  await prompt.press("ControlOrMeta+s");
  await expect.poll(() => readFileSync(file, "utf8")).toContain(WAS);
  await now(app, { wait: 3000 });
  await correct.click();
  await expect(correct).toHaveText("Reading");
  const south = "Along the south wall.";
  writeFileSync(file, readFileSync(file, "utf8").replace("Along the wall.", south));
  await expect(first).toContainText(south);
  await expect(correct).toHaveText("Reading");
  await expect(prompt).toHaveValue(IS);
  await expect(first).toContainText(south);
  await prompt.press("ControlOrMeta+s");
  await expect.poll(() => readFileSync(file, "utf8")).toContain(IS);
  expect(readFileSync(file, "utf8")).toContain(south);
  await app.close();
});

test("a new log's first prompt is corrected too", async () => {
  const { app, page } = await launch(path.join(root, "user"));
  await standIn(app);
  await withLog(app, page);
  await sized(app, 1280, 820);
  await api(page).click();
  await addKey(page, "ChatGPT", GPT);
  await expect(menu(page).getByText("Works")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "+ New log" }).click();
  const draft = page.getByRole("region", { name: "New log" });
  const prompt = draft.getByRole("textbox", { name: "First prompt" });
  // longer than the field: the drop is drawn where the person looks
  const long = Array.from({ length: 40 }, () => WAS).join("\n\n");
  await prompt.fill(long);
  await prompt.evaluate((e) => e.scrollTo(0, 300));
  await draft.getByRole("button", { name: "Correct", exact: true }).click();
  await expect(draft.locator(".mx-stage")).toBeVisible();
  await page.waitForTimeout(700);
  await page.screenshot({ path: test.info().outputPath(`draft-${process.platform}.png`) });
  await expect(draft.locator(".mx-stage")).toHaveCount(0);
  await expect(prompt).toHaveValue(Array.from({ length: 40 }, () => IS).join("\n\n"));
  await expect(draft).toContainText("240 corrected");
  expect(await prompt.evaluate((e) => e.scrollTop)).toBe(300);
  const [field, under] = await Promise.all([
    prompt.evaluate((e) => [e.scrollHeight, e.scrollTop]),
    draft.locator(".mx-marks").evaluate((e) => [e.scrollHeight, e.scrollTop]),
  ]);
  expect(under).toEqual(field);
  await page.screenshot({ path: test.info().outputPath(`draft-after-${process.platform}.png`) });
  expect(existsSync(path.join(home, "brains", "Sessions", "Garden", "Summaries"))).toBe(false);
  await app.close();
});
