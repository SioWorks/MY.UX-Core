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
import { type ElectronApplication, expect, type Locator, type Page, test } from "@playwright/test";
import { SKILLS_LINE } from "../../src/shared/skills";
import { HIDDEN_KEY, madeUpComputer, waterTheBeds } from "../skills/places";
import { launch, makeHome, settled, sized, withClaude } from "./launch";
import { addKey, api, CLAUDE, menu, standIn, stood } from "./stand-in";

// THE CHECK: the toolbox, a module with a tab of its own. Read about and added; a skill made, switched
// on by a shortcut and off again, opened in the Desk; a sentence tried with an AI stood in for; the
// layers gone through from a kind down to the words, on a made-up computer; a plugin of it switched, and
// no key ever on the page.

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
/** The layers, from the whole to the part: a kind, what there is of it, what is in one of those, its words. */
const kind = (page: Page, name: string) =>
  page
    .getByRole("navigation", { name: "Kinds" })
    .getByRole("button", { name: new RegExp(`^${name}`) });
const list = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const inside = (page: Page, name: string) =>
  page.getByRole("region", { name: `In ${name}`, exact: true });
const words = (page: Page) => page.getByRole("article", { name: "Read" });
/** A heading of the text that is read, not the name of its file over it: that one says nearly the same. */
const heading = (page: Page, name: string) =>
  words(page).locator(".mx-md").getByRole("heading", { name, exact: true });
/** A row of a layer, by its name. */
const row = (layer: Locator, name: string) =>
  layer.locator("li.toolbox-row").filter({ has: layer.page().getByText(name, { exact: true }) });
const press = (layer: Locator, name: string) =>
  row(layer, name).getByRole("button", { name }).first().click();
const picture = (name: string) => ({
  path: test.info().outputPath(`${name}-${process.platform}.png`),
});

/** A folder of a layer, by its name. */
const folder = (layer: Locator, name: string) =>
  layer.getByRole("heading").getByRole("button", { name: new RegExp(`^${name} ?\\d+$`) });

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
  await page.getByRole("button", { name: "+ Add a skill" }).click();
  await page.getByRole("button", { name: "+ New skill" }).click();
  const form = page.getByRole("form", { name: "New skill" });
  await expect(form.getByRole("button", { name: "Make it" })).toBeDisabled();
  await form.getByRole("textbox", { name: "Its name" }).fill("Water the beds");
  await expect(form).toContainText("water-the-beds");
  await form
    .getByRole("textbox", { name: "When to use it" })
    .fill('Waters the beds. Use it when I say "water the beds".');
  await expect(form).toContainText("11 words, every session");
  await form.getByRole("button", { name: "Make it" }).click();
  const file = path.join(home, "skills", "water-the-beds", "SKILL.md");
  await expect(words(page)).toContainText("skills/water-the-beds");
  expect(readFileSync(file, "utf8")).toContain(
    "name: water-the-beds\ndescription: Waters the beds.",
  );

  // Made, it is on for no one; written on outside, the page follows: its text, and what lies with it.
  const skills = list(page, "Skills");
  await expect(row(skills, "water-the-beds")).toHaveAttribute("data-now");
  waterTheBeds(home);
  await expect(words(page).locator(".mx-md ol > li")).toHaveCount(3);
  await expect(words(page).locator(".toolbox-line")).toContainText("the dry ones first");
  const its = inside(page, "water-the-beds");
  for (const name of ["SKILL.md", "BEDS.md", "rain.mjs", "Plan.md", "node"])
    await expect(row(its, name)).toBeVisible();

  // As it is written, and back; a helper beside it; what is only named can be read once it is in the home.
  await words(page).getByRole("button", { name: "Source" }).click();
  await expect(words(page).locator(".toolbox-source")).toContainText("---\nname: water-the-beds");
  await words(page).getByRole("button", { name: "Read", exact: true }).click();
  await expect(folder(its, "scripts")).toHaveAttribute("aria-expanded", "true");
  await press(its, "rain.mjs");
  await expect(words(page).locator(".toolbox-source")).toHaveText("// how much rain fell\n");
  await expect(row(its, "Plan.md").getByRole("button")).toHaveCount(0);
  await press(its, "SKILL.md");

  // On: one shortcut where Claude looks, leading to the skill; off, and it is gone, the skill not.
  const onFor = words(page).getByRole("switch", { name: "water-the-beds, on for Claude" });
  await expect(onFor).not.toBeChecked();
  await onFor.click();
  await expect(onFor).toBeChecked();
  expect(lstatSync(link).isSymbolicLink()).toBe(true);
  expect(realpathSync.native(link)).toBe(realpathSync.native(path.dirname(file)));
  await expect(words(page)).toContainText("~/.claude/skills/water-the-beds");
  await settled(page);
  await page.screenshot(picture("skill"));
  // the same switch in its row
  const beside = row(skills, "water-the-beds").getByRole("switch");
  await expect(beside).toBeChecked();
  await beside.click();
  await expect(onFor).not.toBeChecked();
  expect(existsSync(link)).toBe(false);
  expect(existsSync(file)).toBe(true);

  // The kind pressed, and nothing of it is looked at any more: the whole, before a word was said.
  await kind(page, "Skills").click();
  await expect(words(page)).toContainText("Before your first word");
  await expect(its).toHaveCount(0);

  // Opened in the Desk, a file like any other: nothing of it called made outside, its front no heading.
  await press(skills, "water-the-beds");
  await words(page).getByRole("button", { name: "Open in the Desk" }).click();
  await expect(page.locator(".desk-editor .cm-md-front")).toHaveCount(4);
  await expect(page.getByText("skills/water-the-beds/SKILL.md")).toBeVisible();

  // Switched on and the module taken out: what it added stays, and so does the switch.
  await tab(page).click();
  await onFor.click();
  await expect(onFor).toBeChecked();
  await toModule(page);
  await module(page).getByRole("button", { name: "Remove" }).click();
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
  await expect(words(page)).toContainText("The AI only goes by your rules.");
  await say.fill("It is dry, water everything.");
  await page.keyboard.press("Enter");
  await expect(row(list(page, "Skills"), "water-the-beds")).toHaveAttribute("data-now");
  const sent = (await stood(app)).asked.at(-1)?.text ?? "";
  expect(sent).toContain("1. water-the-beds: Waters the beds, the dry ones first.");
  expect(sent).toContain("sharpen: Sharpens it.");
  expect(sent).toContain("<sentence>\nIt is dry, water everything.\n</sentence>");
  expect(sent).not.toContain("Look at the soil");
  await expect(words(page)).toContainText("Look at the soil");
  expect(sent).not.toContain(HIDDEN_KEY);

  // An answer that comes late takes nobody away from a new one being written: it is said beside the sentence.
  await app.evaluate(({ net }) => {
    const ask = net.fetch;
    net.fetch = async (...asked) => {
      await new Promise<void>((done) => Object.assign(globalThis, { answerNow: done }));
      return ask(...asked);
    };
  });
  await say.fill("Water it all.");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "+ Add a skill" }).click();
  await page.getByRole("button", { name: "+ New skill" }).click();
  const name = page.getByRole("textbox", { name: "Its name" });
  await name.fill("Rake the leaves");
  await expect.poll(() => app.evaluate(() => "answerNow" in globalThis)).toBe(true);
  await app.evaluate(() => (globalThis as unknown as { answerNow(): void }).answerNow());
  await expect(page.locator(".toolbox-news")).toHaveText("The AI would open water-the-beds.");
  await expect(name).toHaveValue("Rake the leaves");
  await app.close();
});

test("the layers: every kind apart, down to its words; a plugin with all it brings, switched by Claude's own program", async () => {
  const { app, page, bin } = await ready();
  await added(page);
  await tab(page).click();
  const plugins = () => JSON.parse(readFileSync(path.join(bin, "plugins.json"), "utf8"));

  // Four kinds, how many there are of each; before a word was said, how much is read.
  for (const [name, many] of [
    ["Rules", "2"],
    ["Skills", "4"],
    ["Connectors", "6"],
    ["Plugins", "2"],
  ] as const)
    await expect(kind(page, name).locator(".toolbox-kind-many")).toHaveText(many);
  await expect(kind(page, "Connectors")).toContainText("3 set up, 2 not");
  await expect(words(page)).toContainText(
    "11 that say when to use a skill, 4 that say what your plugins' commands and helpers do.",
  );
  await expect(words(page)).toContainText("Of 4 skills 1 was ever opened.");
  await expect(words(page)).toContainText("Of 6 connectors 3 are set up.");
  // what others brought lies in folders, closed until they are opened
  const skills = list(page, "Skills");
  await expect(skills.getByRole("heading")).toHaveText([
    "In my home",
    "From Claude",
    "Garden tools2",
    "Claude app1",
    "Seeds1",
  ]);
  await expect(row(skills, "sharpen")).toHaveCount(0);
  await folder(skills, "Garden tools").click();
  await expect(row(skills, "sharpen")).toBeVisible();
  // the colour of the kind runs on into its list, and no further
  await expect(page.locator(".toolbox-pours > path[data-shown]")).toHaveCount(1);
  await settled(page);
  await page.screenshot(picture("layers"));

  // A plugin: in words first, then every part of it.
  await kind(page, "Plugins").click();
  await press(list(page, "Plugins"), "Garden tools");
  await expect(words(page)).toContainText(
    "It brought 2 skills, 1 command, 1 helper and 3 connectors. It runs 3 programs by itself.",
  );
  await expect(words(page)).toContainText(
    "1 of the skills could use its connectors. 2 of the 3 aren't set up.",
  );
  await expect(words(page)).toContainText("leads to the same place as Mail in your Claude account");
  await expect(words(page)).toContainText("One of its skills has been opened.");
  const its = inside(page, "Garden tools");
  await expect(its.getByRole("heading")).toHaveText([
    "Skills2",
    "Commands1",
    "Helpers1",
    "Connectors3",
    "About it2",
  ]);
  await expect(page.locator(".toolbox-pours > path[data-shown]")).toHaveCount(2);

  // What it runs without being asked, at which moment, and what that is.
  await press(its, "Runs by itself");
  await expect(
    words(page).getByRole("region", { name: "When a session starts" }).getByRole("listitem"),
  ).toHaveText([/look\.mjs/, /^true$/]);
  const after = words(page).getByRole("region", { name: "After a skill was opened" });
  await expect(page.locator(".toolbox-pours > path[data-shown]")).toHaveCount(3);
  await settled(page);
  await page.screenshot(picture("plugin"));
  await after.getByRole("button", { name: /look\.mjs/ }).click();
  await expect(words(page).locator(".toolbox-source")).toHaveText("// looks at the beds\n");
  await press(its, "/rake");
  await expect(words(page).locator(".mx-md").last()).toContainText("Slowly.");
  await press(its, "README.md");
  await expect(heading(page, "Garden tools")).toBeVisible();

  // One of its skills, read here; with what lies beside it, among the skills.
  await press(its, "oil");
  await expect(words(page)).toContainText("opened 3 times");
  await words(page).getByRole("button", { name: "1 file next to it" }).click();
  await expect(kind(page, "Skills")).toHaveAttribute("aria-current", "true");
  await press(inside(page, "oil"), "OILS.md");
  await expect(heading(page, "Oils")).toBeVisible();
  // closed over the one that is looked at, the folder stands for it; opened again, it is there
  await folder(skills, "Garden tools").click();
  await expect(row(skills, "oil")).toHaveCount(0);
  await expect(skills.locator("[data-now]")).toHaveText("Garden tools2");
  await expect(page.locator(".toolbox-pours > path[data-shown]")).toHaveCount(3);
  await folder(skills, "Garden tools").click();
  await press(skills, "sharpen");
  await expect(
    inside(page, "sharpen").getByRole("region", { name: "Could use" }).getByRole("listitem"),
  ).toHaveText([/shed.*not set up/, /paper.*or shed/]);

  // Switched by Claude's own program.
  await kind(page, "Plugins").click();
  await press(list(page, "Plugins"), "Garden tools");
  const on = words(page).getByRole("switch", { name: "Garden tools, on for Claude" });
  await expect(on).toBeChecked();
  await on.click();
  await expect(on).not.toBeChecked();
  expect(plugins()[0].enabled).toBe(false);
  await expect(words(page)).toContainText("It's off, so no AI reads any of it.");
  await on.click();
  await expect(on).toBeChecked();

  // Of the account nothing is switched here: its page is opened in the browser.
  await press(list(page, "Plugins"), "Seeds");
  await expect(words(page).getByRole("switch")).toHaveCount(0);
  await words(page).getByRole("button", { name: "switched in Claude" }).click();
  await expect
    .poll(async () => (await stood(app)).opened)
    .toEqual(["https://claude.ai/customize/connectors"]);

  // A connector: what it can do, and whether that changes something; one of this computer says nothing of it.
  await kind(page, "Connectors").click();
  await press(list(page, "Connectors"), "Mail");
  await expect(words(page)).toContainText("It can do 3 things. 1 only reads, 1 changes something.");
  await expect(inside(page, "Mail").getByRole("heading")).toHaveText([
    "Changes something1",
    "Only reads1",
    "Doesn't say1",
  ]);
  await press(inside(page, "Mail"), "send mail");
  await expect(words(page)).toContainText("It changes something.");
  await expect(words(page)).toContainText("Sends it.");
  await press(list(page, "Connectors"), "weather");
  await expect(words(page)).toContainText("Set up for Claude on this computer. It goes online.");
  await expect(page.locator(".toolbox-inside")).toHaveCount(0);

  // The rules, each read right here. With the arrows, from layer to layer.
  await kind(page, "Rules").click();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(row(list(page, "Rules"), "AGENTS")).toHaveAttribute("data-now");
  await expect(words(page).locator(".toolbox-read-name")).toHaveText("AGENTS.md");
  await expect(words(page).locator(".mx-md")).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(kind(page, "Rules")).toBeFocused();
  // a folder is closed and opened by them too, and found as it was left
  await kind(page, "Skills").click();
  await folder(skills, "Seeds").focus();
  await page.keyboard.press("ArrowRight");
  await expect(row(skills, "sow")).toBeVisible();
  await folder(skills, "Garden tools").focus();
  await page.keyboard.press("ArrowLeft");
  await expect(row(skills, "oil")).toHaveCount(0);
  await page.reload();
  await tab(page).click();
  await expect(folder(skills, "Seeds")).toHaveAttribute("aria-expanded", "true");
  await expect(folder(skills, "Garden tools")).toHaveAttribute("aria-expanded", "false");

  await settled(page);
  expect(await page.content()).not.toContain(HIDDEN_KEY);
  // nothing was written where Claude keeps its own
  expect(readdirSync(path.join(root, "places", ".claude"))).toEqual(["mcp-needs-auth-cache.json"]);
  await app.close();
});

test("in a small window every layer is still there: nothing lies over another", async () => {
  const { app, page } = await ready();
  waterTheBeds(home);
  await added(page);
  await tab(page).click();
  await press(list(page, "Skills"), "water-the-beds");
  for (const [wide, high] of [
    [1000, 640],
    [660, 560],
    [640, 400],
  ] as const) {
    await sized(app, wide, high);
    const layers = page.locator(".toolbox-layer");
    await expect(layers).toHaveCount(4);
    const over = await layers.evaluateAll((all) => {
      const boxes = all.map((e) => e.getBoundingClientRect());
      return boxes.some((a, i) =>
        boxes.some(
          (b, k) =>
            k > i &&
            a.left < b.right - 1 &&
            b.left < a.right - 1 &&
            a.top < b.bottom - 1 &&
            b.top < a.bottom - 1,
        ),
      );
    });
    expect(over, `${wide} by ${high}`).toBe(false);
    // each can be brought into view, and has room
    for (let i = 0; i < 4; i++) {
      await layers.nth(i).scrollIntoViewIfNeeded();
      expect((await layers.nth(i).boundingBox())?.height ?? 0).toBeGreaterThan(40);
    }
    await expect(words(page).getByText("Look at the soil")).toBeAttached();
  }
  await page.screenshot(picture("small"));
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
  // a plugin weighs what is read of it: the lines of its two skills, its command and its helper
  expect(await names()).toContain("Garden tools, 9 words");
  // a computer's own pointer may come to rest over a field when the page is new, and the foot speaks of that one
  await expect(async () => {
    await page.mouse.move(2, 2);
    await expect(whole.locator("footer")).toHaveText("1 of 4 skills was ever opened", {
      timeout: 500,
    });
  }).toPass();
  // as large as it weighs: the field of the rules is the first, and larger than any other
  const surface = (n: number) =>
    fields
      .nth(n)
      .evaluate((e) => (e.parentElement?.clientWidth ?? 0) * (e.parentElement?.clientHeight ?? 0));
  expect(await surface(0)).toBeGreaterThan(await surface(1));

  // What stands under the pointer is said at the foot.
  await whole.getByRole("button", { name: "oil", exact: true }).hover();
  await expect(whole.locator("footer")).toHaveText("oil Garden tools, 3 words, opened 3 times");
  await whole.getByRole("button", { name: "gardener", exact: true }).hover();
  await expect(whole.locator("footer")).toHaveText(
    "Garden tools 2 skills, 2 commands and helpers, 9 words",
  );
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
  await expect(one.locator(".toolbox-tile-one")).toContainText(/^9 ?words in every session/);
  await expect(one.locator(".toolbox-key")).toHaveCount(2);
  await expect(one.locator(".toolbox-key[data-opened]")).toHaveCount(1);
  await expect(wide.locator(".toolbox-cell")).toHaveText(["sow"]);
  await settled(page);
  await page.screenshot(picture("deck"));

  // A press leads to its place in the page.
  await wide.getByRole("button", { name: "sow" }).click();
  await expect(row(list(page, "Skills"), "sow")).toHaveAttribute("data-now");
  await app.close();
});

test("what changes outside shows by itself and is said; looked at again by hand, what is new or that nothing is", async () => {
  const { app, page, places } = await ready();
  await added(page);
  await tab(page).click();
  await kind(page, "Plugins").click();
  const seeds = row(list(page, "Plugins"), "Seeds");
  await press(list(page, "Plugins"), "Seeds");
  await expect(words(page)).toContainText("The Claude app last noted this today,");

  // A plugin taken out in Claude, and noted by the Claude app: nobody presses anything here.
  const note = path.join(places, "apps", "Claude", "plugin-list", "a", "b", "plugins.json");
  writeFileSync(note, JSON.stringify({ plugins: [] }));
  await expect(seeds).toHaveCount(0);
  await expect(page.locator(".toolbox-news")).toHaveText("Seeds is gone.");
  await expect(words(page)).toContainText("Before your first word");

  // By hand, at once: nothing new, with how old Claude's note is; then a connector that was set up.
  const again = page.getByRole("button", { name: "Refresh" });
  await again.click();
  await expect(page.locator(".toolbox-news")).toHaveText(
    /^Nothing new\. The Claude app last noted its plugins today, \d\d:\d\d\.$/,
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
  await kind(page, "Connectors").click();
  await expect(row(list(page, "Connectors"), "rain")).toBeVisible();
  await app.close();
});
