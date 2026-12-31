import {
  existsSync,
  lstatSync,
  mkdirSync,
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
import { type MadeUpGitHub, madeUpGitHub } from "../github/github";
import { madeUpComputer, skillText } from "../skills/places";
import { launch, makeHome, settled, sized, withClaude } from "./launch";

// THE CHECK: what comes after a skill was found. One that waits on the list the person's AI writes, with what
// that AI found; what is new in one that is held, read line by line, taken or not; one that lies loose in
// Claude's folder brought home; one made the person's own. Git runs against a made-up GitHub, no AI is asked.

let root: string;
let home: string;
let github: MadeUpGitHub;
test.beforeEach(async () => {
  root = realpathSync.native(mkdtempSync(path.join(tmpdir(), "my-ux-newer-")));
  home = path.join(root, "home");
  github = await madeUpGitHub();
});
test.afterEach(async () => {
  await github.close();
  rmSync(root, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });
});

const picture = (name: string) => ({
  path: test.info().outputPath(`${name}-${process.platform}.png`),
});
const LINK = "https://github.com/someone/nursery";
const NURSERY = {
  LICENSE: "MIT License\n\nPermission is hereby granted, free of charge, to any person",
  "README.md": "# Nursery\n",
  ".claude-plugin/plugin.json": JSON.stringify({ name: "nursery", version: "1.0.0" }),
  "skills/graft/SKILL.md": skillText(
    "graft",
    "Grafts the old trees.",
    "# Graft\n\nIn March, before the buds.\n\nCut it clean.\n\nBind it.\n\nWait.\n\nWater it.\n",
  ),
  "skills/prune/SKILL.md": skillText("prune", "Prunes.", "# Prune\n\nIn winter.\n"),
};
const FOUND = `# Nursery

## How I use it

- The old trees first.

## What my AI found

### 24.03.2027, version 1.0.0

***graft*: Guide.** Worth having for the old trees.

### 01.03.2027, version 0.9.0

Not worth it yet.
`;

const list = (page: Page) => page.locator(".toolbox-list");
const inside = (page: Page) => page.locator(".toolbox-inside");
const words = (page: Page) => page.getByRole("article", { name: "Read" });
const row = (layer: Locator, name: string) =>
  layer
    .locator("li.toolbox-row")
    .filter({ has: layer.page().getByText(name, { exact: true }) })
    .first();
const press = (layer: Locator, name: string) =>
  row(layer, name).locator("button.toolbox-row-go").click();
const tab = (page: Page) =>
  page.getByRole("navigation", { name: "MY.UX" }).getByRole("button", { name: /^Toolbox/ });
const refresh = (page: Page) => page.getByRole("button", { name: "Refresh" }).click();
const at = (...names: string[]) => path.join(home, ...names);
const write = (file: string, text: string) => {
  mkdirSync(path.dirname(at(file)), { recursive: true });
  writeFileSync(at(file), text);
};

async function ready(): Promise<{ app: ElectronApplication; page: Page; places: string }> {
  const { places, bin } = madeUpComputer(root);
  const { app, page } = await launch(path.join(root, "user"), {
    ...github.settings,
    MYUX_PLACES: places,
  });
  await withClaude(app, bin);
  mkdirSync(path.join(root, "bin"));
  await app.evaluate(
    ({ shell }, bin) => {
      const { renameSync } = process.getBuiltinModule("node:fs");
      const { basename, join } = process.getBuiltinModule("node:path");
      let n = 0;
      shell.trashItem = async (full: string) =>
        renameSync(full, join(bin, `${n++}-${basename(full)}`));
    },
    path.join(root, "bin"),
  );
  await makeHome(app, page, home);
  await sized(app, 1280, 820);
  // the clipboard, answered by the check: what is copied is kept on the page
  await page.evaluate(() => {
    const copied: string[] = [];
    Object.assign(window, { copied });
    Object.defineProperty(navigator.clipboard, "writeText", {
      value: async (text: string) => void copied.push(text),
    });
  });
  const rail = page.getByRole("navigation", { name: "MY.UX" });
  await rail.getByRole("button", { name: /^Modules/ }).click();
  await page
    .getByRole("region", { name: "Modules" })
    .getByRole("button", { name: "Toolbox" })
    .click();
  await page.getByRole("button", { name: "+ Add to home" }).click();
  await tab(page).click();
  await page.mouse.move(640, 815);
  return { app, page, places };
}
const copied = (page: Page) =>
  page.evaluate(() => (window as unknown as { copied: string[] }).copied);

test("one my AI put on the list, with what it found; taken; what is new in it read, left once, and taken", async () => {
  github.put("someone/nursery", NURSERY);
  const { app, page } = await ready();
  await expect(tab(page).locator(".mx-count")).toHaveCount(0);

  // My AI writes on the list and into its note, while MY.UX is open.
  write("skills/care-for-my-skills/SKILL.md", skillText("care-for-my-skills", "Judges skills."));
  write("brains/Toolbox/Nursery.md", FOUND);
  write("brains/Toolbox/WANTED.md", `# Wanted\n\n- ${LINK}: for the old trees\n`);
  await expect(tab(page).locator(".mx-count")).toHaveText("1");
  await press(list(page), "Nursery");
  const says = words(page).getByRole("region", { name: "What my AI found" });
  await expect(says).toContainText("24.03.2027, version 1.0.0");
  await expect(says).toContainText("Worth having for the old trees.");
  await expect(says).not.toContainText("Not worth it yet");
  await expect(words(page)).toContainText("nobody reviewed it.");
  await words(page).getByRole("button", { name: "Ask my AI" }).click();
  await expect(words(page)).toContainText("Copied, now paste it");
  expect(await copied(page)).toEqual([
    `Look after ${LINK} and tell me whether I should take it. You'll find how to do it in skills/care-for-my-skills/SKILL.md in my home.`,
  ]);
  await settled(page);
  await page.screenshot(picture("waiting"));

  // Taken, it waits no more, and the note stands over it.
  await inside(page).getByRole("button", { name: "All skills" }).click();
  await inside(page).getByRole("button", { name: "Take these two" }).click();
  await expect(words(page)).toContainText("borrowed/nursery/skills/graft");
  await expect(list(page).getByRole("region", { name: "Waiting for me" })).toHaveCount(0);
  await expect(tab(page).locator(".mx-count")).toHaveCount(0);
  // Claude names it as a plugin of its own as well: it stands there once all the same
  await refresh(page);
  await expect(page.locator(".toolbox-news")).toContainText("Nothing new.");
  await expect(page.locator(".toolbox-kind[data-kind='plugins'] .toolbox-kind-many")).toHaveText(
    "3",
  );
  await expect(list(page).getByRole("region", { name: "Nursery" })).toHaveCount(1);
  await press(inside(page), "My note");
  await expect(words(page)).toContainText("The old trees first.");
  await list(page).getByRole("switch", { name: "prune, on in Nursery" }).click();
  await expect(list(page).getByRole("switch", { name: "prune, on in Nursery" })).not.toBeChecked();

  // Only its readme is another: nothing is told.
  github.goOn("someone/nursery", { "README.md": "# The nursery\n" });
  await refresh(page);
  await expect(page.locator(".toolbox-news")).toContainText("Nothing new.");

  // One of the parts I took is another: told, and read line by line.
  github.goOn("someone/nursery", {
    ".claude-plugin/plugin.json": JSON.stringify({ name: "nursery", version: "1.1.0" }),
    "skills/graft/SKILL.md": NURSERY["skills/graft/SKILL.md"]
      .replace("In March", "In April")
      .replace("Bind it.\n\n", "")
      .replace("Water it.", "Water it.\n\nThen look at it every week."),
  });
  await refresh(page);
  await expect(page.locator(".toolbox-news")).toContainText("something new on GitHub in Nursery");
  await expect(tab(page).locator(".mx-count")).toHaveText("1");
  await press(list(page), "What's new");
  await expect(inside(page).getByRole("region", { name: "New in 1.1.0" })).toContainText("changed");
  await expect(inside(page).getByRole("region", { name: "Unchanged" })).toContainText("prune");
  await press(inside(page), "graft/SKILL.md");
  const lines = words(page).locator(".toolbox-diff > li:not(.toolbox-diff-gap)");
  await expect(lines.filter({ hasText: "before the buds" }).locator("del")).toHaveText("March");
  await expect(lines.filter({ hasText: "before the buds" }).locator("ins")).toHaveText("April");
  await expect(words(page).locator('.toolbox-diff [data-kind="deleted"]')).toHaveText(["Bind it."]);
  await expect(words(page).locator('.toolbox-diff [data-kind="added"]')).toHaveText([
    "Then look at it every week.",
  ]);
  await settled(page);
  await page.screenshot(picture("new"));

  // Where that can't be written down it is said, and nothing is taken for done.
  const noted = readFileSync(at("parts/toolbox/borrowed.json"), "utf8");
  write("parts/toolbox/borrowed.json", noted.replace('"format": 1', '"format": 2'));
  await words(page).getByRole("button", { name: "Stay with 1.0.0" }).click();
  await expect(words(page).getByRole("status")).toContainText("It changed on disk");
  write("parts/toolbox/borrowed.json", noted);

  // Left: told of no more. The next one is told, and taken; what was off stays off.
  await words(page).getByRole("button", { name: "Stay with 1.0.0" }).click();
  await expect(tab(page).locator(".mx-count")).toHaveCount(0);
  // where another is added nothing of it stands either
  await list(page).getByRole("button", { name: "+ Add a plugin" }).click();
  await expect(page.getByRole("textbox", { name: "Paste its link" })).toBeVisible();
  await expect(inside(page)).toHaveCount(0);
  await list(page).getByRole("button", { name: "Add a plugin" }).click();
  await press(list(page), "Nursery");
  await refresh(page);
  await expect(page.locator(".toolbox-news")).toContainText("Nothing new.");
  github.goOn("someone/nursery", {
    ".claude-plugin/plugin.json": JSON.stringify({ name: "nursery", version: "1.2.0" }),
    LICENSE: "GNU GENERAL PUBLIC LICENSE\n",
  });
  await refresh(page);
  await words(page).getByRole("button", { name: "See what is new" }).click();
  await expect(words(page)).toContainText("The licence changed. It was MIT, now it's GPL.");
  await words(page).getByRole("button", { name: "Ask my AI" }).click();
  expect((await copied(page)).at(-1)).toContain("Something is new in Nursery");
  await words(page).getByRole("button", { name: "Take 1.2.0" }).click();
  await expect
    .poll(() => readFileSync(at("borrowed/nursery/skills/graft/SKILL.md"), "utf8"))
    .toContain("In April");
  await expect.poll(() => existsSync(at("borrowed/nursery/off/skills/prune"))).toBe(true);
  await expect(tab(page).locator(".mx-count")).toHaveCount(0);
  expect(readdirSync(path.join(root, "bin"))).toEqual(["0-nursery"]);
  await app.close();
});

test("one that lies loose in Claude's folder, brought home; and one made my own, still told what is new in theirs", async () => {
  github.put("someone/nursery", NURSERY);
  const { app, page, places } = await ready();
  const claude = (...names: string[]) => path.join(places, ".claude", "skills", ...names);
  mkdirSync(claude("hoe"), { recursive: true });
  writeFileSync(claude("hoe", "SKILL.md"), skillText("hoe", "Hoes.", "# Hoe\n\nSlowly.\n"));

  await refresh(page);
  await press(list(page).getByRole("region", { name: "Loose for Claude" }), "hoe");
  await expect(words(page)).toContainText("Slowly.");
  await words(page).getByRole("button", { name: "Bring it into my home" }).click();
  await settled(page);
  await page.screenshot(picture("loose"));
  await words(page).getByRole("button", { name: "Leave it there" }).click();
  expect(lstatSync(claude("hoe")).isDirectory()).toBe(true);
  await words(page).getByRole("button", { name: "Bring it into my home" }).click();
  await words(page).getByRole("button", { name: "Bring it", exact: true }).click();
  await expect(list(page).getByRole("region", { name: "In my home", exact: true })).toContainText(
    "hoe",
  );
  await expect(list(page).getByRole("region", { name: "Loose for Claude" })).toHaveCount(0);
  expect(lstatSync(claude("hoe")).isSymbolicLink()).toBe(true);
  expect(realpathSync.native(claude("hoe"))).toBe(at("skills", "hoe"));
  expect(readdirSync(path.join(root, "bin"))).toEqual(["0-hoe"]);

  // A borrowed one made my own: a copy under a name of its own, and theirs is off.
  await list(page).getByRole("button", { name: "+ Add a skill" }).click();
  await page.getByRole("textbox", { name: "Paste its link" }).fill(LINK);
  await page.keyboard.press("Enter");
  await inside(page).getByRole("switch", { name: "Take graft" }).click();
  await inside(page).getByRole("button", { name: "Take it" }).click();
  await expect(words(page)).toContainText("borrowed/nursery/skills/graft");
  await words(page).getByRole("button", { name: "Make it mine" }).click();
  const sure = words(page).getByRole("alertdialog", { name: "Make graft mine" });
  await expect(sure).toContainText("MY.UX copies it to skills/my-graft");
  await sure.getByRole("button", { name: "Leave it as it is" }).click();
  await expect(sure).toHaveCount(0);
  expect(existsSync(at("skills/my-graft"))).toBe(false);
  await words(page).getByRole("button", { name: "Make it mine" }).click();
  await settled(page);
  await page.screenshot(picture("sure"));
  await sure.getByRole("button", { name: "Copy it" }).click();
  await expect(words(page)).toContainText("skills/my-graft");
  await expect(words(page).getByRole("button", { name: "Open in the Desk" })).toBeVisible();
  expect(readFileSync(at("skills/my-graft/SKILL.md"), "utf8")).toContain("name: my-graft");
  expect(readdirSync(claude()).sort()).toEqual(["hoe", "my-graft"]);
  await expect(inside(page).getByRole("region", { name: "Started as" })).toContainText("Nursery");
  await settled(page);
  await page.screenshot(picture("mine"));

  github.goOn("someone/nursery", {
    "skills/graft/SKILL.md": NURSERY["skills/graft/SKILL.md"].replace("In March", "In May"),
  });
  await refresh(page);
  await expect(inside(page).getByRole("region", { name: "Started as" })).toContainText("new");
  await press(inside(page), "Nursery");
  await press(inside(page), "graft/SKILL.md");
  await expect(words(page).locator(".toolbox-diff ins")).toHaveText("May");
  // its number is the one I have: that tells neither which is mine nor which is the new one
  await expect(words(page).getByRole("button", { name: "Keep what I have" })).toBeVisible();
  await expect(words(page).getByRole("button", { name: "Take the new one" })).toBeVisible();
  // mine stays as it is
  expect(readFileSync(at("skills/my-graft/SKILL.md"), "utf8")).toContain("In March");
  await app.close();
});
