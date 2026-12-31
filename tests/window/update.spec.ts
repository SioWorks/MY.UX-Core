import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { type ElectronApplication, expect, type Page, test } from "@playwright/test";
import { type MadeUpGitHub, madeUpGitHub } from "../github/github";
import { settled, sized, start } from "./launch";

// CHECK FOR UPDATES, under the name MY.UX: GitHub asked only when it is pressed, from a made-up one;
// what a newer version brings, shown before it is taken; "Update now" closes MY.UX with the number
// its starter waits for, and nothing typed is lost by it; after that the menu says what became of it.

const CORE = "SioWorks/MY.UX-Core";
let root: string;
let folder: string;
let home: string;
let github: MadeUpGitHub;
const changes = (...versions: [string, string][]) =>
  `# What each version brings\n\n${versions.map(([v, line]) => `## ${v}\n\n- ${line}\n`).join("\n")}`;
/** MY.UX in a folder as it is fetched: its card, and the built program led to from there. */
const files = (version: string, ...brings: [string, string][]) => ({
  "package.json": JSON.stringify({
    name: "my-ux",
    productName: "MY.UX",
    version,
    type: "module",
    main: "start.mjs",
  }),
  "start.mjs": `import ${JSON.stringify(pathToFileURL(path.resolve("out/main/index.js")).href)};\n`,
  "CHANGES.md": changes(...brings, ["0.3.0", "GitHub, a module."]),
});

test.beforeEach(async () => {
  root = mkdtempSync(path.join(tmpdir(), "my-ux-update-"));
  github = await madeUpGitHub();
  github.put(CORE, files("0.3.0"));
  folder = path.join(root, "copy");
  // straight from its folder: its server answers from this very process, which waits here
  github.git(root, "clone", "--quiet", path.join(github.root, `${CORE}.git`), folder);
  home = path.join(root, "Mine");
  mkdirSync(path.join(home, "brains", "Garden"), { recursive: true });
  mkdirSync(path.join(home, "parts"));
  writeFileSync(path.join(home, "brains", "Garden", "Beans.md"), "Beans\n");
  writeFileSync(path.join(home, "my.ux.json"), '{ "format": 1, "off": ["breaks"] }\n');
  mkdirSync(path.join(root, "user"));
  writeFileSync(path.join(root, "user", "computer.json"), JSON.stringify({ home }));
});
test.afterEach(async () => {
  await github.close();
  rmSync(root, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });
});

/** As its starter starts it, unless said otherwise. */
const open = async (more: Record<string, string> = {}) => {
  const run = await start([folder, `--user-data-dir=${path.join(root, "user")}`], {
    ...github.settings,
    MYUX_STARTER: "1",
    ...more,
  });
  await sized(run.app, 1280, 820);
  await expect(run.page.locator('#shell[data-home="ready"]')).toBeAttached();
  return run;
};
const name = (page: Page) => page.getByRole("button", { name: /^MY\.UX/ });
const menu = (page: Page) => page.getByRole("dialog", { name: "MY.UX", exact: true });
const check = (page: Page) => menu(page).getByRole("button", { name: "Check for updates" });
/** The number the program ends with. */
const ended = (app: ElectronApplication) =>
  new Promise<number | null>((done) => app.process().once("exit", done));

test("checked, shown and taken: MY.UX closes for its starter, and what was typed is kept", async () => {
  let { app, page } = await open();
  await name(page).click();
  await expect(menu(page)).toContainText("0.3.0");
  await expect(menu(page)).toContainText("the version you have");
  // nothing newer yet
  await check(page).click();
  await expect(menu(page)).toContainText("the newest version");
  await expect(menu(page).getByRole("button", { name: "Update now" })).toHaveCount(0);

  // released meanwhile, two versions on
  github.goOn(CORE, files("0.3.1", ["0.3.1", "The bar is one frame."]));
  github.goOn(CORE, files("0.3.2", ["0.3.2", "A small fix."], ["0.3.1", "The bar is one frame."]));
  await check(page).click();
  await expect(menu(page)).toContainText("0.3.2");
  await expect(menu(page)).toContainText("you have 0.3.0");
  await expect(menu(page).getByRole("region", { name: "What 0.3.2 brings" })).toContainText(
    "A small fix.",
  );
  await expect(menu(page).getByRole("region", { name: "What 0.3.1 brings" })).toContainText(
    "The bar is one frame.",
  );
  await expect(menu(page)).not.toContainText("GitHub, a module.");
  await settled(page);
  await page.screenshot({ path: test.info().outputPath(`update-${process.platform}.png`) });
  // put away, the name still says that there is one
  await page.keyboard.press("Escape");
  await expect(menu(page)).toHaveCount(0);
  await expect(name(page)).toContainText("a new version");

  // words not saved, and Update now
  await page
    .getByRole("navigation", { name: "MY.UX" })
    .getByRole("button", { name: /^Desk/ })
    .click();
  await page
    .getByRole("list", { name: "The brain Garden" })
    .getByRole("button", { name: "Beans", exact: true })
    .click();
  const note = page.getByRole("textbox", { name: "The note" });
  await expect(note).toHaveText("Beans");
  await note.press("ControlOrMeta+a");
  await page.keyboard.insertText("Beans, not saved");
  await expect(page.getByText("Not saved", { exact: true })).toBeVisible();
  await name(page).click();
  const code = ended(app);
  await menu(page).getByRole("button", { name: "Update now" }).click();
  expect(await code).toBe(75);
  // it has written nothing into its own folder itself
  expect(github.git(folder, "status", "--porcelain")).toBe("");

  // what the starter does then; and the start after it says what came, once
  github.git(folder, "merge", "--quiet", "--ff-only", "refs/myux/next");
  const up = path.join(root, "up");
  ({ app, page } = await open({ MYUX_TOLD: '{"from":"0.3.0"}', MYUX_UP: up }));
  expect(existsSync(up)).toBe(true);
  await expect(menu(page)).toContainText("0.3.2");
  await expect(menu(page)).toContainText("up to date");
  await expect(menu(page)).toContainText("The bar is one frame.");
  await page.keyboard.press("Escape");
  await expect(menu(page)).toHaveCount(0);
  await page
    .getByRole("navigation", { name: "MY.UX" })
    .getByRole("button", { name: /^Desk/ })
    .click();
  await expect(page.getByRole("textbox", { name: "The note" })).toHaveText("Beans, not saved");
  // told once: another window says nothing by itself, and still has it in the menu
  await page.reload();
  await expect(page.getByRole("region", { name: "Deck" })).toBeVisible();
  await settled(page);
  await expect(menu(page)).toHaveCount(0);
  await name(page).click();
  await expect(menu(page)).toContainText("The bar is one frame.");
  await app.close();
});

test("what stands in the way is said, and nothing offered that cannot be done", async () => {
  github.goOn(CORE, files("0.3.1", ["0.3.1", "The bar is one frame."]));
  const update = (page: Page) => menu(page).getByRole("button", { name: "Update now" });
  // an update that did not come to it: the old version says so by itself
  let { app, page } = await open({ MYUX_TOLD: '{"failed":"broken","wanted":"0.3.1"}' });
  await expect(menu(page).getByRole("status")).toHaveText(
    "0.3.1 wasn't installed. It couldn't be built.",
  );
  // GitHub out of reach
  github.now.answer = 503;
  await check(page).click();
  await expect(menu(page).getByRole("status")).toContainText("GitHub didn't answer.");
  github.now.answer = 0;
  await check(page).click();
  await expect(update(page)).toBeVisible();
  await app.close();

  // changed by hand
  writeFileSync(path.join(folder, "CHANGES.md"), "Mine\n");
  ({ app, page } = await open());
  await name(page).click();
  await check(page).click();
  await expect(menu(page).getByRole("status")).toContainText("changed by hand");
  await expect(update(page)).toHaveCount(0);
  await app.close();

  // downloaded without git
  rmSync(path.join(folder, ".git"), { recursive: true, force: true, maxRetries: 8 });
  ({ app, page } = await open());
  await name(page).click();
  await check(page).click();
  await expect(menu(page).getByRole("status")).toContainText("downloaded without git");
  await expect(update(page)).toHaveCount(0);
  await expect(menu(page).getByRole("button", { name: "MY.UX on GitHub" })).toBeVisible();
  await app.close();
});
