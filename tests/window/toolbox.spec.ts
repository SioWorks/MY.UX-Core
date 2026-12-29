import {
  existsSync,
  lstatSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { type ElectronApplication, expect, type Page, test } from "@playwright/test";
import { SKILLS_LINE } from "../../src/shared/skills";
import { madeUpComputer, PLUG_KEY, waterTheBeds } from "../skills/places";
import { launch, makeHome, settled, sized, withClaude } from "./launch";
import { addKey, api, CLAUDE, menu, standIn, stood } from "./stand-in";

// THE CHECK: the toolbox, a module with a tab of its own. Read about and added; a skill made, switched
// on by a shortcut and off again, opened in the Desk; a sentence tried with an AI stood in for; what
// lies on a made-up computer for Claude shown, a plugin of it switched, and no key ever on the page.

let root: string;
let home: string;
test.beforeEach(() => {
  root = realpathSync.native(mkdtempSync(path.join(tmpdir(), "my-ux-toolbox-")));
  home = path.join(root, "home");
});
test.afterEach(() =>
  rmSync(root, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 }),
);

const rail = (page: Page) => page.getByRole("navigation", { name: "MY.UX" });
const tab = (page: Page) => rail(page).getByRole("button", { name: "Toolbox" });
/** What is looked at, beside the shelves; and one shelf, by its name. */
const side = (page: Page) => page.getByRole("complementary", { name: "Looked at" });
const shelf = (page: Page, name: string) =>
  page.locator(".toolbox-shelf-name").filter({ hasText: new RegExp(`^${name}$`) });
const drawer = (page: Page, name: string) => page.getByRole("list", { name: `Skills of ${name}` });
const card = (page: Page) => page.getByRole("article", { name: "water-the-beds" });
const picture = (name: string) => ({
  path: test.info().outputPath(`${name}-${process.platform}.png`),
});

async function toModule(page: Page): Promise<void> {
  await rail(page)
    .getByRole("button", { name: /^Modules/ })
    .click();
  await page
    .getByRole("region", { name: "Modules" })
    .getByRole("button", { name: "Toolbox" })
    .click();
}
const module = (page: Page) => page.getByRole("region", { name: "Toolbox", exact: true });

/** MY.UX with the module added, on the made-up computer. */
async function ready(): Promise<{
  app: ElectronApplication;
  page: Page;
  places: string;
  bin: string;
}> {
  const { places, bin } = madeUpComputer(root);
  const { app, page } = await launch(path.join(root, "user"), { MYUX_PLACES: places });
  await standIn(app);
  await withClaude(app, bin);
  await makeHome(app, page, home);
  await sized(app, 1280, 820);
  return { app, page, places, bin };
}
async function added(page: Page): Promise<void> {
  await toModule(page);
  await module(page).getByRole("button", { name: "+ Add to home" }).click();
  await expect(tab(page)).toBeVisible();
}

test("the module: read about, added, a skill made and switched on, and taken out again", async () => {
  const { app, page, places } = await ready();
  const rules = () => readFileSync(path.join(home, "AGENTS.md"), "utf8");
  const mine = rules();
  const link = path.join(places, ".claude", "skills", "water-the-beds");

  // Until it is added nothing of it shows; what it writes is shown before it is written.
  await expect(tab(page)).toHaveCount(0);
  await toModule(page);
  const adds = module(page).getByRole("region", { name: "What it adds to your home" });
  await expect(adds.getByRole("listitem")).toHaveCount(2);
  await expect(adds).toContainText(SKILLS_LINE);
  expect(existsSync(path.join(home, "skills"))).toBe(false);
  expect(rules()).toBe(mine);
  await settled(page);
  await page.screenshot(picture("module"));
  await module(page).getByRole("button", { name: "+ Add to home" }).click();
  await expect.poll(() => existsSync(path.join(home, "skills"))).toBe(true);
  await expect.poll(rules).toContain(`\n${SKILLS_LINE}\n`);

  // Its name, and when it is for: a new one.
  await tab(page).click();
  await page.getByRole("button", { name: "+ New skill" }).click();
  const form = page.getByRole("form", { name: "New skill" });
  await expect(form.getByRole("button", { name: "Make it" })).toBeDisabled();
  await form.getByRole("textbox", { name: "Its name" }).fill("Water the beds");
  await expect(form).toContainText("water-the-beds");
  await form
    .getByRole("textbox", { name: "When it is for" })
    .fill('Waters the beds. Use it when I say "water the beds".');
  await expect(form).toContainText("11 words, every session");
  await form.getByRole("button", { name: "Make it" }).click();
  await expect(card(page)).toBeVisible();
  const file = path.join(home, "skills", "water-the-beds", "SKILL.md");
  expect(readFileSync(file, "utf8")).toContain(
    "name: water-the-beds\ndescription: Waters the beds.",
  );

  // Made, it is on for no one; written on outside, the page follows.
  await expect(shelf(page, "Mine")).toHaveAttribute("aria-expanded", "true");
  waterTheBeds(home);
  await expect(card(page).locator(".toolbox-step")).toHaveText([
    "Look at the soil",
    "The south wall first",
    "Write it down",
  ]);
  const uses = card(page).getByRole("region", { name: "Uses" });
  for (const name of ["BEDS.md", "rain.mjs", "Plan.md", "node"])
    await expect(uses.getByText(name, { exact: true })).toBeVisible();

  // On: one shortcut where Claude looks, leading to the skill; off, and it is gone, the skill not.
  const onFor = card(page).getByRole("switch", { name: "water-the-beds, on for Claude" });
  await expect(onFor).not.toBeChecked();
  await onFor.click();
  await expect(onFor).toBeChecked();
  expect(lstatSync(link).isSymbolicLink()).toBe(true);
  expect(realpathSync.native(link)).toBe(realpathSync.native(path.dirname(file)));
  await expect(card(page)).toContainText("~/.claude/skills/water-the-beds");
  await settled(page);
  await page.screenshot(picture("skill"));
  // in the drawer of one's own the same switch, on the line that says what the skill can reach
  const row = drawer(page, "Mine").getByRole("listitem");
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("node");
  await expect(row.getByRole("switch")).toBeChecked();
  await row.getByRole("switch").click();
  await expect(onFor).not.toBeChecked();
  expect(existsSync(link)).toBe(false);
  expect(existsSync(file)).toBe(true);

  // Pressed, the shelf is looked at as a whole; once more, and nothing is.
  await shelf(page, "Mine").click();
  await expect(side(page)).toContainText("1 skill of your own, none of them switched on.");
  await shelf(page, "Mine").click();
  await expect(side(page)).toContainText("Before your first word");
  await expect(drawer(page, "Mine")).toHaveCount(0);

  // Opened in the Desk, a file like any other: nothing of it called made outside, its front no heading.
  await page.getByRole("button", { name: "water-the-beds" }).last().click();
  await card(page).getByRole("button", { name: "Open in the Desk" }).click();
  await expect(page.locator(".desk-editor .cm-md-front")).toHaveCount(4);
  await expect(page.getByText("skills/water-the-beds/SKILL.md")).toBeVisible();

  // Switched on and the module taken out: what it added stays, and so does the switch.
  await tab(page).click();
  await onFor.click();
  await expect(onFor).toBeChecked();
  await toModule(page);
  await module(page).getByRole("button", { name: "Take it out" }).click();
  await expect(tab(page)).toHaveCount(0);
  expect(rules()).toContain(SKILLS_LINE);
  expect(realpathSync.native(link)).toBe(realpathSync.native(path.dirname(file)));
  await app.close();
});

test("a sentence tried: the skill it opens, or none, asked of the person's own AI", async () => {
  const { app, page } = await ready();
  waterTheBeds(home);
  await added(page);
  await tab(page).click();
  const say = page.getByRole("textbox", { name: "What would you say?" });

  // Without a key the API opens, where one is added, and nothing is sent.
  await page.getByRole("button", { name: "water the beds", exact: true }).click();
  await expect(menu(page)).toBeVisible();
  expect((await stood(app)).asked).toHaveLength(0);
  await addKey(page, "Claude", CLAUDE);
  await expect(
    menu(page).getByRole("combobox", { name: "The model for Try a sentence" }),
  ).toBeEnabled();
  await api(page).click();
  await expect(menu(page)).toHaveCount(0);

  // The sentence and every line are sent, no more; the skill named is opened.
  await say.fill("Push it.");
  await page.getByRole("button", { name: "Which one opens?" }).click();
  await expect(side(page)).toContainText("The AI goes by your rules alone.");
  await say.fill("It is dry, water everything.");
  await page.keyboard.press("Enter");
  await expect(card(page)).toBeVisible();
  const sent = (await stood(app)).asked.at(-1)?.text ?? "";
  expect(sent).toContain("1. water-the-beds: Waters the beds, the dry ones first.");
  expect(sent).toContain("sharpen: Sharpens it.");
  expect(sent).toContain("<sentence>\nIt is dry, water everything.\n</sentence>");
  expect(sent).not.toContain("Look at the soil");
  await expect(shelf(page, "Mine")).toHaveAttribute("aria-expanded", "true");
  expect(sent).not.toContain(PLUG_KEY);
  await app.close();
});

test("what is there beside one's own: a plugin switched by Claude's own program, plugs by name, the account's led to", async () => {
  const { app, page, bin } = await ready();
  await added(page);
  await tab(page).click();
  const plugins = () => JSON.parse(readFileSync(path.join(bin, "plugins.json"), "utf8"));

  // Each on its shelf, the loose plugs beside the plugins; before a word was said, how much is read.
  await expect(page.locator(".toolbox-shelf-title")).toHaveText([
    "Mine",
    "Plugs",
    "Garden tools",
    "Claude app",
    "Seeds",
    "Connectors",
  ]);
  await expect(side(page)).toContainText("Of 4 skills 1 was ever opened.");
  await expect(side(page)).toContainText("Of 6 plugs 3 are set up.");
  // from the plugin's plug to the connector that leads to the same place
  await expect(page.locator(".toolbox-wires > path")).toHaveCount(1);
  await settled(page);
  await page.screenshot(picture("shelves"));

  // A plugin opened like a drawer: each skill, and on its line what it can reach; and all of it in words.
  await shelf(page, "Garden tools").click();
  await expect(side(page)).toContainText(
    "It brought 2 skills and 3 plugs. It runs 1 program by itself.",
  );
  await expect(side(page)).toContainText(
    "1 of the skills could use its plugs. 2 of the 3 are not set up.",
  );
  await expect(side(page)).toContainText("leads to the same place as your connector Mail");
  await expect(side(page)).toContainText("One of its skills was ever opened.");
  const lines = drawer(page, "Garden tools").getByRole("listitem");
  await expect(lines.nth(0)).toContainText("sharpen");
  await expect(lines.nth(0).locator('.toolbox-chip[data-state="missing"]')).toHaveText([
    "shed",
    "paper",
  ]);
  await expect(lines.nth(1)).toContainText("oil");
  await expect(lines.nth(2)).toContainText("named by none of them");
  await expect(lines.nth(2).locator(".toolbox-chip")).toHaveText(["post"]);
  await settled(page);
  await page.screenshot(picture("drawer"));

  // Switched by Claude's own program.
  const on = page.getByRole("switch", { name: "Garden tools, on for Claude" });
  await expect(on).toBeChecked();
  await on.click();
  await expect(on).not.toBeChecked();
  expect(plugins()[0].enabled).toBe(false);
  await expect(side(page)).toContainText("It is off: an AI reads nothing of it.");
  await on.click();
  await expect(on).toBeChecked();
  await lines.nth(1).getByRole("button", { name: "oil" }).click();
  await expect(page.getByRole("article", { name: "oil" })).toContainText("came with Garden tools");
  await expect(page.getByRole("article", { name: "oil" })).toContainText("opened 3 times");

  // Of the account nothing is switched here: its page is opened in the browser.
  await shelf(page, "Seeds").click();
  await expect(page.getByRole("switch")).toHaveCount(0);
  await page.getByRole("button", { name: "switched in Claude" }).click();
  await expect
    .poll(async () => (await stood(app)).opened)
    .toEqual(["https://claude.ai/customize/connectors"]);
  await shelf(page, "Plugs").click();
  await expect(side(page)).toContainText("2 plugs set up for Claude on this computer");
  await settled(page);
  expect(await page.content()).not.toContain(PLUG_KEY);
  // nothing was written where Claude keeps its own
  expect(readdirSync(path.join(root, "places", ".claude"))).toEqual(["mcp-needs-auth-cache.json"]);

  await app.close();
});

test("on the deck: the load by its weight, a plugin alone, and one's own with their switches", async () => {
  const { app, page, places } = await ready();
  waterTheBeds(home);
  await added(page);
  const link = path.join(places, ".claude", "skills", "water-the-beds");
  const mark = path.join(home, "my.ux.json");
  const kept = JSON.parse(readFileSync(mark, "utf8"));
  const deck = [
    { part: "toolbox", size: "l" },
    { part: "toolbox", of: "mine", size: "s" },
    { part: "toolbox", of: "Garden tools", size: "s" },
    { part: "toolbox", of: "Seeds", size: "m" },
  ];
  writeFileSync(mark, JSON.stringify({ ...kept, deck }));
  await page.reload();
  const tiles = page.locator(".toolbox-tile");
  await expect(tiles).toHaveCount(4);
  const [whole, mine, one, wide] = [0, 1, 2, 3].map((n) => tiles.nth(n));
  if (!whole || !mine || !one || !wide) throw new Error("four of them");

  // The rules and every plugin that is on, each a field; one's own is off, and weighs nothing.
  const fields = whole.locator(".toolbox-field-name");
  const names = () => fields.evaluateAll((all) => all.map((e) => e.getAttribute("aria-label")));
  await expect.poll(async () => (await names()).some((n) => n?.startsWith("AGENTS, "))).toBe(true);
  expect((await names()).some((n) => n?.startsWith("Mine"))).toBe(false);
  await expect(whole).toContainText("words before your first one");
  await expect(whole.locator("footer")).toHaveText("1 of 4 skills was ever opened");
  // as large as it weighs: the field of the rules is the first, and larger than any other
  const surface = (n: number) =>
    fields
      .nth(n)
      .evaluate((e) => (e.parentElement?.clientWidth ?? 0) * (e.parentElement?.clientHeight ?? 0));
  expect(await surface(0)).toBeGreaterThan(await surface(1));

  // What stands under the pointer is said at the foot.
  await whole.getByRole("button", { name: "oil", exact: true }).hover();
  await expect(whole.locator("footer")).toHaveText("oil Garden tools, 3 words, opened 3 times");
  await page.mouse.move(2, 2);
  await expect(whole.locator("footer")).toHaveText("1 of 4 skills was ever opened");

  // One's own, switched on right here: its shortcut is made, and it takes its place in the load.
  await expect(mine).toContainText("1 skill, switched off");
  await mine.getByRole("switch", { name: "water-the-beds, on for Claude" }).click();
  await expect.poll(() => existsSync(link)).toBe(true);
  await expect(mine).toContainText("on, not opened yet");
  await expect(mine).toContainText("1 skill, 19 words");
  await expect.poll(async () => (await names()).includes("Mine, 19 words")).toBe(true);
  await expect(whole.locator("footer")).toHaveText("1 of 5 skills was ever opened");

  // A plugin alone: small, as a figure and its keys; larger, as its cells.
  await expect(one).toContainText("words in every session");
  await expect(one.locator(".toolbox-key")).toHaveCount(2);
  await expect(one.locator(".toolbox-key[data-opened]")).toHaveCount(1);
  await expect(wide.locator(".toolbox-cell")).toHaveText(["sow"]);
  await settled(page);
  await page.screenshot(picture("deck"));

  // A press leads to its place in the page.
  await wide.getByRole("button", { name: "sow" }).click();
  await expect(page.getByRole("article", { name: "sow" })).toBeVisible();
  await app.close();
});

test("what changes outside shows by itself and is said; looked at again by hand, what is new or that nothing is", async () => {
  const { app, page, places } = await ready();
  await added(page);
  await tab(page).click();
  const titles = page.locator(".toolbox-shelf-title");
  await expect(titles.filter({ hasText: "Seeds" })).toHaveCount(1);
  await shelf(page, "Seeds").click();
  await expect(side(page)).toContainText("As the Claude app noted it today,");

  // A plugin taken out in Claude, and noted by the Claude app: nobody presses anything here.
  const note = path.join(places, "apps", "Claude", "plugin-list", "a", "b", "plugins.json");
  writeFileSync(note, JSON.stringify({ plugins: [] }));
  await expect(titles.filter({ hasText: "Seeds" })).toHaveCount(0);
  await expect(page.locator(".toolbox-news")).toHaveText("Seeds is gone.");
  await expect(side(page)).toContainText("Before your first word");

  // By hand, at once: nothing new, with how old Claude's note is; then a plug that was set up.
  const again = page.getByRole("button", { name: "Refresh" });
  await again.click();
  await expect(page.locator(".toolbox-news")).toHaveText(
    /^Nothing new\. The Claude app noted its plugins today, \d\d:\d\d\.$/,
  );
  await settled(page);
  await page.screenshot(picture("again"));
  const own = path.join(places, ".claude.json");
  const kept = JSON.parse(readFileSync(own, "utf8"));
  writeFileSync(
    own,
    JSON.stringify({ ...kept, mcpServers: { ...kept.mcpServers, rain: { command: "rain" } } }),
  );
  await again.click();
  await expect(page.locator(".toolbox-news")).toHaveText("New: rain.");
  await expect(page.locator('.toolbox-chip[data-name="rain"]')).toBeVisible();
  await app.close();
});
