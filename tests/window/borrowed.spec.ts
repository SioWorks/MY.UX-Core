import { randomBytes } from "node:crypto";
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

// THE CHECK: skills and plugins from GitHub, in the toolbox. Found in the list Claude keeps or by a link,
// looked at before anything is in the home, taken part by part, held in `borrowed/`, switched, and taken
// out again. Git itself runs, against a made-up GitHub; Claude's list is made up as well.

let root: string;
let home: string;
let github: MadeUpGitHub;
test.beforeEach(async () => {
  root = realpathSync.native(mkdtempSync(path.join(tmpdir(), "my-ux-borrowed-")));
  home = path.join(root, "home");
  github = await madeUpGitHub();
});
test.afterEach(async () => {
  await github.close();
  rmSync(root, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });
});

/** MY.UX closes, and nothing of what was looked at stays behind in the computer's own scratch room. */
async function closed(app: ElectronApplication): Promise<void> {
  const its = `my-ux-looked-${await app.evaluate(() => process.pid)}-`;
  const scratch = () => readdirSync(tmpdir()).filter((n) => n.startsWith(its));
  expect(scratch()).toHaveLength(1);
  await app.close();
  expect(scratch()).toEqual([]);
}
const picture = (name: string) => ({
  path: test.info().outputPath(`${name}-${process.platform}.png`),
});
const PLUGIN_ROOT = "$".concat("{CLAUDE_PLUGIN_ROOT}");
const NURSERY = {
  LICENSE: "MIT License\n\nPermission is hereby granted, free of charge, to any person",
  "nursery/.claude-plugin/plugin.json": JSON.stringify({ name: "nursery", version: "2.1.0" }),
  "nursery/README.md": "# Nursery\n",
  "nursery/.mcp.json": JSON.stringify({ mcpServers: { frost: { url: "https://frost.invalid" } } }),
  "nursery/hooks/hooks.json": JSON.stringify({
    SessionStart: [{ hooks: [{ command: `node ${PLUGIN_ROOT}/hooks/look.mjs` }] }],
  }),
  "nursery/hooks/look.mjs": "// looks\n",
  "nursery/commands/repot.md": skillText("", "Repots.", "Now: !`git log`\n"),
  "nursery/skills/graft/SKILL.md": skillText(
    "graft",
    "Grafts the old trees.",
    "# Graft\n\nIn March.\n",
  ),
  "nursery/skills/graft/knots.sh": "echo knots\n",
  "nursery/skills/prune/SKILL.md": skillText("prune", "Prunes.", "# Prune\n\n<!-- all of it -->\n"),
  "nursery/skills/mulch/SKILL.md": skillText("mulch", "Mulches."),
};

const list = (page: Page, name = "Skills") => page.getByRole("region", { name, exact: true });
const inside = (page: Page, name: string) => list(page, `In ${name}`);
const words = (page: Page) => page.getByRole("article", { name: "Read" });
const row = (layer: Locator, name: string) =>
  layer
    .locator("li.toolbox-row")
    .filter({ has: layer.page().getByText(name, { exact: true }) })
    .first();
const kind = (page: Page, name: string) =>
  page
    .getByRole("navigation", { name: "Kinds" })
    .getByRole("button", { name: new RegExp(`^${name}`) });
const field = (page: Page) => page.getByRole("textbox", { name: "Paste its link" });
const word = (page: Page) => page.getByRole("textbox", { name: "or search for one" });
/** A text pasted. The person's own clipboard is not touched: the field is only told of it. */
const paste = (into: Locator, text: string) =>
  into.evaluate((field, text) => {
    const data = new DataTransfer();
    data.setData("text/plain", text);
    field.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }),
    );
  }, text);
const choose = (page: Page, name: string) => page.getByRole("switch", { name: `Take ${name}` });
const at = (...names: string[]) => path.join(home, "borrowed", ...names);

/** Every plugin called Nursery in the toolbox, as the engine tells it right now. */
const named = (page: Page, anew = false) =>
  page.evaluate(async (anew) => {
    const r = await window.myux.skills.look(anew);
    return r.ok ? r.value.sets.filter((s) => s.name === "Nursery").map((s) => s.id) : null;
  }, anew);

/** MY.UX with the toolbox added, on a computer where Claude keeps a list of these plugins. */
async function ready(
  listings: unknown[] | null,
): Promise<{ app: ElectronApplication; page: Page; places: string }> {
  const { places, bin } = madeUpComputer(root);
  if (listings) {
    mkdirSync(path.join(places, ".claude", "plugins"), { recursive: true });
    writeFileSync(
      path.join(places, ".claude", "plugins", "plugin-directory-cache-v2.json"),
      JSON.stringify({ listings }),
    );
  }
  const { app, page } = await launch(path.join(root, "user"), {
    ...github.settings,
    MYUX_PLACES: places,
  });
  await withClaude(app, bin);
  // the system's bin, stood in for: a folder of the check's
  mkdirSync(path.join(root, "bin"));
  await app.evaluate(
    ({ shell }, bin) => {
      const { renameSync } = process.getBuiltinModule("node:fs");
      const { basename, join } = process.getBuiltinModule("node:path");
      let n = 0;
      shell.trashItem = async (full: string) =>
        renameSync(full, join(bin, `${n++}-${basename(full)}`));
      const opened: string[] = [];
      Object.assign(globalThis, { opened });
      shell.openExternal = async (url: string) => void opened.push(url);
    },
    path.join(root, "bin"),
  );
  await makeHome(app, page, home);
  await sized(app, 1280, 820);
  const rail = page.getByRole("navigation", { name: "MY.UX" });
  await rail.getByRole("button", { name: /^Modules/ }).click();
  await page
    .getByRole("region", { name: "Modules" })
    .getByRole("button", { name: "Toolbox" })
    .click();
  await page.getByRole("button", { name: "+ Add to home" }).click();
  await rail.getByRole("button", { name: "Toolbox" }).click();
  // the menu that opened under the pointer goes first
  await page.mouse.move(640, 815);
  return { app, page, places };
}
const listing = (name: string, repository: string, commit: string, by?: string) => ({
  id: name,
  name,
  summary: `${name}, for a garden.`,
  release: { version: "2.1.0" },
  source: {
    repository: {
      url: `https://github.com/${repository}`,
      path: "nursery",
      reviewed_commit: commit,
    },
  },
  checks: { review: by ? { state: "done", by: { type: by } } : { state: "none" } },
});

test("found by a word, looked at before it is in, two of its parts taken and held, switched, and taken out", async () => {
  github.put("someone/nursery", NURSERY);
  const commit = github.git(path.join(github.root, "someone/nursery.git"), "rev-parse", "HEAD");
  // since it was reviewed it went on: what was reviewed is what is looked at
  github.goOn("someone/nursery", { LICENSE: "Pay me.\n" });
  // one nobody reviewed went on as well: there the list names only an old state
  github.put("someone/meadow", {
    "nursery/skills/mow/SKILL.md": skillText("mow", "Mows, long ago."),
  });
  const old = github.git(path.join(github.root, "someone/meadow.git"), "rev-parse", "HEAD");
  github.goOn("someone/meadow", {
    "nursery/skills/mow/SKILL.md": skillText("mow", "Mows as of today."),
  });
  const { app, page, places } = await ready([
    listing("Nursery", "someone/nursery", commit, "anthropic"),
    listing("Elsewhere", "someone/none", commit),
    listing("Meadow", "someone/meadow", old),
  ]);
  const link = path.join(places, ".claude", "skills", "nursery");

  await list(page).getByRole("button", { name: "+ Add a skill" }).click();
  // the newest of it is looked at, and it says that nobody reviewed it
  await word(page).fill("meadow");
  await expect(list(page).locator(".toolbox-hit")).toContainText("not reviewed");
  await page.keyboard.press("Enter");
  await expect(words(page)).toContainText("nobody reviewed it.");
  await expect(words(page)).toContainText("1 skill, 4 words at every start.");
  await word(page).fill("nurs");
  await expect(list(page).locator(".toolbox-hit")).toHaveCount(1);
  await expect(page.locator(".toolbox-find")).toContainText("1 of 3");
  await expect(list(page).locator(".toolbox-hit")).toContainText("✓ Anthropic");
  await page.keyboard.press("Enter");

  // What is to be known of it, before anything of it is in the home.
  const facts = words(page).locator(".toolbox-facts");
  await expect(facts).toContainText("Anthropic reviewed exactly this version.");
  await expect(facts).toContainText("MIT. You may use it and change it.");
  await expect(facts).toContainText("3 skills, 6 words at every start if you take them all.");
  await expect(facts).toContainText("1 program next to its skills");
  await expect(facts).toContainText("It would run 1 program by itself. MY.UX leaves it out.");
  await expect(facts).toContainText("One text runs a program as soon as an AI opens it.");
  await expect(facts).toContainText("One text hides something");
  expect(existsSync(at())).toBe(false);
  await settled(page);
  await page.screenshot(picture("looked"));

  // Read, and chosen part by part: what it costs is counted along.
  const its = inside(page, "Nursery");
  await facts.getByRole("button", { name: "Read it" }).last().click();
  await words(page).getByRole("button", { name: "Source" }).click();
  await expect(words(page).locator(".toolbox-source")).toContainText("<!-- all of it -->");
  await row(its, "graft").getByRole("button", { name: "graft" }).click();
  await expect(words(page).locator(".toolbox-source")).toContainText("In March.");
  await expect(its.getByRole("button", { name: "Take it" })).toBeDisabled();
  await its.getByRole("button", { name: "All skills" }).click();
  await expect(its.locator(".toolbox-take")).toContainText("6 words at every start");
  await choose(page, "mulch").click();
  await choose(page, "prune").click();
  await choose(page, "/repot").click();
  // the line of a command is read at every start as well
  await expect(its.locator(".toolbox-take")).toContainText("5 words at every start");
  await its.getByRole("button", { name: "Take these two" }).click();

  // In the home, only that, and nothing that runs by itself; Claude finds it by one shortcut.
  const folder = list(page)
    .getByRole("heading")
    .getByRole("button", { name: /^Nursery ?1$/ });
  await expect(folder).toBeVisible();
  await expect(row(list(page), "graft")).toHaveAttribute("data-now");
  await expect(words(page)).toContainText("borrowed/nursery/skills/graft");
  expect(readdirSync(at("nursery")).sort()).toEqual([
    ".claude-plugin",
    "LICENSE",
    "README.md",
    "commands",
    "skills",
  ]);
  expect(readFileSync(at("nursery", "LICENSE"), "utf8")).toContain("MIT License");
  expect(lstatSync(link).isSymbolicLink()).toBe(true);
  expect(realpathSync.native(link)).toBe(at("nursery"));
  await settled(page);
  await page.screenshot(picture("held"));

  // One part off, and it lies where no AI looks; on again.
  const part = list(page).getByRole("switch", { name: "graft, on in Nursery" });
  await part.click();
  await expect(part).not.toBeChecked();
  expect(existsSync(at("nursery", "off", "skills", "graft", "SKILL.md"))).toBe(true);
  await part.click();
  await expect(part).toBeChecked();
  expect(existsSync(at("nursery", "skills", "graft", "SKILL.md"))).toBe(true);
  // the same with the keyboard, which keeps its place: pressed again, and on to the row under it
  await part.focus();
  await page.keyboard.press("Space");
  await expect(part).not.toBeChecked();
  await expect(part).toBeFocused();
  await page.keyboard.press("Space");
  await expect(part).toBeChecked();
  await page.keyboard.press("ArrowDown");
  await expect(
    list(page)
      .getByRole("heading")
      .getByRole("button", { name: /^Garden tools/ }),
  ).toBeFocused();

  // Among the plugins: from where, since when, its switch; more of it, what was taken chosen again.
  await kind(page, "Plugins").click();
  await row(list(page, "Plugins"), "Nursery").getByRole("button", { name: "Nursery" }).click();
  await expect(words(page)).toContainText(
    "From someone/nursery on GitHub, kept the way it was when you took it today.",
  );
  await expect(words(page)).toContainText("You took 1 skill and 1 command.");
  const on = words(page).getByRole("switch", { name: "Nursery, on for Claude" });
  // its shortcut stands, and Claude names it among its own by now
  expect(await named(page, true)).toEqual(["borrowed/nursery"]);
  await on.click();
  await expect(on).not.toBeChecked();
  expect(existsSync(link)).toBe(false);
  // what is remembered of that, for a moment, brings no second one
  expect(await named(page)).toEqual(["borrowed/nursery"]);
  await words(page).getByRole("button", { name: "On GitHub" }).click();
  await expect
    .poll(() => app.evaluate(() => (globalThis as unknown as { opened: string[] }).opened))
    .toEqual([`https://github.com/someone/nursery/tree/${commit}/nursery`]);
  await words(page).getByRole("button", { name: "Take more of it" }).click();
  await expect(facts).toContainText("It's already in your home");
  await expect(choose(page, "graft")).toBeChecked();
  await choose(page, "mulch").click();
  await inside(page, "Nursery").getByRole("button", { name: "Take it again" }).click();
  await expect.poll(() => readdirSync(at("nursery", "skills")).sort()).toEqual(["graft", "mulch"]);
  // the one before is in the bin, and what was off stays off
  expect(readdirSync(path.join(root, "bin"))).toEqual(["0-nursery"]);
  await expect(on).not.toBeChecked();

  // Out of the home: asked first, then into the bin.
  await words(page).getByRole("button", { name: "Remove it from my home" }).click();
  await page.getByRole("button", { name: "Keep it" }).click();
  await words(page).getByRole("button", { name: "Remove it from my home" }).click();
  await page.getByRole("button", { name: "Move to bin" }).click();
  await expect(row(list(page, "Plugins"), "Nursery")).toHaveCount(0);
  expect(await named(page)).toEqual([]);
  expect(readdirSync(at())).toEqual([]);
  expect(readdirSync(path.join(root, "bin"))).toHaveLength(2);
  await closed(app);
});

test("by a link: a repository with several, one Claude has already, and one that is not there; without Claude's list", async () => {
  github.put("someone/garden", {
    ".claude-plugin/marketplace.json": JSON.stringify({
      plugins: [
        { name: "garden-tools", source: "./tools", description: "For the beds." },
        { name: "seeds", source: "./seeds", description: "For spring." },
      ],
    }),
    "tools/.claude-plugin/plugin.json": JSON.stringify({ name: "garden-tools" }),
    "tools/skills/dig/SKILL.md": skillText("dig", "Digs."),
    "seeds/skills/sow/SKILL.md": skillText("sow", "Sows."),
  });
  github.put("someone/broom", {
    ".mcp.json": JSON.stringify({ mcpServers: { dust: { command: "node", args: ["dust.mjs"] } } }),
    "commands/sweep.md": skillText("", "Sweeps."),
  });
  github.put("someone/meadow", {
    "skills/mow/SKILL.md": skillText("mow", "Mows."),
    // large enough to be held back on its way
    "meadow.bin": randomBytes(400_000),
  });
  const { app, page, places } = await ready(null);
  await list(page).getByRole("button", { name: "+ Add a skill" }).click();
  // the link is what one is asked for first; there is nothing to search in, and so no field for it
  await expect(field(page)).toBeFocused();
  await expect(word(page)).toHaveCount(0);
  await settled(page);
  await page.screenshot(picture("add"));
  await field(page).fill("just words");
  await list(page).getByRole("button", { name: "Look" }).click();
  await expect(words(page)).toContainText("That isn't a link to a repository on GitHub.");

  // pasted, it is looked at at once
  await paste(field(page), " https://github.com/someone/garden\n");
  await expect(field(page)).toHaveValue("github.com/someone/garden");
  const several = inside(page, "someone/garden");
  await expect(several.getByRole("listitem")).toHaveText(["garden-tools", "seeds"]);
  await row(several, "garden-tools").getByRole("button").click();
  const facts = words(page).locator(".toolbox-facts");
  await expect(facts).toContainText("Garden tools is already on in Claude.");
  await expect(facts).toContainText("nobody reviewed it.");
  await expect(facts).toContainText("No licence. The maker hasn't said");
  // a single thing is chosen already
  await expect(choose(page, "dig")).toBeChecked();

  await field(page).fill("someone/gone");
  await page.keyboard.press("Enter");
  await expect(words(page)).toContainText("GitHub doesn't show this repository to your computer.");
  // straight into one of them, by the folder in the link
  await field(page).fill("https://github.com/someone/garden/tree/main/seeds/skills/sow");
  await page.keyboard.press("Enter");
  await expect(choose(page, "sow")).toBeChecked();
  // that one skill came with a plugin already
  await expect(facts).toContainText("Seeds is already on in Claude.");
  await inside(page, "Sow").getByRole("button", { name: "Take it" }).click();
  await expect(words(page)).toContainText("borrowed/sow/skills/sow");
  expect(readdirSync(at("sow", "skills", "sow"))).toEqual(["SKILL.md"]);

  // One that is on its way while I go elsewhere and come back: it arrives all the same.
  const rail = page.getByRole("navigation", { name: "MY.UX" });
  await list(page).getByRole("button", { name: "+ Add a skill" }).click();
  github.now.hold = true;
  await paste(field(page), "https://github.com/someone/meadow");
  await expect(page.getByRole("button", { name: "Looking…" })).toBeVisible();
  await rail.getByRole("button", { name: /^Modules/ }).click();
  await expect(field(page)).toHaveCount(0);
  await rail.getByRole("button", { name: "Toolbox" }).click();
  await page.mouse.move(640, 815);
  await expect(field(page)).toHaveValue("github.com/someone/meadow");
  await expect(page.getByRole("button", { name: "Looking…" })).toBeVisible();
  github.letGo();
  await expect(choose(page, "mow")).toBeChecked();

  // One without a skill, and with a connector that starts a program here: told before it is taken.
  await field(page).fill("https://github.com/someone/broom");
  await page.keyboard.press("Enter");
  await expect(facts).toContainText("One connector starts a program on this computer.");
  await expect(facts).toContainText("node dust.mjs");
  await expect(facts).not.toContainText("Nothing in it runs by itself.");
  await settled(page);
  await page.screenshot(picture("starts"));
  await choose(page, "/sweep").click();
  await inside(page, "Broom").getByRole("button", { name: "Take it" }).click();
  await expect(words(page)).toContainText("You took 1 command.");
  // Codex is given skills alone: there is a switch for it only where there is one
  mkdirSync(path.join(places, ".codex"));
  await page.getByRole("button", { name: "Refresh" }).click();
  const plugins = list(page, "Plugins");
  await expect(plugins.getByRole("switch", { name: "Sow, on for Codex and Gemini" })).toBeVisible();
  await expect(plugins.getByRole("switch", { name: "Broom, on for Claude" })).toBeChecked();
  await expect(plugins.getByRole("switch", { name: "Broom, on for Codex and Gemini" })).toHaveCount(
    0,
  );
  await closed(app);
});
