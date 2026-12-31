import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { launch, settled, sized } from "./launch";

// WHAT CHANGED OUTSIDE, seen as a note is opened: what was added, changed and deleted stands marked
// in it, the first of it in sight, the way from place to place over it; nothing is confirmed, and
// opened again the note is clean. What the person types is never marked, and what comes while the
// note is open is. In a log the new answer is marked, and its turn beside it.

let root: string;
let home: string;
const at = (...names: string[]) => path.join(home, "brains", ...names);
const LONG = Array.from({ length: 40 }, (_, i) => `Paragraph ${i + 1}, as it was.`).join("\n\n");
const NOTE = `# The garden\n\n- Beans along the wall\n- Tomatoes in the old bed\n- Potatoes behind the shed\n\n${LONG}\n`;
const LOG = at.bind(null, "Sessions", "Garden Notes", "Prompt Logs");
const LOG_NAME = "G.N.3 - Prompt Log - 24.03.2027 -- Where the beans go.md";
const slots = (turns: [string, string][], all = 6) =>
  Array.from({ length: all }, (_, i) => {
    const [prompt = "", answer = ""] = turns[i] ?? [];
    return `## Prompt ${i + 1}:\n${prompt && `${prompt}\n`}\n### Answer ${i + 1}:\n${answer && `${answer}\n`}`;
  }).join("\n");
const log = (turns: [string, string][]) =>
  `---\ntags: [log, g.n]\nsession: G.N.3\ndate: 24.03.2027\ntitle: Where the beans go\nmodel: An AI\n---\n\n${slots(turns)}`;
const FIRST: [string, string][] = [["Where do the beans go?", "Along the south wall."]];

test.beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "my-ux-changed-"));
  home = path.join(root, "Mine");
  mkdirSync(at("Garden"), { recursive: true });
  mkdirSync(LOG(), { recursive: true });
  mkdirSync(path.join(home, "parts"));
  writeFileSync(at("Garden", "Plan.md"), NOTE);
  writeFileSync(at("Garden", "Water.md"), "Water\n");
  writeFileSync(at("Sessions", "PROMPT LOGS.md"), "# Our rules\n");
  writeFileSync(LOG(LOG_NAME), log(FIRST));
  writeFileSync(
    path.join(home, "my.ux.json"),
    `${JSON.stringify({ format: 1, added: ["logs"], off: ["breaks"] }, null, 2)}\n`,
  );
  mkdirSync(path.join(root, "user"));
  writeFileSync(path.join(root, "user", "computer.json"), JSON.stringify({ home }));
});
test.afterEach(() => rmSync(root, { recursive: true, force: true }));

const start = async () => {
  const run = await launch(path.join(root, "user"));
  await sized(run.app, 1280, 820);
  await run.page
    .getByRole("navigation", { name: "MY.UX" })
    .getByRole("button", { name: /^Desk/ })
    .click();
  return run;
};
const spine = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "Brains" }).getByRole("button", { name, exact: true });
const row = (page: Page, name: string) =>
  page.getByRole("list", { name: "The brain Garden" }).getByRole("button", { name, exact: true });
const note = (page: Page) => page.getByRole("textbox", { name: "The note" });
const bar = (page: Page) => page.getByRole("region", { name: "Changed outside" });
/** The words that are gone: drawn by the style, not written into the page. */
const gone = (page: Page) =>
  page
    .locator(".desk-editor del[data-read]")
    .evaluateAll((all) => all.map((d) => (d as HTMLElement).dataset.read));

test("a note opened after a change: marked where and what, clean when opened again", async () => {
  let { app, page } = await start();
  await spine(page, "Garden").click();
  // as it was last seen: nothing is marked, and what is typed and saved is the person's own
  await row(page, "Plan").click();
  await expect(note(page)).toContainText("Paragraph 1, as it was.");
  await expect(bar(page)).toHaveCount(0);
  await note(page).press("ControlOrMeta+End");
  await page.keyboard.type("\nMine.");
  await page.keyboard.press("ControlOrMeta+s");
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await expect(bar(page)).toHaveCount(0);
  await row(page, "Water").click();
  await expect(note(page)).toHaveText("Water");

  // another program changes it: three lines beside each other, and one far below
  await page.waitForTimeout(1200);
  const mine = readFileSync(at("Garden", "Plan.md"), "utf8");
  const now = mine
    .replace(
      "- Tomatoes in the old bed\n- Potatoes behind the shed\n",
      "- Tomatoes in the new bed\n- Lettuce between the rows\n",
    )
    .replace("Paragraph 39, as it was.", "Paragraph 39, as it was.\n\nSomething new.");
  writeFileSync(at("Garden", "Plan.md"), now);
  await expect(row(page, "Plan")).toHaveAttribute("title", /^Changed outside/);
  await row(page, "Plan").click();
  await expect(bar(page)).toContainText("2 lines added");
  await expect(bar(page)).toContainText("1 changed");
  await expect(bar(page)).toContainText("1 deleted");
  await expect(note(page).locator(".cm-changed.changed")).toHaveText("•Tomatoes in the new bed");
  await expect(note(page).locator(".cm-changed.added").first()).toHaveText(
    "•Lettuce between the rows",
  );
  await expect(note(page).locator(".cm-changed-now")).toHaveText("new");
  expect(await gone(page)).toEqual(["old", "Potatoes behind the shed"]);
  // what is gone is drawn over the note, and is none of its words
  await expect(note(page)).not.toContainText("Potatoes");
  expect(readFileSync(at("Garden", "Plan.md"), "utf8")).toBe(now);
  await settled(page);
  await page.screenshot({ path: test.info().outputPath(`changed-${process.platform}.png`) });

  // from place to place: before the first stands the last, far below
  const added = note(page).locator(".cm-changed.added", { hasText: "Something new." });
  await page.getByRole("button", { name: "The change before" }).click();
  await expect(added).toBeInViewport();
  await page.getByRole("button", { name: "The next change" }).click();
  await expect(note(page).locator(".cm-changed.changed")).toBeInViewport();

  // typed into meanwhile and saved: the marks stand, and the typing has none
  await note(page).press("ControlOrMeta+Home");
  await page.keyboard.press("End");
  await page.keyboard.type(", mine");
  await page.keyboard.press("ControlOrMeta+s");
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await expect(note(page).locator(".cm-changed.changed")).toHaveText("•Tomatoes in the new bed");
  await expect(note(page).locator(".cm-changed", { hasText: "mine" })).toHaveCount(0);

  // another place in the bar and back, it is still open, and marked; another note and back, it is clean
  const place = (name: RegExp) =>
    page.getByRole("navigation", { name: "MY.UX" }).getByRole("button", { name });
  await place(/^Deck/).click();
  await place(/^Desk/).click();
  await expect(bar(page)).toBeVisible();
  await row(page, "Water").click();
  await expect(note(page)).toHaveText("Water");
  await row(page, "Plan").click();
  await expect(note(page)).toContainText("The garden, mine");
  await expect(bar(page)).toHaveCount(0);
  await expect(page.locator(".cm-changed")).toHaveCount(0);

  // changed while MY.UX is closed: seen at the next start all the same
  await app.close();
  writeFileSync(at("Garden", "Water.md"), "Water in the evening\n");
  ({ app, page } = await start());
  await row(page, "Water").click();
  await expect(bar(page)).toContainText("1 line changed");
  // away with it before its time
  await page.getByRole("button", { name: "Hide the marks" }).click();
  await expect(bar(page)).toHaveCount(0);
  await expect(page.locator(".cm-changed")).toHaveCount(0);
  await app.close();
});

// in a window as low as on GitHub's Mac the line written in stands at the lower edge, and the bar that comes takes that edge away
for (const high of [820, 700])
  test(`what comes while one writes: the cursor stays in its words, and the line where it was on the screen, ${high} high`, async () => {
    const { app, page } = await start();
    await sized(app, 1280, high);
    await spine(page, "Garden").click();
    await row(page, "Plan").click();
    const line = note(page).locator(".cm-line", { hasText: "Paragraph 30, as it was." });
    await note(page).hover();
    await expect(async () => {
      await page.mouse.wheel(0, 200);
      await expect(line).toBeInViewport({ timeout: 100 });
    }).toPass();
    await line.click();
    await page.keyboard.press("End");
    await settled(page);
    const height = async () => (await line.boundingBox())?.y ?? Number.NaN;
    const stood = await height();
    /** To the pixel: a screen that knows no half ones rounds. */
    const stays = async () => {
      await settled(page);
      expect(Math.abs((await height()) - stood)).toBeLessThanOrEqual(1);
      await expect(line).toBeInViewport();
    };
    let now = NOTE.replace("# The garden\n", "# The garden\n\nWritten by an AI.\n").replace(
      "Paragraph 39, as it was.",
      "Paragraph 39, by an AI.",
    );
    writeFileSync(at("Garden", "Plan.md"), now);
    await expect(bar(page)).toContainText("2 lines added");
    await stays();
    // once more, with the bar over the note standing there already
    now = now.replace("Written by an AI.\n", "Written by an AI.\n\nAnd more by it.\n");
    writeFileSync(at("Garden", "Plan.md"), now);
    await expect(bar(page)).toContainText("3 lines added");
    await stays();
    await page.keyboard.type(" Mine.");
    await page.keyboard.press("ControlOrMeta+s");
    await expect(page.getByText("Saved", { exact: true })).toBeVisible();
    expect(readFileSync(at("Garden", "Plan.md"), "utf8")).toBe(
      now.replace("Paragraph 30, as it was.", "Paragraph 30, as it was. Mine."),
    );
    // the bar away again
    await page.getByRole("button", { name: "Hide the marks" }).click();
    await expect(bar(page)).toHaveCount(0);
    await stays();
    await app.close();
  });

test("what nobody looked at stays to be told: another note opened first, and a link mended in it", async () => {
  let { app, page } = await start();
  await spine(page, "Garden").click();
  await row(page, "Water").click();
  await expect(note(page)).toHaveText("Water");
  await row(page, "Plan").click();
  await expect(note(page)).toContainText("Paragraph 1, as it was.");
  await app.close();
  writeFileSync(at("Garden", "Plan.md"), `${NOTE}\nFrom outside.\n`);
  writeFileSync(at("Garden", "Water.md"), "Water\n\nFrom outside.\n");

  // Plan was open last; from the deck the other one is pressed, and Plan still says what changed in it.
  ({ app, page } = await launch(path.join(root, "user")));
  await sized(app, 1280, 820);
  await page
    .getByRole("article", { name: "Desk" })
    .getByRole("button", { name: /^Water/ })
    .click();
  await expect(bar(page)).toContainText("1 line added");
  await row(page, "Plan").click();
  await expect(note(page)).toContainText("The garden");
  await expect(bar(page)).toContainText("1 line added");

  // Changed outside, and then a link mended in it: accepted from another note, the dot stays until it is opened.
  writeFileSync(at("Garden", "Herbs.md"), "Basil.\n");
  for (const name of ["Links", "More"]) {
    writeFileSync(at("Garden", `${name}.md`), "To the [herbs](Herbs.md).\n");
    await row(page, name).click();
    await expect(note(page)).toContainText("To the herbs.");
  }
  await page.waitForTimeout(1200);
  writeFileSync(at("Garden", "Links.md"), "To the [herbs](Herbs.md).\n\nFrom outside.\n");
  await expect(row(page, "Links")).toHaveAttribute("title", /^Changed outside/);
  await row(page, "Herbs").press("F2");
  await page.getByRole("textbox", { name: "New name for Herbs" }).fill("Basil");
  await page.keyboard.press("Enter");
  await expect(row(page, "Links")).toHaveAttribute("title", /^MY\.UX changed/);
  await page.getByRole("button", { name: "Accept all 2 files" }).click();
  await expect(page.getByRole("region", { name: "Written by MY.UX" })).toHaveCount(0);
  await expect(row(page, "Links")).toHaveAttribute("title", /^Changed outside/);
  await expect(row(page, "More")).not.toHaveAttribute("title");
  await app.close();
});

test("what comes while the note is open is marked too; a note made outside says so", async () => {
  const { app, page } = await start();
  await spine(page, "Garden").click();
  await row(page, "Water").click();
  await expect(note(page)).toHaveText("Water");
  writeFileSync(at("Garden", "Water.md"), "Water\n\nNever at noon.\n");
  await expect(bar(page)).toContainText("1 line added");
  writeFileSync(at("Garden", "Water.md"), "Water\n\nNever at noon.\n\nThe well is dry.\n");
  await expect(bar(page)).toContainText("2 lines added");
  await expect(note(page).locator(".cm-changed.added")).toHaveText([
    "Never at noon.",
    "The well is dry.",
  ]);

  writeFileSync(at("Garden", "Herbs.md"), "# Herbs\n\nBasil.\n");
  await row(page, "Herbs").click();
  await expect(bar(page)).toHaveText("Created outside");
  await expect(page.locator(".cm-changed")).toHaveCount(0);

  // renamed in MY.UX, the link mended in another note is MY.UX's own mark, and no change from outside
  writeFileSync(at("Garden", "Links.md"), "To the [herbs](Herbs.md).\n");
  await row(page, "Links").click();
  await expect(bar(page)).toHaveText("Created outside");
  await row(page, "Herbs").click();
  await row(page, "Herbs").press("F2");
  await page.getByRole("textbox", { name: "New name for Herbs" }).fill("Basil");
  await page.keyboard.press("Enter");
  await row(page, "Links").click();
  await expect(page.getByRole("region", { name: "Written by MY.UX" })).toBeVisible();
  await expect(bar(page)).toHaveCount(0);
  await row(page, "Basil").click();
  await expect(note(page)).toContainText("Basil.");
  await expect(bar(page)).toHaveCount(0);
  await app.close();
});

test("a log: the new answer marked whole, its turn beside it, and the log opened there", async () => {
  const { app, page } = await start();
  await spine(page, "Garden").click();
  await row(page, "Water").click();
  await expect(note(page)).toHaveText("Water");
  const answer = `Into the new bed.\n\n${"The old one is tired. ".repeat(30)}`;
  writeFileSync(
    LOG(LOG_NAME),
    log([...FIRST, ["And the tomatoes?", answer], ["What stands beside them?", "Basil."]]),
  );
  await spine(page, "Sessions").click();
  await page
    .getByRole("region", { name: "Logs" })
    .getByRole("button", { name: /Where the beans go/ })
    .click();
  await expect(bar(page)).toContainText("2 prompts added");
  await expect(bar(page)).toContainText("2 answers added");
  const turn = (n: number) => page.getByRole("region", { name: `Turn ${n}`, exact: true });
  await expect(turn(2).locator(".logs-answer")).toHaveClass(/marked added/);
  await expect(turn(2).locator(".logs-changed")).toHaveText(["new", "new"]);
  await expect(turn(1).locator(".logs-changed")).toHaveCount(0);
  await expect(turn(1).locator(".logs-answer")).not.toHaveClass(/marked/);
  await expect(turn(2)).toBeInViewport();
  const turns = page.getByRole("region", { name: "Turns" });
  await expect(turns.locator(".logs-ix-changed")).toHaveCount(2);
  await settled(page);
  await page.screenshot({ path: test.info().outputPath(`changed-log-${process.platform}.png`) });

  // the same in Live, line by line
  await page.getByRole("button", { name: "Live", exact: true }).click();
  await expect(note(page).locator(".cm-changed.added").first()).toBeVisible();
  await expect(bar(page)).toContainText("lines added");

  // opened again, nothing is new
  await spine(page, "Garden").click();
  await row(page, "Water").click();
  await spine(page, "Sessions").click();
  await page
    .getByRole("region", { name: "Logs" })
    .getByRole("button", { name: /Where the beans go/ })
    .click();
  await expect(turn(2)).toBeVisible();
  await expect(bar(page)).toHaveCount(0);
  await expect(page.locator(".logs-changed, .logs-ix-changed")).toHaveCount(0);
  await app.close();
});
