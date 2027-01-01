import {
  appendFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { answerOf, HEAD } from "../github/answers";
import { type MadeUpGitHub, madeUpGitHub } from "../github/github";
import { settled, sized } from "./launch";
import { beans, withBeans } from "./on-github";
import { addKey, api, CLAUDE, standIn, stood } from "./stand-in";

// THE CHECK: commit and push on a repository's way, pressed like a hand, git itself at work and a
// made-up GitHub at the other end. No key here is one: it is put together from pieces.

const KEY = `sk-${"ant"}-api03-${"aB3".repeat(14)}`;

test.use({ actionTimeout: 9000 });

let root: string;
let home: string;
let repository: string;
let github: MadeUpGitHub;
test.beforeEach(async () => {
  root = mkdtempSync(path.join(tmpdir(), "my-ux-sending-"));
  home = path.join(root, "home");
  repository = path.join(home, "github", "beans");
  github = await madeUpGitHub();
  appendFileSync(
    github.settings.GIT_CONFIG_GLOBAL,
    "[user]\n\tname = Someone\n\temail = someone@example.com\n",
  );
  github.put("garden/beans", { "README.md": "# Beans\n" });
  github.tell(
    "garden/beans",
    answerOf({
      home: "https://beans.example",
      deployments: [{ environment: "Production", commitOid: HEAD, state: "SUCCESS" }],
    }),
  );
});
test.afterEach(async () => {
  await github.close();
  rmSync(root, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });
});

const picture = (name: string) => ({
  path: test.info().outputPath(`${name}-${process.platform}.png`),
});
const commits = (page: Page) => beans(page).getByRole("form", { name: "Commit" });
const waiting = (page: Page) =>
  commits(page).getByRole("list", { name: "Files waiting" }).getByRole("listitem");
const lines = (page: Page, file: string) =>
  beans(page).getByRole("list", { name: `The lines of ${file}` });
const pushes = (page: Page) => beans(page).getByRole("region", { name: "Push" });
const words = (page: Page) =>
  commits(page).getByRole("textbox", { name: "What you did, in a sentence" });
const write = (name: string, what: string) => {
  mkdirSync(path.dirname(path.join(repository, name)), { recursive: true });
  writeFileSync(path.join(repository, name), what);
};
const back = (page: Page) => page.evaluate(() => window.dispatchEvent(new Event("focus")));
const there = () =>
  github
    .git(path.join(github.root, "garden", "beans.git"), "log", "--format=%s", "main")
    .split("\n");
const here = () => github.git(repository, "log", "--format=%s").split("\n");

/** MY.UX open on its page, the repository fetched. */
async function start() {
  // before the workbench opens: it looks once for a safe place for keys, and GitHub's Linux has none
  const { app, page } = await withBeans(root, github, standIn);
  await expect(beans(page)).toContainText("this version since");
  return { app, page };
}

test("MY.UX closed in the middle of a commit: it is made to its end first", async () => {
  // git is made slow by a filter of the person's own, on the files it is named for
  appendFileSync(
    github.settings.GIT_CONFIG_GLOBAL,
    '[filter "slow"]\n\tclean = "sleep 3; cat"\n[core]\n\tattributesFile = ' +
      `${path.join(root, "attributes").replaceAll("\\", "/")}\n`,
  );
  writeFileSync(path.join(root, "attributes"), "*.slow filter=slow\n");
  const { app, page } = await start();
  write("harvest.slow", "Forty pods\n");
  await back(page);
  await beans(page).getByRole("button", { name: "Commit in beans" }).click();
  await words(page).fill("The harvest");
  await commits(page).getByRole("button", { name: "Commit 1 file" }).click();
  // git is at the file now, and the commit not made
  await expect(commits(page).getByRole("button", { name: /^Commit/ })).toBeDisabled();
  expect(here()).toEqual(["The first"]);
  await app.close();
  expect(here()).toEqual(["The harvest", "The first"]);
  expect(github.git(repository, "status", "--porcelain")).toBe("");
});

test("a commit from the stop at home, a push from the line: each asked for by itself", async () => {
  const { app, page } = await start();
  // nothing waits: nothing to press
  await expect(beans(page).getByRole("button", { name: "Commit in beans" })).toHaveCount(0);
  await expect(beans(page).getByRole("button", { name: "nothing to push" })).toHaveCount(0);
  write("README.md", "# Beans\n\nBed by bed.\n");
  write("beds/two.md", "Two\n");
  write("later.md", "Not yet\n");
  await back(page);
  await beans(page).getByRole("button", { name: "Commit in beans" }).click();
  await expect(waiting(page)).toHaveText(["README.md +2", "beds/two.mdnew +1", "later.mdnew +1"]);
  const all = commits(page).getByRole("checkbox", { name: "All of them" });
  await expect(all).toBeChecked();
  // without a word of what it is there is no commit
  await expect(commits(page).getByRole("button", { name: "Commit 3 files" })).toBeDisabled();
  await words(page).fill("The second bed");
  await commits(page)
    .getByRole("checkbox", { name: /later\.md/ })
    .uncheck();
  await expect(all).not.toBeChecked();
  // a file made meanwhile is seen, and not taken along unasked
  write("meanwhile.md", "Somebody else's\n");
  await back(page);
  await expect(waiting(page)).toHaveCount(4);
  await settled(page);
  await page.screenshot(picture("commit"));
  // shut and opened again, the words are still there
  await commits(page).getByRole("button", { name: "Not now" }).click();
  await expect(commits(page)).toHaveCount(0);
  await beans(page).getByRole("button", { name: "Commit in beans" }).click();
  await expect(words(page)).toHaveValue("The second bed");
  for (const name of [/later\.md/, /meanwhile\.md/])
    await commits(page).getByRole("checkbox", { name }).uncheck();
  await commits(page).getByRole("button", { name: "Commit 2 files" }).click();
  await expect(commits(page)).toHaveCount(0);
  await expect(beans(page)).toContainText("2 files to commit");
  expect(here()).toEqual(["The second bed", "The first"]);
  expect(github.git(repository, "show", "--name-only", "--format=", "HEAD").split("\n")).toEqual([
    "README.md",
    "beds/two.md",
  ]);
  // committed is not pushed
  expect(there()).toEqual(["The first"]);

  await beans(page).getByRole("button", { name: "1 to push" }).click();
  await expect(pushes(page)).toContainText("Goes to garden/beans");
  await expect(pushes(page).getByRole("list", { name: "What it takes along" })).toContainText(
    "The second bed",
  );
  await expect(pushes(page)).toContainText("beans.example shows it right away.");
  await settled(page);
  await page.screenshot(picture("push"));
  expect(there()).toEqual(["The first"]);
  await pushes(page).getByRole("button", { name: "Push 1 commit" }).click();
  await expect(pushes(page)).toHaveCount(0);
  await expect(beans(page)).toContainText("nothing to push");
  await expect(beans(page)).toContainText("The same as here");
  expect(there()).toEqual(["The second bed", "The first"]);

  // The next one starts without the words of the last; in the smallest window it can be reached.
  await beans(page).getByRole("button", { name: "Commit in beans" }).click();
  await expect(words(page)).toHaveValue("");
  // on a slow computer the lines come late, and what stands under them moves
  await expect(lines(page, "later.md")).toBeVisible();
  await sized(app, 640, 400);
  const go = commits(page).getByRole("button", { name: "Not now" });
  await go.scrollIntoViewIfNeeded();
  await expect(go).toBeInViewport({ ratio: 1 });
  await page.screenshot(picture("commit-small"));
  await app.close();
});

test("in the bar: in how many something waits, which, and the way there", async () => {
  const { app, page } = await start();
  const place = page.getByRole("navigation", { name: "MY.UX" }).getByRole("button", {
    name: /^GitHub/,
  });
  const menu = page.getByRole("dialog", { name: "GitHub", exact: true });
  await expect(place).toHaveText("GitHub");
  write("README.md", "# Beans\n\nBed by bed.\n");
  await back(page);
  await expect(place).toHaveText("GitHub1");
  // from another page the menu leads to it, opened
  await page.getByRole("button", { name: "Deck", exact: true }).click();
  await place.hover();
  await expect(menu.getByRole("button", { name: /^beans/ })).toContainText("1 file to commit");
  await settled(page);
  await page.screenshot(picture("menu"));
  await menu.getByRole("button", { name: /^beans/ }).click();
  await expect(menu).toHaveCount(0);
  await expect(beans(page)).toContainText("Last changes");
  // committed and pushed, nothing waits any more
  await beans(page).getByRole("button", { name: "Commit in beans" }).click();
  await words(page).fill("Bed by bed");
  await commits(page).getByRole("button", { name: "Commit 1 file" }).click();
  await beans(page).getByRole("button", { name: "1 to push" }).click();
  await expect(place).toHaveText("GitHub1");
  await pushes(page).getByRole("button", { name: "Push 1 commit" }).click();
  await expect(place).toHaveText("GitHub");
  // and the field for another is a press away from anywhere
  await page.getByRole("button", { name: "Deck", exact: true }).click();
  await place.hover();
  await menu.getByRole("button", { name: "+ Add from GitHub" }).click();
  await expect(
    page.getByRole("textbox", { name: "The repository's link on GitHub" }),
  ).toBeVisible();
  await app.close();
});

test("something that looks like a key stops both; left out, or looked at and let through", async () => {
  const { app, page } = await start();
  write("notes.md", `One\n${KEY}\n`);
  write("beds.md", "Beds\n");
  await back(page);
  await beans(page).getByRole("button", { name: "Commit in beans" }).click();
  await words(page).fill("Notes");
  await commits(page).getByRole("button", { name: "Commit 2 files" }).click();
  const held = beans(page).getByRole("alert");
  await expect(held).toContainText("This looks like a key or a password.");
  await expect(held.getByRole("listitem")).toHaveText([/^notes\.md, line 2: a key for Claude/]);
  await expect(page.locator("body")).not.toContainText(KEY);
  expect(here()).toEqual(["The first"]);
  await settled(page);
  await page.screenshot(picture("held"));
  await held.getByRole("button", { name: "Leave these files out" }).click();
  await expect(held).toHaveCount(0);
  await expect(commits(page).getByRole("checkbox", { name: /notes\.md/ })).not.toBeChecked();
  await commits(page).getByRole("button", { name: "Commit 1 file" }).click();
  await expect(beans(page)).toContainText("1 file to commit");
  expect(here()).toEqual(["Notes", "The first"]);

  await beans(page).getByRole("button", { name: "Commit in beans" }).click();
  await words(page).fill("An example of a key");
  await commits(page).getByRole("button", { name: "Commit 1 file" }).click();
  await held.getByRole("button", { name: "It's not a key, commit it" }).click();
  await expect(beans(page)).toContainText("Nothing to commit");
  expect(here()[0]).toBe("An example of a key");

  await beans(page).getByRole("button", { name: "2 to push" }).click();
  await pushes(page).getByRole("button", { name: "Push 2 commits" }).click();
  await expect(held).toContainText("It's already in a commit");
  expect(there()).toEqual(["The first"]);
  await held.getByRole("button", { name: "Don't push" }).click();
  await expect(pushes(page)).toHaveCount(0);
  await beans(page).getByRole("button", { name: "2 to push" }).click();
  await pushes(page).getByRole("button", { name: "Push 2 commits" }).click();
  await held.getByRole("button", { name: "It's not a key, push it" }).click();
  await expect(beans(page)).toContainText("nothing to push");
  expect(there()).toHaveLength(3);
  await app.close();
});

test("a push goes where the tray says: on another branch meanwhile, nothing goes, and it is shown anew", async () => {
  const { app, page } = await start();
  const git = (...args: string[]) => github.git(repository, ...args);
  git("checkout", "-q", "-b", "a-try");
  write("two.md", "Two\n");
  git("add", "-A");
  git("commit", "-q", "-m", "Only a try");
  await back(page);
  await beans(page).getByRole("button", { name: "1 to push" }).click();
  await expect(pushes(page)).toContainText("on the branch a-try, which is new there");
  // as many commits wait on the other branch, and the same ones
  git("checkout", "-q", "main");
  git("merge", "-q", "--ff-only", "a-try");
  const push = pushes(page).getByRole("button", { name: "Push 1 commit" });
  await push.click();
  await expect(pushes(page).getByRole("status")).toContainText(
    "Something changed here in the meantime",
  );
  expect(there()).toEqual(["The first"]);
  await expect(pushes(page)).not.toContainText("a-try");
  await expect(pushes(page)).toContainText("beans.example shows it right away.");
  await push.click();
  await expect(beans(page)).toContainText("nothing to push");
  expect(there()).toEqual(["Only a try", "The first"]);
  await app.close();
});

test("GitHub went on: the push is refused, nothing written over", async () => {
  const { app, page } = await start();
  write("two.md", "Two\n");
  github.git(repository, "add", "-A");
  github.git(repository, "commit", "-q", "-m", "Here");
  github.goOn("garden/beans", { "there.md": "There\n" }, "There");
  await back(page);
  await beans(page)
    .getByRole("button", { name: /1 to push/ })
    .click();
  await pushes(page).getByRole("button", { name: "Push 1 commit" }).click();
  await expect(pushes(page).getByRole("status")).toContainText("a push would overwrite it");
  expect(there()).toEqual(["There", "The first"]);
  await pushes(page).getByRole("button", { name: "Get the latest" }).click();
  await expect(pushes(page).getByRole("status")).toContainText("Both sides have new commits");
  expect(here()).toEqual(["Here", "The first"]);
  await app.close();
});

test("Write it for me: only when pressed, only what is ticked, and nothing where a key is in it", async () => {
  const { app, page } = await start();
  write("beds/two.md", "Two rows of beans\n");
  write("later.md", "Not to be told\n");
  await back(page);
  await beans(page).getByRole("button", { name: "Commit in beans" }).click();
  await commits(page)
    .getByRole("checkbox", { name: /later\.md/ })
    .uncheck();
  const ask = commits(page).getByRole("button", { name: "Write it for me" });
  // without a key it leads to where one is added
  await ask.click();
  await addKey(page, "Claude", CLAUDE);
  await expect(page.getByRole("combobox", { name: "The model for Write it for me" })).toBeEnabled();
  await api(page).click();
  const before = (await stood(app)).asked.length;
  await ask.click();
  await expect(words(page)).toHaveValue("The second bed is sown");
  const [asked, ...more] = (await stood(app)).asked.slice(before);
  expect(more).toEqual([]);
  expect(asked?.text).toContain("+Two rows of beans");
  expect(asked?.text).not.toContain("Not to be told");
  // it is the person's to change, and nothing is committed by it
  expect(here()).toEqual(["The first"]);
  // written by hand, it is corrected by a right-click, as any text is
  await words(page).fill("The second bed is sown, and i cann see it");
  await words(page).click({ button: "right" });
  await page.getByRole("menuitem", { name: /^Correct/ }).click();
  await expect(words(page)).toHaveValue("The second bed is sown, and I can see it");
  await expect(commits(page)).toContainText("2 corrected");
  const sent = (await stood(app)).asked.length;
  await words(page).fill("The second bed is sown, in rain");

  write("beds/two.md", `Two rows of beans\n${KEY}\n`);
  await ask.click();
  await expect(commits(page).getByRole("status")).toContainText("nothing was sent");
  expect((await stood(app)).asked).toHaveLength(sent);
  await expect(words(page)).toHaveValue("The second bed is sown, in rain");
  write("beds/two.md", "Two rows of beans\n");
  await commits(page).getByRole("button", { name: "Commit 1 file" }).click();
  await expect(beans(page)).toContainText("1 to push");
  expect(here()[0]).toBe("The second bed is sown, in rain");
  expect(readFileSync(path.join(repository, "later.md"), "utf8")).toBe("Not to be told\n");
  await app.close();
});

test("a look inside before the commit; a file undone, its words in the bin; and nothing else touched", async () => {
  const { app, page } = await start();
  // the bin is a folder of the check's own
  const bin = path.join(root, "bin");
  mkdirSync(bin);
  await app.evaluate(({ shell }, bin) => {
    const { renameSync } = process.getBuiltinModule("node:fs");
    const { join, basename } = process.getBuiltinModule("node:path");
    shell.trashItem = async (full: string) => renameSync(full, join(bin, basename(full)));
  }, bin);
  write("README.md", "# Beans, bed by bed\n\nMore\n");
  write("beds/two.md", "Two\n");
  await back(page);
  await beans(page).getByRole("button", { name: "Commit in beans" }).click();
  // the first file stands open at once; in a line written anew the new words are marked
  await expect(lines(page, "README.md").getByRole("listitem")).toHaveText([
    "1−# Beans",
    "1+# Beans, bed by bed",
    "2+",
    "3+More",
  ]);
  await expect(lines(page, "README.md").locator("mark")).toHaveText([", bed by bed"]);
  await waiting(page).getByRole("button", { name: "beds/two.md" }).click();
  await expect(lines(page, "beds/two.md").getByRole("listitem")).toHaveText(["1+Two"]);
  // looked into, it is not ticked off by it
  await expect(commits(page).getByRole("checkbox", { name: "beds/two.md" })).toBeChecked();
  // somebody writes on: the lines follow
  write("beds/two.md", "Two\nrows\n");
  await back(page);
  await expect(lines(page, "beds/two.md").getByRole("listitem")).toHaveCount(2);
  await settled(page);
  await page.screenshot(picture("inside"));

  // Undo is asked first; kept, nothing happens.
  await waiting(page).getByRole("button", { name: "README.md" }).click();
  const undo = commits(page).getByRole("button", { name: "Undo this file" });
  const ask = page.getByRole("alertdialog", { name: "Undo README.md" });
  await undo.click();
  await expect(ask).toContainText("What's there now goes into the bin.");
  await ask.getByRole("button", { name: "Keep it" }).click();
  expect(readFileSync(path.join(repository, "README.md"), "utf8")).toBe(
    "# Beans, bed by bed\n\nMore\n",
  );
  await undo.click();
  await ask.getByRole("button", { name: "Undo it" }).click();
  await expect(waiting(page)).toHaveText(["beds/two.mdnew +2"]);
  await expect(beans(page)).toContainText("1 file to commit");
  expect(readFileSync(path.join(repository, "README.md"), "utf8")).toBe("# Beans\n");
  expect(readFileSync(path.join(bin, "README.md"), "utf8")).toBe("# Beans, bed by bed\n\nMore\n");
  expect(readFileSync(path.join(repository, "beds", "two.md"), "utf8")).toBe("Two\nrows\n");
  await app.close();
});

test("the history: what each commit did; the last one taken back while it waits, its words at hand", async () => {
  const { app, page } = await start();
  for (const [words, what] of [
    ["The first bed", "One\n"],
    ["The second bed\n\nFerns, for the shade.", "One\nTwo\n"],
  ] as const) {
    write("beds.md", what);
    github.git(repository, "add", "-A");
    github.git(repository, "commit", "-q", "-m", words);
  }
  await back(page);
  await beans(page).getByRole("button", { name: "beans", exact: true }).click();
  await beans(page).getByRole("button", { name: "History" }).click();
  const past = beans(page).getByRole("list", { name: "History" }).getByRole("listitem");
  await expect(past).toHaveText([/^The second bed/, /^The first bed/, /^The first/]);
  await expect(beans(page)).toContainText("Ferns, for the shade.");
  await expect(beans(page)).toContainText("Someone, ");
  await expect(lines(page, "beds.md").getByRole("listitem")).toHaveText(["1 One", "2+Two"]);
  await past.last().getByRole("button").click();
  await expect(lines(page, "README.md").getByRole("listitem")).toHaveText(["1+# Beans"]);
  // GitHub has that one: it is not taken back
  const take = beans(page).getByRole("button", { name: "Undo this commit" });
  await expect(take).toHaveCount(0);
  await past.first().getByRole("button").click();
  await settled(page);
  await page.screenshot(picture("history"));
  await take.click();
  await expect(past).toHaveCount(2);
  await expect(words(page)).toHaveValue("The second bed\n\nFerns, for the shade.");
  await expect(waiting(page)).toHaveText(["beds.md +1"]);
  expect(here()).toEqual(["The first bed", "The first"]);
  // the same from the push's own list
  await commits(page).getByRole("button", { name: "Not now" }).click();
  await beans(page).getByRole("button", { name: "1 to push" }).click();
  await pushes(page).getByRole("button", { name: "Undo this commit" }).click();
  await expect(beans(page)).toContainText("nothing to push");
  // words begun stay: they are not written over
  await expect(words(page)).toHaveValue("The second bed\n\nFerns, for the shade.");
  expect(here()).toEqual(["The first"]);
  expect(readFileSync(path.join(repository, "beds.md"), "utf8")).toBe("One\nTwo\n");
  // somebody commits and pushes at once: nothing waits before it, nothing after, and it is there
  github.git(repository, "add", "-A");
  github.git(repository, "commit", "-q", "-m", "Made and pushed");
  github.git(repository, "push", "-q", "origin", "main");
  await back(page);
  await expect(past.first()).toContainText("Made and pushed");
  await app.close();
});
