import { randomBytes } from "node:crypto";
import {
  existsSync,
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
import { type ElectronApplication, expect, type Page, test } from "@playwright/test";
import { GITHUB_LINE } from "../../src/shared/github";
import { answerOf, HEAD, listOf, newsOf, OLDER } from "../github/answers";
import { type MadeUpGitHub, madeUpGitHub } from "../github/github";
import { launch, makeHome, settled, sized, withGh } from "./launch";

// THE CHECK: GitHub, a module with a tab of its own. Read about, added to a home — what
// it writes shown before, and only that written — its tab, its page and its tile; taken out again,
// what it added staying; and refused, said and not added, where the home cannot hold it. Then a
// repository fetched from its link, by git itself, from a made-up GitHub on this computer.

let root: string;
test.beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "my-ux-github-"));
});
test.afterEach(() => thrownAway(root));

/** Thrown away as by hand. On Windows a file may be held for a moment, by a program just ended or by git looking at it: tried again, as a hand would. */
const thrownAway = (folder: string) =>
  rmSync(folder, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });

const rail = (page: Page) => page.getByRole("navigation", { name: "MY.UX" });
const tab = (page: Page) => rail(page).getByRole("button", { name: "GitHub" });
const module = (page: Page) => page.getByRole("region", { name: "GitHub", exact: true });
const picture = (name: string) => ({
  path: test.info().outputPath(`${name}-${process.platform}.png`),
});

async function toModule(page: Page): Promise<void> {
  await rail(page)
    .getByRole("button", { name: /^Modules/ })
    .click();
  await page
    .getByRole("region", { name: "Modules" })
    .getByRole("button", { name: "GitHub" })
    .click();
}

test("the module: read about, added, opened, and taken out again", async () => {
  const home = path.join(root, "home");
  const { app, page } = await launch(path.join(root, "user"));
  await makeHome(app, page, home);
  await sized(app, 1280, 820);
  const mark = () => JSON.parse(readFileSync(path.join(home, "my.ux.json"), "utf8"));
  const before = readdirSync(home).sort();
  const rules = () => readFileSync(path.join(home, "AGENTS.md"), "utf8");
  const mine = rules();

  // Until it is added, nothing of it shows.
  await expect(page.getByRole("article", { name: "GitHub" })).toHaveCount(0);
  await expect(tab(page)).toHaveCount(0);
  await toModule(page);
  const adds = module(page).getByRole("region", { name: "What it adds to your home" });
  await expect(adds.getByRole("listitem")).toHaveCount(3);
  await expect(adds).toContainText("parts/github/github.json");
  await expect(adds).toContainText(GITHUB_LINE);
  await expect(adds).not.toContainText(".gitignore");
  expect(readdirSync(home).sort()).toEqual(before);
  expect(rules()).toBe(mine);

  // The home in git, by hand: the line for its .gitignore is shown too, before it is written.
  mkdirSync(path.join(home, ".git"));
  writeFileSync(path.join(home, ".gitignore"), ".DS_Store\n");
  await rail(page).getByRole("button", { name: "Deck" }).click();
  await toModule(page);
  await expect(adds.getByRole("listitem")).toHaveCount(4);
  await expect(adds).toContainText("One line in .gitignore");
  await settled(page);
  await page.screenshot(picture("module"));

  await module(page).getByRole("button", { name: "+ Add to home" }).click();
  await expect(module(page).getByText("Added", { exact: true })).toBeVisible();
  expect(readdirSync(path.join(home, "github"))).toEqual([]);
  expect(readFileSync(path.join(home, ".gitignore"), "utf8")).toBe(".DS_Store\n/github/\n");
  expect(
    JSON.parse(readFileSync(path.join(home, "parts", "github", "github.json"), "utf8")),
  ).toEqual({ format: 1, repositories: [] });
  expect(readdirSync(home).sort()).toEqual([...before, ".git", ".gitignore", "github"].sort());
  // one line more in AGENTS.md, under the one that names `parts/`, and marked as not the person's own
  const parts = /^- `parts\/` — .*$/m.exec(mine)?.[0] ?? "";
  expect(rules()).toBe(mine.replace(parts, `${parts}\n${GITHUB_LINE}`));
  const written = await page.evaluate(() => window.myux.notes.written());
  expect(written.ok && written.value.map((w) => [w.path, w.places[0]?.why])).toEqual([
    ["AGENTS.md", "GitHub added"],
  ]);
  expect(mark().added).toEqual(["github"]);

  // Its page: the way, its three stops in their order.
  await module(page).getByRole("button", { name: "Open", exact: true }).click();
  await expect(tab(page)).toHaveAttribute("aria-current", "page");
  const way = page.getByRole("list", { name: "The way of a repository" });
  await expect(way.getByRole("listitem")).toHaveText([
    "In my home",
    "On my GitHub",
    "Out in the world",
  ]);
  await settled(page);
  await page.screenshot(picture("page"));

  // Its tile on the deck: a press opens the page.
  await rail(page).getByRole("button", { name: "Deck" }).click();
  const tile = page.getByRole("article", { name: "GitHub" });
  await expect(tile).toBeVisible();
  await settled(page);
  await page.screenshot(picture("deck"));
  await tile.getByRole("button", { name: "Open GitHub" }).click();
  await expect(tab(page)).toHaveAttribute("aria-current", "page");

  // In the smallest window every place is still in it, and so is the way.
  await sized(app, 640, 400);
  for (const each of [tab(page), rail(page).getByRole("button", { name: /^Modules/ }), way])
    await expect(each).toBeInViewport({ ratio: 1 });
  await settled(page);
  await page.screenshot(picture("small"));
  await sized(app, 1280, 820);

  // The folder gone — git keeps no empty one — and the line taken out by hand: said, and made again.
  rmSync(path.join(home, "github"), { recursive: true });
  writeFileSync(path.join(home, "AGENTS.md"), mine);
  await toModule(page);
  await expect(adds.getByText("missing")).toHaveCount(2);
  await module(page).getByRole("button", { name: "Add what's missing" }).click();
  await expect(module(page).getByRole("button", { name: "Add what's missing" })).toHaveCount(0);
  await expect(adds.getByText("missing")).toHaveCount(0);
  expect(existsSync(path.join(home, "github"))).toBe(true);
  expect(rules()).toContain(GITHUB_LINE);
  // told in the person's own words, it is told
  writeFileSync(path.join(home, "AGENTS.md"), "My repositories are in `github/`.\n");
  await rail(page).getByRole("button", { name: "Deck" }).click();
  await toModule(page);
  await expect(module(page).getByText("Added", { exact: true })).toBeVisible();
  await expect(adds.getByText("missing")).toHaveCount(0);
  await rail(page).getByRole("button", { name: "Deck" }).click();

  // Taken out: its tab goes; what it added stays, and is known again.
  await toModule(page);
  await module(page).getByRole("button", { name: "Remove" }).click();
  await expect(module(page).getByRole("button", { name: "+ Add to home" })).toBeVisible();
  await expect(tab(page)).toHaveCount(0);
  await expect(adds.getByText("already there")).toHaveCount(4);
  expect(rules()).toBe("My repositories are in `github/`.\n");
  expect(mark().added).toEqual([]);
  expect(existsSync(path.join(home, "github"))).toBe(true);
  expect(existsSync(path.join(home, "parts", "github", "github.json"))).toBe(true);
  expect(readFileSync(path.join(home, ".gitignore"), "utf8")).toBe(".DS_Store\n/github/\n");
  await app.close();
});

test("where a file has the folder's name it is said, and the module is not added", async () => {
  const home = path.join(root, "home");
  const { app, page } = await launch(path.join(root, "user"));
  await makeHome(app, page, home);
  writeFileSync(path.join(home, "github"), "mine");
  await toModule(page);
  await module(page).getByRole("button", { name: "+ Add to home" }).click();
  await expect(module(page).getByRole("status")).toHaveText("There's already one with that name.");
  await expect(module(page).getByRole("button", { name: "+ Add to home" })).toBeEnabled();
  await expect(tab(page)).toHaveCount(0);
  expect(readFileSync(path.join(home, "github"), "utf8")).toBe("mine");
  await app.close();
});

test.describe("a repository fetched from its link", () => {
  let github: MadeUpGitHub;
  let home: string;
  test.beforeEach(async () => {
    home = path.join(root, "home");
    github = await madeUpGitHub();
    github.put("garden/beans", { "README.md": "# Beans\n" });
    github.put(
      "garden/seed-catalogue",
      Object.fromEntries(Array.from({ length: 200 }, (_, i) => [`seed-${i}`, randomBytes(8192)])),
    );
  });
  test.afterEach(() => github.close());

  const start = () => launch(path.join(root, "user"), github.settings);
  const inGitHub = () => readdirSync(path.join(home, "github")).sort();
  const list = () =>
    JSON.parse(readFileSync(path.join(home, "parts", "github", "github.json"), "utf8"));
  const add = (page: Page) => page.getByRole("button", { name: "+ Add from GitHub" });
  const link = (page: Page) =>
    page.getByRole("textbox", { name: "The repository's link on GitHub" });
  const card = (page: Page, name: string) => page.getByRole("article", { name, exact: true });
  const coming = (page: Page) => page.getByRole("progressbar");

  async function added(page: Page): Promise<void> {
    await toModule(page);
    await module(page).getByRole("button", { name: "+ Add to home" }).click();
    await module(page).getByRole("button", { name: "Open", exact: true }).click();
  }
  async function paste(page: Page, words: string): Promise<void> {
    if (!(await link(page).isVisible())) await add(page).click();
    await link(page).fill(words);
    await link(page).press("Enter");
  }
  /** It is under way, some of it here and more to come. */
  async function halfway(page: Page): Promise<void> {
    await expect(coming(page)).toHaveAttribute("data-step", "receiving");
    expect(inGitHub().filter((n) => n.startsWith("."))).toHaveLength(1);
  }

  /** The engine does what it is asked, and says so only a while later, as on a slow computer. */
  const late = (app: ElectronApplication, channel: string) =>
    app.evaluate(({ ipcMain }, channel) => {
      type Answer = (...asked: unknown[]) => Promise<unknown>;
      const { _invokeHandlers: all } = ipcMain as unknown as {
        _invokeHandlers: Map<string, Answer>;
      };
      const answer = all.get(channel);
      if (!answer) throw new Error("Electron keeps its handlers elsewhere now");
      all.set(channel, async (...asked) => {
        const said = await answer(...asked);
        await new Promise((done) => setTimeout(done, 1500));
        Object.assign(globalThis, { answered: true });
        return said;
      });
    }, channel);

  test("pasted, refused, stopped halfway, and there", async () => {
    const { app, page } = await start();
    await makeHome(app, page, home);
    await sized(app, 1280, 820);
    await added(page);

    // The field: at hand at once, and gone again; what is no link is said, what was typed staying.
    await add(page).click();
    await expect(link(page)).toBeFocused();
    await link(page).press("Escape");
    await expect(link(page)).toHaveCount(0);
    await paste(page, "gitlab.com/garden/beans");
    await expect(page.getByRole("status")).toContainText("isn't a link to a repository on GitHub");
    await expect(link(page)).toHaveValue("gitlab.com/garden/beans");

    // One GitHub does not show: said, there still when the page is come back to, and let go of.
    await paste(page, "github.com/garden/nowhere");
    await expect(page.getByRole("status")).toContainText(
      "GitHub doesn't show this repository to your computer",
    );
    await rail(page).getByRole("button", { name: "Deck" }).click();
    await tab(page).click();
    await expect(page.getByRole("status")).toContainText(
      "GitHub doesn't show this repository to your computer",
    );
    await expect(link(page)).toHaveValue("https://github.com/garden/nowhere");
    await settled(page);
    await page.screenshot(picture("not-found"));
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(link(page)).toHaveCount(0);
    expect(inGitHub()).toEqual([]);

    // On its way: how much of it is here, on the line; stopped, nothing of it is left.
    github.now.hold = true;
    await paste(page, "https://github.com/garden/seed-catalogue");
    await halfway(page);
    await expect(coming(page)).toHaveText(/^\d+ %$/);
    await expect(card(page, "seed-catalogue")).toContainText("Downloading");
    await expect(add(page)).toBeDisabled();
    await settled(page);
    await page.screenshot(picture("coming"));
    await card(page, "seed-catalogue").getByRole("button", { name: "Stop" }).click();
    await expect(card(page, "seed-catalogue")).toHaveCount(0);
    await expect(page.getByRole("list", { name: "The way of a repository" })).toBeVisible();
    await expect(link(page)).toHaveCount(0);
    expect(inGitHub()).toEqual([]);
    expect(list().repositories).toEqual([]);

    // There: its folder, its place on the list, its card.
    github.letGo();
    await paste(page, "https://github.com/garden/seed-catalogue");
    await expect(card(page, "seed-catalogue")).toContainText("github/seed-catalogue");
    await paste(page, "git@github.com:garden/beans.git");
    await expect(card(page, "beans")).toContainText("github/beans");
    await expect(card(page, "beans")).toContainText("garden/beans");
    await expect(link(page)).toHaveCount(0);
    expect(inGitHub()).toEqual(["beans", "seed-catalogue"]);
    expect(readFileSync(path.join(home, "github", "beans", "README.md"), "utf8")).toMatch(
      /^# Beans\r?\n$/,
    );
    expect(list().repositories).toEqual([
      { name: "seed-catalogue", link: "https://github.com/garden/seed-catalogue" },
      { name: "beans", link: "https://github.com/garden/beans" },
    ]);
    await settled(page);
    await page.screenshot(picture("there"));

    // In the smallest window a repository is still read whole.
    await sized(app, 640, 400);
    await expect(card(page, "beans")).toBeInViewport({ ratio: 1 });
    await settled(page);
    await page.screenshot(picture("there-small"));
    await app.close();
  });

  test("the field opened for the next link, the moment a repository is there, stays", async () => {
    const { app, page } = await start();
    await makeHome(app, page, home);
    await added(page);
    // the engine's last word on a fetch comes late, as on a slow computer: the repository is seen before it
    await late(app, "myux:github:fetch");
    await paste(page, "garden/beans");
    await expect(card(page, "beans")).toContainText("github/beans");
    // the old field does not come back for a moment, to be typed into and lost
    expect(await link(page).isVisible()).toBe(false);
    await add(page).click();
    await link(page).fill("garden/seed-catalogue");
    await expect
      .poll(() => app.evaluate(() => (globalThis as { answered?: boolean }).answered))
      .toBe(true);
    // a moment for the page to hear of it
    await page.evaluate(() => new Promise((done) => setTimeout(done, 300)));
    await expect(link(page)).toHaveValue("garden/seed-catalogue");
    await link(page).press("Enter");
    await expect(card(page, "seed-catalogue")).toContainText("github/seed-catalogue");
    await expect(link(page)).toHaveCount(0);
    await app.close();
  });

  test("the list on another computer; and MY.UX closed, or gone, while a repository comes", async () => {
    let { app, page } = await start();
    await makeHome(app, page, home);
    await added(page);
    await paste(page, "garden/beans");
    await expect(card(page, "beans")).toContainText("github/beans");

    // Closed halfway: git is ended, and nothing of the repository is left.
    github.now.hold = true;
    await paste(page, "garden/seed-catalogue");
    await halfway(page);
    const closed = app.waitForEvent("close");
    await app.evaluate(({ app }) => app.quit()).catch(() => undefined);
    await closed;
    expect(inGitHub()).toEqual(["beans"]);

    // Gone from one moment to the next, as in a power cut: cleared away at the next start.
    ({ app, page } = await start());
    await tab(page).click();
    await paste(page, "garden/seed-catalogue");
    await halfway(page);
    // On Windows the check knows only the shell MY.UX was started from, which can go without it: it
    // is asked for its own number. Elsewhere all of it goes at once, its helpers too, which on
    // Linux outlive the one that is killed.
    const started = app.process();
    const itself = await app.evaluate(() => process.pid);
    const gone = new Promise((done) => started.once("exit", done));
    process.kill(process.platform === "win32" ? itself : -(started.pid ?? 0), "SIGKILL");
    await gone;
    expect(inGitHub()).toHaveLength(2);

    // The home carried to another computer: the list came along, the repositories did not.
    thrownAway(path.join(home, "github", "beans"));
    github.letGo();
    ({ app, page } = await start());
    await expect.poll(inGitHub).toEqual([]);
    await tab(page).click();
    await expect(card(page, "beans")).toContainText("Not on this computer");
    await settled(page);
    await page.screenshot(picture("away"));
    // a folder of its name put there meanwhile: it is not taken off the list, and why is said
    mkdirSync(path.join(home, "github", "beans"));
    await card(page, "beans").getByRole("button", { name: "Remove from the list" }).click();
    await expect(page.getByRole("status")).toContainText("already in your home");
    thrownAway(path.join(home, "github", "beans"));
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await card(page, "beans").getByRole("button", { name: "Download" }).click();
    await expect(card(page, "beans")).toContainText("github/beans");
    expect(inGitHub()).toEqual(["beans"]);
    expect(list().repositories).toHaveLength(1);

    // Its folder thrown away by hand: seen when the window is come back to, and off the list with a press.
    thrownAway(path.join(home, "github", "beans"));
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await card(page, "beans").getByRole("button", { name: "Remove from the list" }).click();
    await expect(card(page, "beans")).toHaveCount(0);
    expect(list().repositories).toEqual([]);
    await app.close();
  });

  test("what waits on its way, a repository opened, and its newest got", async () => {
    github.put("garden/notes", {
      "AGENTS.md": "Rules for the garden.\n",
      "README.md":
        '<p align="center"><img src="x.svg"></p>\n\n# Garden notes\n\nWhat grows where.\n',
    });
    const { app, page } = await start();
    await makeHome(app, page, home);
    await sized(app, 1440, 900);
    await added(page);
    await paste(page, "garden/notes");
    const notes = card(page, "notes");
    await expect(notes).toContainText("Nothing to commit");
    await expect(notes).toContainText("nothing to push");
    await expect(notes).toContainText("The same as here");

    // Somebody at work in it: seen when the window is come back to.
    const repository = path.join(home, "github", "notes");
    const back = () => page.evaluate(() => window.dispatchEvent(new Event("focus")));
    writeFileSync(path.join(repository, "beds.md"), "One.\n");
    github.git(repository, "add", "-A");
    github.git(repository, "commit", "-q", "-m", "The first bed");
    writeFileSync(path.join(repository, "beds.md"), "One, and two.\n");
    writeFileSync(path.join(repository, "a plan.md"), "Beans.\n");
    await back();
    await expect(notes).toContainText("2 files to commit");
    await expect(notes).toContainText("1 to push");
    await expect(notes).toContainText("Behind this computer");

    // Opened: what changed, what an AI reads, its README without what was made for GitHub's page.
    const name = notes.getByRole("button", { name: "notes", exact: true });
    await name.click();
    await expect(name).toHaveAttribute("aria-expanded", "true");
    await expect(notes.getByRole("list", { name: "Not committed" })).toContainText("a plan.md");
    const commits = notes.getByRole("list", { name: "Commits" }).getByRole("listitem");
    await expect(commits).toHaveCount(2);
    await expect(commits.first()).toContainText("The first bed");
    await expect(commits.first()).toContainText("to push");
    await expect(commits.last()).not.toContainText("to push");
    const reads = notes.getByRole("region", { name: "What an AI reads when it starts here" });
    await expect(reads.getByRole("listitem")).toHaveText([
      /My home's rules.*Claude/,
      /AGENTS\.md.*not Claude/,
    ]);
    await expect(reads).toContainText("@AGENTS.md");
    const readme = notes.getByRole("region", { name: "README.md" });
    await expect(readme.getByRole("heading", { name: "Garden notes" })).toBeVisible();
    await expect(readme).not.toContainText("<");
    await settled(page);
    await page.screenshot(picture("open"));

    // Its folder and its page are opened by the computer's own programs: these, and no other.
    await app.evaluate(({ shell }) => {
      const opened: string[] = [];
      Object.assign(globalThis, { opened });
      shell.showItemInFolder = (at: string) => void opened.push(at);
      // never: a Mac would start a folder whose name ends in .app
      shell.openPath = async (at: string) => {
        opened.push(`started: ${at}`);
        return "";
      };
      shell.openExternal = async (url: string) => void opened.push(url);
    });
    const opened = () => app.evaluate(() => (globalThis as unknown as { opened: string[] }).opened);
    // one after the other: pressed at once, a slow computer may answer the second first
    await notes.getByRole("button", { name: "Show the folder" }).click();
    await expect.poll(opened).toEqual([realpathSync.native(repository)]);
    await notes.getByRole("button", { name: "Open on GitHub" }).click();
    await expect
      .poll(opened)
      .toEqual([realpathSync.native(repository), "https://github.com/garden/notes"]);

    // New on GitHub, and one of its files in the way here: said, the file as it was.
    github.git(repository, "push", "-q", "origin", "main");
    github.goOn("garden/notes", { "beds.md": "Three.\n" });
    await notes.getByRole("button", { name: "Get the latest" }).click();
    await expect(notes.getByRole("status")).toContainText("would overwrite files you changed here");
    await expect(notes).toContainText("1 new there");
    await expect(notes).toContainText("Ahead of this computer");
    expect(readFileSync(path.join(repository, "beds.md"), "utf8")).toBe("One, and two.\n");
    // out of the way, it comes
    rmSync(path.join(repository, "a plan.md"));
    github.git(repository, "checkout", "-q", "--", "beds.md");
    await notes.getByRole("button", { name: "Get the latest" }).click();
    await expect(notes).toContainText("The same as here");
    await expect(notes.getByRole("status")).toHaveCount(0);
    await expect(commits).toHaveCount(3);
    expect(readFileSync(path.join(repository, "beds.md"), "utf8")).toMatch(/^Three\.\r?\n$/);

    // On the deck: what waits, by its repository; the page as it was left when it is come back to.
    writeFileSync(path.join(repository, "one more.md"), "More.\n");
    await rail(page).getByRole("button", { name: "Deck" }).click();
    const tile = page.getByRole("article", { name: "GitHub" });
    await expect(tile.getByRole("listitem")).toHaveText([/^notes1/]);
    await expect(tile).toContainText("1 file to commit: one more.md");
    await tile.getByRole("button", { name: "notes", exact: true }).click();
    await expect(name).toHaveAttribute("aria-expanded", "true");
    await sized(app, 640, 400);
    await expect(notes.getByRole("button", { name: "Open on GitHub" })).toBeAttached();
    await settled(page);
    await page.screenshot(picture("open-small"));
    await app.close();
  });

  test("what GitHub knows: the checks, the live version, the releases; and nobody signed in", async () => {
    const check = (name: string, conclusion: string) => ({ name, status: "COMPLETED", conclusion });
    const site = { environment: "Production", commitOid: HEAD, state: "SUCCESS" };
    github.tell(
      "garden/beans",
      answerOf({
        words: "Beans, bed by bed",
        isPrivate: true,
        home: "https://beans.example/",
        checks: [check("build", "SUCCESS"), check("test", "SUCCESS")],
        deployments: [site],
        releases: [{ tag: "v2", name: "Two" }, { tag: "v1" }],
      }),
    );
    github.tell("garden/seed-catalogue", answerOf({ parent: "orchard/seeds" }));
    let { app, page } = await launch(path.join(root, "user"), github.withGh);
    await withGh(app, github.answers);
    await makeHome(app, page, home);
    await sized(app, 1440, 960);
    await added(page);
    await paste(page, "garden/seed-catalogue");
    const seeds = card(page, "seed-catalogue");
    await expect(seeds).toContainText("orchard/seeds");
    await paste(page, "garden/beans");
    const beans = card(page, "beans");
    await expect(beans).toContainText("Beans, bed by bed");
    await expect(beans).toContainText("private");
    await expect(beans).toContainText("2 checks passed");
    await expect(beans).toContainText("beans.example");
    await expect(beans).toContainText("this version since");
    // one nothing is known of out there has no stop there
    await expect(seeds).not.toContainText("since");
    await settled(page);
    await page.screenshot(picture("known"));

    // Opened: the releases; every address opened is one the engine was told.
    await beans.getByRole("button", { name: "beans", exact: true }).click();
    await expect(beans.getByRole("list", { name: "Releases" }).getByRole("listitem")).toHaveCount(
      2,
    );
    await app.evaluate(({ shell }) => {
      const opened: string[] = [];
      Object.assign(globalThis, { opened });
      shell.openExternal = async (url: string) => void opened.push(url);
    });
    for (const name of ["Open the release", "Open beans.example"])
      await beans.getByRole("button", { name }).click();
    await expect
      .poll(() => app.evaluate(() => (globalThis as unknown as { opened: string[] }).opened))
      .toEqual(["https://github.com/garden/beans/releases/tag/v2", "https://beans.example/"]);

    // Something pushed: GitHub is asked at once, though its last answer still holds.
    const repository = path.join(home, "github", "beans");
    const back = () => page.evaluate(() => window.dispatchEvent(new Event("focus")));
    writeFileSync(path.join(repository, "new.md"), "New.\n");
    github.git(repository, "add", "-A");
    github.git(repository, "commit", "-q", "-m", "New");
    await back();
    await expect(beans).toContainText("1 to push");
    github.tell(
      "garden/beans",
      answerOf({
        home: "https://beans.example/",
        overall: "FAILURE",
        checks: [check("build", "SUCCESS"), check("test", "FAILURE")],
        deployments: [
          { ...site, state: "ERROR" },
          { ...site, commitOid: OLDER },
        ],
      }),
    );
    await back();
    await expect(beans).toContainText("2 checks passed");
    github.git(repository, "push", "-q", "origin", "main");
    await back();
    await expect(beans).toContainText("1 of 2 checks failed");
    await expect(beans).toContainText("the latest version didn't get there");
    await rail(page).getByRole("button", { name: "Deck" }).click();
    await expect(page.getByRole("article", { name: "GitHub" })).toContainText(
      "1 of 2 checks failed",
    );
    await app.close();

    // Nobody signed in: said once, over the page; the rest of the way stands.
    ({ app, page } = await start());
    await tab(page).click();
    await expect(card(page, "beans")).toContainText("The same as here");
    await expect(card(page, "beans")).not.toContainText("beans.example");
    await expect(page.getByRole("button", { name: "Sign in to GitHub" })).toBeVisible();
    await expect(page.getByRole("button", { name: "+ New repository" })).toHaveCount(0);
    await add(page).click();
    await expect(page.getByRole("note")).toContainText("MY.UX gets your repositories");
    await expect(page.getByRole("region", { name: "Mine" })).toHaveCount(0);
    await settled(page);
    await page.screenshot(picture("signed-out"));
    await app.close();
  });

  test("the home itself, on GitHub too, stands first, and is not fetched into itself", async () => {
    const { app, page } = await start();
    await makeHome(app, page, home);
    await sized(app, 1440, 900);
    // the home put on GitHub by hand
    const own = (...args: string[]) => github.git(home, ...args);
    github.git(github.root, "init", "-q", "--bare", "-b", "main", "garden/home.git");
    own("init", "-q", "-b", "main");
    own("remote", "add", "origin", "https://github.com/garden/home");
    await added(page);
    own("add", "-A");
    own("commit", "-q", "-m", "My home, begun");
    own("push", "-q", "-u", "origin", "main");
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    const itself = card(page, "home");
    await expect(itself).toContainText("Nothing to commit");
    await expect(itself).toContainText("the home itself");
    await expect(itself).toContainText("garden/home");
    await expect(itself).toContainText("The same as here");
    await expect(itself).not.toContainText("on main");
    await expect(itself.getByRole("button", { name: "Remove from the list" })).toHaveCount(0);

    // Its link pasted: said, and nothing fetched.
    await paste(page, "https://github.com/garden/home");
    await expect(page.getByRole("status")).toContainText("That's your home itself");
    await page.getByRole("button", { name: "Cancel" }).click();
    expect(inGitHub()).toEqual([]);

    // A repository under it; what is written in the home waits at the home, and at it alone.
    await paste(page, "garden/beans");
    await expect(card(page, "beans")).toContainText("github/beans");
    writeFileSync(path.join(home, "AGENTS.md"), "My rules.\n");
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(itself).toContainText("2 files to commit");
    await expect(card(page, "beans")).toContainText("Nothing to commit");
    await expect(page.getByRole("list", { name: "Repositories" }).getByRole("article")).toHaveCount(
      2,
    );
    expect(
      await page.getByRole("article").evaluateAll((all) => all.map((a) => a.ariaLabel)),
    ).toEqual(["home", "beans"]);
    await itself.getByRole("button", { name: "home", exact: true }).click();
    await expect(itself.getByRole("list", { name: "Not committed" })).toContainText("AGENTS.md");
    const reads = itself.getByRole("region", { name: "What an AI reads when it starts here" });
    await expect(reads.getByRole("listitem")).toHaveText([/^1CLAUDE\.md/, /^2AGENTS\.md/]);
    await settled(page);
    await page.screenshot(picture("home"));
    await rail(page).getByRole("button", { name: "Deck" }).click();
    const tile = page.getByRole("article", { name: "GitHub" });
    await expect(tile.getByRole("listitem").first()).toHaveText(/^home2/);
    await expect(tile).toContainText("2 files to commit: ");
    await app.close();
  });

  test("chosen from one's own on GitHub: looked through, narrowed, fetched, known again", async () => {
    github.tell(
      "mine",
      listOf(
        [
          { name: "seed-catalogue", words: "Every seed there is", isPrivate: true },
          { name: "beans", words: "Bed by bed" },
          { name: "site", owner: "the-firm", atRest: true },
          ...Array.from({ length: 30 }, (_, i) => ({ name: `plan-${i}`, words: "A plan" })),
        ],
        "two",
      ),
    );
    github.tell("mine/two", listOf([{ name: "almanac", from: "fields/almanac" }]));
    const { app, page } = await launch(path.join(root, "user"), github.withGh);
    await withGh(app, github.answers);
    await makeHome(app, page, home);
    await sized(app, 1440, 900);
    await added(page);
    await add(page).click();
    const mine = page.getByRole("region", { name: "Mine" });
    const forked = page.getByRole("region", { name: "Forked" });
    await expect(mine.getByRole("listitem")).toHaveCount(33);
    await expect(mine.getByRole("heading")).toHaveText("Mine 33");
    await expect(mine.getByRole("listitem").first()).toContainText("private · Every seed there is");
    await expect(mine.getByRole("listitem").nth(2)).toContainText("the-firm/site");
    await expect(mine.getByRole("listitem").nth(2)).toContainText("archived");
    await expect(forked.getByRole("listitem")).toHaveText([/^almanac.*from fields\/almanac/]);
    await settled(page);
    await page.screenshot(picture("choose"));
    // in the smallest window both kinds can still be reached
    await sized(app, 640, 400);
    const last = forked.getByRole("button", { name: "Download almanac" });
    // with the wheel, as a hand would: a script can move what a hand cannot
    await mine.getByRole("heading").hover();
    await expect
      .poll(async () => {
        await page.mouse.wheel(0, 700);
        return last.evaluate((b) => {
          const { left, top, height } = b.getBoundingClientRect();
          return document.elementFromPoint(left + 8, top + height / 2) === b;
        });
      })
      .toBe(true);
    await sized(app, 1440, 900);
    // looked at, and nothing came in by it
    expect(inGitHub()).toEqual([]);
    expect(list().repositories).toEqual([]);

    // Narrowed by words, of its name or of what it says of itself; one left over, Enter fetches it.
    const go = page.getByRole("button", { name: "Download", exact: true });
    await link(page).fill("plan");
    await expect(mine.getByRole("heading")).toHaveText("Mine 30 of 33");
    await expect(go).toBeDisabled();
    await link(page).fill("seed every");
    await expect(mine.getByRole("listitem")).toHaveCount(1);
    await link(page).press("Enter");
    await expect(card(page, "seed-catalogue")).toContainText("github/seed-catalogue");
    await expect(link(page)).toHaveCount(0);

    // Chosen by its button; what is here is known, and offered no more.
    await add(page).click();
    await expect(mine.getByRole("listitem").first()).toContainText("in your home");
    await expect(mine.getByRole("button", { name: "Download seed-catalogue" })).toHaveCount(0);
    await mine.getByRole("button", { name: "Download beans" }).click();
    await expect(card(page, "beans")).toContainText("github/beans");
    expect(inGitHub()).toEqual(["beans", "seed-catalogue"]);

    // A link to any other still goes, though none of one's own answers to it.
    await add(page).click();
    await link(page).fill("github.com/somebody/else");
    await expect(mine.getByRole("listitem")).toHaveCount(33);
    await go.click();
    await expect(page.getByRole("status")).toContainText("GitHub doesn't show this repository");
    await app.close();
  });

  test("a fork ends at its original, with what is new there; one that is live itself does not", async () => {
    const site = { environment: "Production", commitOid: HEAD, state: "SUCCESS" };
    github.tell(
      "mine",
      listOf([
        { name: "beans", from: "orchard/beans" },
        { name: "seed-catalogue", from: "orchard/seeds" },
        { name: "moss", from: "forest/moss" },
      ]),
    );
    // its address is its original's, taken over with the fork
    github.tell("garden/beans", answerOf({ parent: "orchard/beans", home: "orchard.example" }));
    github.tell("news/garden/beans", newsOf(14));
    github.tell(
      "garden/seed-catalogue",
      answerOf({ parent: "orchard/seeds", home: "https://seeds.example", deployments: [site] }),
    );
    github.tell("news/garden/seed-catalogue", newsOf(1));
    const { app, page } = await launch(path.join(root, "user"), github.withGh);
    await withGh(app, github.answers);
    await makeHome(app, page, home);
    await sized(app, 1440, 960);
    await added(page);
    await add(page).click();
    const forked = page.getByRole("region", { name: "Forked" }).getByRole("listitem");
    await expect(forked.nth(0)).toContainText("from orchard/beans · 14 new there");
    await expect(forked.nth(1)).toContainText("from orchard/seeds · 1 new there");
    // one GitHub cannot compare claims nothing
    await expect(forked.nth(2)).not.toContainText("new there");
    await page.getByRole("button", { name: "Download beans" }).click();

    const beans = card(page, "beans");
    await expect(beans).toContainText("My copy");
    await expect(beans).toContainText("14 new there");
    await expect(beans).toContainText("The original");
    await expect(beans).toContainText("orchard/beans");
    await expect(beans).not.toContainText("orchard.example");
    await paste(page, "garden/seed-catalogue");
    const seeds = card(page, "seed-catalogue");
    await expect(seeds).toContainText("seeds.example");
    await expect(seeds).toContainText("forked from orchard/seeds");
    await expect(seeds).toContainText("1 new there");
    await expect(seeds).not.toContainText("The original");
    await settled(page);

    // Opened: the last of what is new there, and the pages of both.
    await beans.getByRole("button", { name: "beans", exact: true }).click();
    const news = beans.getByRole("list", { name: "New in the original" }).getByRole("listitem");
    await expect(news).toHaveText([/^Seed 14/, /^Seed 13/, /^Seed 12/]);
    await page.screenshot(picture("forked"));
    await app.evaluate(({ shell }) => {
      const opened: string[] = [];
      Object.assign(globalThis, { opened });
      shell.openExternal = async (url: string) => void opened.push(url);
    });
    for (const name of ["Open the original", "See what's new there"])
      await beans.getByRole("button", { name }).click();
    await expect
      .poll(() => app.evaluate(() => (globalThis as unknown as { opened: string[] }).opened))
      .toEqual([
        "https://github.com/orchard/beans",
        "https://github.com/garden/beans/compare/main...orchard:main",
      ]);
    await app.close();
  });

  test("followed: put on the page without files, opened, fetched, let go of", async () => {
    github.put("orchard/beans", { "README.md": "# Beans\n" });
    github.tell("mine", listOf([{ name: "garden-notes" }]));
    github.tell(
      "starred",
      listOf([
        { name: "beans", owner: "orchard", version: "2.4", words: "Bed by bed" },
        { name: "moss", owner: "forest", words: "A map" },
        // a star on one's own shows it once, among one's own
        { name: "garden-notes" },
      ]),
    );
    github.tell(
      "orchard/beans",
      answerOf({
        words: "Bed by bed",
        isMine: false,
        releases: [{ tag: "v2.4", name: "Version 2.4" }],
      }),
    );
    github.tell("forest/moss", answerOf({ isMine: false }));
    const { app, page } = await launch(path.join(root, "user"), github.withGh);
    await withGh(app, github.answers);
    await makeHome(app, page, home);
    await sized(app, 1440, 960);
    await added(page);
    await add(page).click();
    const followed = page.getByRole("region", { name: "Starred" });
    await expect(followed.getByRole("heading")).toHaveText("Starred 2");
    await expect(followed.getByRole("listitem").first()).toContainText(
      "orchard/beans · 2.4 · Bed by bed",
    );
    // one after the other, the panel stays; and Enter does the same with the one left over
    const put = (name: string) =>
      followed.getByRole("button", { name: `Add ${name} without files`, exact: true });
    await put("beans").click();
    await expect(put("beans")).toHaveCount(0);
    await expect(followed.getByRole("listitem").first()).toContainText("on the page");
    await link(page).fill("moss");
    await expect(page.getByRole("button", { name: "Add without files", exact: true })).toHaveCount(
      1,
    );
    await link(page).press("Enter");
    await expect(put("moss")).toHaveCount(0);
    await expect(followed.getByRole("listitem")).toContainText("on the page");
    await page.getByRole("button", { name: "Cancel" }).click();
    expect(inGitHub()).toEqual([]);
    expect(list().repositories).toEqual([
      { name: "beans", link: "https://github.com/orchard/beans", followed: true },
      { name: "moss", link: "https://github.com/forest/moss", followed: true },
    ]);

    const beans = card(page, "beans");
    await expect(beans).toContainText("Version 2.4");
    await expect(beans).toContainText("orchard/beans · Dec 20");
    await expect(card(page, "moss")).toContainText("Changed Dec 22");
    // its one stop stands under the last heading
    const middle = async (at: ReturnType<typeof page.locator>) => {
      const box = await at.boundingBox();
      return box ? box.x + box.width / 2 : 0;
    };
    const stop = await middle(beans.locator(".github-point"));
    expect(Math.abs(stop - (await middle(page.getByText("Out in the world"))))).toBeLessThan(4);
    await beans.getByRole("button", { name: "beans", exact: true }).click();
    await expect(beans.getByRole("list", { name: "Releases" })).toContainText("Version 2.4");
    await settled(page);
    await page.screenshot(picture("followed"));
    // in the smallest window its stop stands beside its name, and takes no row of its own
    await sized(app, 640, 400);
    const [name, sign] = await Promise.all(
      [".github-name", ".github-sign"].map((at) => beans.locator(at).boundingBox()),
    );
    expect(sign?.y).toBeLessThan((name?.y ?? 0) + (name?.height ?? 0));
    expect(sign?.x).toBeGreaterThan((name?.x ?? 0) + (name?.width ?? 0) - 1);
    await sized(app, 1440, 960);

    // The deck's tile names it with its version.
    await page.getByRole("button", { name: "Deck", exact: true }).click();
    await expect(page.getByRole("article", { name: "GitHub" })).toContainText("Version 2.4");
    await page
      .getByRole("navigation", { name: "MY.UX" })
      .getByRole("button", { name: "GitHub" })
      .click();

    // Fetched, it is a repository with files; the other goes, and nothing with it.
    await beans.getByRole("button", { name: "Download" }).click();
    await expect(beans).toContainText("github/beans");
    await expect(beans).not.toContainText("followed");
    const moss = card(page, "moss");
    await moss.getByRole("button", { name: "moss", exact: true }).click();
    await moss.getByRole("button", { name: "Remove from the page" }).click();
    await expect(moss).toHaveCount(0);
    expect(inGitHub()).toEqual(["beans"]);
    expect(list().repositories).toEqual([
      { name: "beans", link: "https://github.com/orchard/beans" },
    ]);
    await app.close();
  });

  test("two put on the page one right after the other: no press is lost, on a slow computer too", async () => {
    github.tell("mine", listOf([]));
    github.tell(
      "starred",
      listOf(["beans", "moss", "fern"].map((name) => ({ name, owner: "forest" }))),
    );
    const { app, page } = await launch(path.join(root, "user"), github.withGh);
    await withGh(app, github.answers);
    await makeHome(app, page, home);
    await added(page);
    await late(app, "myux:github:follow");
    await add(page).click();
    const followed = page.getByRole("region", { name: "Starred" });
    const put = (name: string) =>
      followed.getByRole("button", { name: `Add ${name} without files`, exact: true });
    await put("beans").click();
    await link(page).fill("moss");
    await link(page).press("Enter");
    // pressed twice, as one does when nothing seems to happen: it is one wish, and no complaint
    await link(page).press("Enter");
    await link(page).fill("");
    await put("fern").click();
    await expect(followed.getByRole("button")).toHaveCount(0);
    await expect(page.getByRole("status")).toHaveCount(0);
    expect(list().repositories.map((p: { name: string }) => p.name)).toEqual([
      "beans",
      "moss",
      "fern",
    ]);
    await app.close();
  });

  test("signed in from the page: a code shown, turned down once, then allowed; MY.UX hands on nothing", async () => {
    github.tell("garden/beans", answerOf({ words: "Beans, bed by bed" }));
    const says = (name: string) => writeFileSync(path.join(github.answers, name), "");
    says("signed-out");
    const { app, page } = await launch(path.join(root, "user"), github.withGh);
    await withGh(app, github.answers);
    await app.evaluate(({ shell, clipboard }) => {
      const opened: string[] = [];
      Object.assign(globalThis, { opened });
      shell.openExternal = async (url: string) => void opened.push(url);
      clipboard.writeText = async (words: string) => void opened.push(words);
    });
    const opened = () => app.evaluate(() => (globalThis as unknown as { opened: string[] }).opened);
    await makeHome(app, page, home);
    await sized(app, 1440, 900);
    await added(page);
    const signIn = page.getByRole("button", { name: "Sign in to GitHub" });
    // a link GitHub does not show: why it says so leads to signing in, and that opens in its place
    await paste(page, "garden/nowhere");
    await expect(page.getByRole("status")).toContainText("GitHub doesn't show this repository");
    await signIn.click();
    await expect(link(page)).toHaveCount(0);
    const panel = page.getByRole("region", { name: "Sign in to GitHub" });
    await expect(panel).toContainText("MY.UX never sees your password.");
    await panel.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(panel.getByRole("status", { name: "The one-time code" })).toHaveText("AB12-CD34");
    await settled(page);
    await page.screenshot(picture("code"));
    expect(await opened()).toEqual([]);
    await panel.getByRole("button", { name: "Copy the code and open GitHub" }).click();
    await expect.poll(opened).toEqual(["AB12-CD34", "https://github.com/login/device"]);
    says("turned-down");
    await expect(panel).toContainText("The sign-in was turned down");
    rmSync(path.join(github.answers, "turned-down"));
    // begun again, given up: nobody waits any more
    await panel.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(panel).toContainText("AB12-CD34");
    await panel.getByRole("button", { name: "Cancel" }).click();
    await expect(panel).toHaveCount(0);
    await signIn.click();
    await panel.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(panel).toContainText("AB12-CD34");
    says("allowed");
    await expect(page.getByText("Signed in as garden")).toBeVisible();
    await expect(panel).toHaveCount(0);
    await expect(signIn).toHaveCount(0);
    // from then on GitHub answers
    await paste(page, "garden/beans");
    await expect(card(page, "beans")).toContainText("Beans, bed by bed");
    // nothing of the sign-in is in the home
    const all = readdirSync(home, { recursive: true, encoding: "utf8" }).filter((f) =>
      /\.(json|md)$/.test(f),
    );
    for (const f of all) expect(readFileSync(path.join(home, f), "utf8")).not.toContain("AB12");

    // And out again: asked first, with what else is signed out by it.
    await page.getByRole("button", { name: "Sign out" }).click();
    const sure = page.getByRole("alertdialog", { name: "Sign out" });
    await expect(sure).toContainText("This also signs out git and the terminal on this computer.");
    await sure.getByRole("button", { name: "Stay signed in" }).click();
    await expect(page.getByText("Signed in as garden")).toBeVisible();
    await page.getByRole("button", { name: "Sign out" }).click();
    await sure.getByRole("button", { name: "Sign out" }).click();
    await expect(signIn).toBeVisible();
    await expect(page.getByText("Signed in as garden")).toHaveCount(0);
    await app.close();
  });

  test("a new repository: private unless said otherwise; and one for a folder that is here", async () => {
    const { app, page } = await launch(path.join(root, "user"), github.withGh);
    await withGh(app, github.answers);
    await makeHome(app, page, home);
    await sized(app, 1440, 900);
    await added(page);
    const make = page.getByRole("button", { name: "+ New repository" });
    const form = page.getByRole("form", { name: "A new repository" });
    const its = form.getByRole("textbox", { name: "Its name" });
    const go = form.getByRole("button", { name: "Make it" });
    await make.click();
    await expect(go).toBeDisabled();
    await its.fill("Winter plan");
    await form.getByRole("textbox", { name: "What it is, in a sentence" }).fill("What to do");
    await expect(page.getByText("Goes to garden/Winter-plan. Only you can see it.")).toBeVisible();
    await form.getByRole("button", { name: "Public" }).click();
    await expect(page.getByText("Everybody can see it and copy it.")).toBeVisible();
    await form.getByRole("button", { name: "Private" }).click();
    await settled(page);
    await page.screenshot(picture("new"));
    await its.press("Enter");
    // where it does not come, the run says what the page said
    await expect(card(page, "Winter-plan").or(page.getByRole("status")).first()).toContainText(
      "github/Winter-plan",
    );
    await expect(form).toHaveCount(0);
    expect(readFileSync(path.join(home, "github", "Winter-plan", "README.md"), "utf8")).toMatch(
      /^# Winter-plan\r?\n$/,
    );
    const asked = () => readFileSync(path.join(github.answers, "asked"), "utf8");
    expect(asked()).toContain("create Winter-plan --private --description What to do --add-readme");

    // An AI made something in the folder: it gets its place on GitHub, and nothing is sent yet.
    mkdirSync(path.join(home, "github", "my-site"));
    writeFileSync(path.join(home, "github", "my-site", "index.html"), "<h1>Mine</h1>\n");
    await make.click();
    await page.getByRole("button", { name: "my-site", exact: true }).click();
    await expect(its).toHaveValue("my-site");
    await expect(
      page.getByText("Its files stay here until you commit and push them."),
    ).toBeVisible();
    await go.click();
    const site = card(page, "my-site");
    await expect(site).toContainText("1 file to commit");
    await expect(site).toContainText("garden/my-site");
    expect(asked()).toContain("create my-site --private\n");
    // one of that name is there already: said, and what was typed stays
    await make.click();
    await its.fill("my-site");
    await go.click();
    await expect(page.getByRole("status")).toContainText("a repository with that name");
    await expect(its).toHaveValue("my-site");
    await form.getByRole("button", { name: "Cancel" }).click();

    // Its first commit: git does not know whose it is, and is told so by one press.
    await site.getByRole("button", { name: "Commit in my-site" }).click();
    const tray = site.getByRole("form", { name: "Commit" });
    await tray.getByRole("textbox", { name: "What you did, in a sentence" }).fill("My site");
    await tray.getByRole("button", { name: "Commit 1 file" }).click();
    await expect(tray).toContainText("doesn't know yet who you are");
    await tray.getByRole("button", { name: "Use my name from GitHub" }).click();
    await expect(site).toContainText("1 to push");
    expect(github.git(path.join(home, "github", "my-site"), "log", "--format=%an <%ae>")).toBe(
      `The Gardener <${["7+garden", "users.noreply.github.com"].join("@")}>`,
    );
    await site.getByRole("button", { name: "1 to push" }).click();
    await expect(site).toContainText("which is new there");
    await site.getByRole("button", { name: "Push 1 commit" }).click();
    await expect(site).toContainText("nothing to push");
    await expect(site).toContainText("The same as here");
    await app.close();
  });
});
