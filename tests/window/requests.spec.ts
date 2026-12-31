import { appendFileSync, existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { answerOf, HEAD, newsOf, proposalsOf } from "../github/answers";
import { type MadeUpGitHub, madeUpGitHub } from "../github/github";
import { settled } from "./launch";
import { beans, withBeans } from "./on-github";

// THE CHECK: what others made, taken in. What an AI proposes on GitHub, looked at, taken in, turned
// down; and what is new in a fork's original, brought into the copy. GitHub is made up.

test.use({ actionTimeout: 9000 });

let root: string;
let github: MadeUpGitHub;
test.beforeEach(async () => {
  root = mkdtempSync(path.join(tmpdir(), "my-ux-requests-"));
  github = await madeUpGitHub();
  appendFileSync(
    github.settings.GIT_CONFIG_GLOBAL,
    "[user]\n\tname = Someone\n\temail = someone@example.com\n",
  );
  github.put("garden/beans", { "README.md": "# Beans\n" });
});
test.afterEach(async () => {
  await github.close();
  rmSync(root, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });
});

const proposed = (page: Page) =>
  beans(page).getByRole("list", { name: "Open pull requests" }).getByRole("listitem");
const press = (page: Page, name: string | RegExp) =>
  beans(page).getByRole("button", { name }).click();
/** What was asked of GitHub that changes something there. */
const changed = () => {
  const file = path.join(github.answers, "asked");
  return existsSync(file)
    ? readFileSync(file, "utf8")
        .split("\n")
        .filter((a) => /^(?:PUT|PATCH|POST) /.test(a))
    : [];
};
const picture = (name: string) => ({
  path: test.info().outputPath(`${name}-${process.platform}.png`),
});

const sow = {
  number: 7,
  title: "Sow the beans earlier",
  words: "The frost ends sooner at the **south wall**.\n\n- two weeks earlier",
  checks: [{ name: "test", status: "COMPLETED", conclusion: "SUCCESS" }],
  files: [
    ["README.md", 1, 1],
    ["beds/south.md", 2, 0, "ADDED"],
  ] as [string, number, number, string?][],
};
const peas = { number: 6, title: "Peas in the shade", who: "ada" };
const site = {
  home: "https://beans.example",
  deployments: [{ environment: "Production", commitOid: HEAD, state: "SUCCESS" }],
};
/** GitHub with these proposals, on the way and by themselves. */
const having = (...these: Parameters<typeof proposalsOf>[0]) => ({
  "garden/beans": answerOf({ ...site, requests: these.length }),
  "requests/garden/beans": proposalsOf(these),
});
/** So from now on. */
const tell = (...these: Parameters<typeof proposalsOf>[0]) => {
  for (const [name, answer] of Object.entries(having(...these))) github.tell(name, answer);
};

test("what an AI proposes: looked at line by line, taken in, got; another turned down, and that taken back", async () => {
  tell(sow, { ...peas, fits: "CONFLICTING", state: "DIRTY" });
  github.tell(
    "files/7",
    JSON.stringify([
      {
        filename: "README.md",
        status: "modified",
        additions: 1,
        deletions: 1,
        patch: "@@ -1 +1 @@\n-# Beans\n+# Beans, sown in April",
      },
      {
        filename: "beds/south.md",
        status: "added",
        additions: 2,
        deletions: 0,
        patch: "@@ -0,0 +1,2 @@\n+South wall\n+Two rows",
      },
    ]),
  );
  const { app, page, home } = await withBeans(root, github);
  await expect(beans(page)).toContainText("2 pull requests");
  await press(page, "beans");
  await press(page, /^Pull requests/);
  await expect(proposed(page)).toHaveText([
    /^Sow the beans earlierfrom claude/,
    /^Peas in the shadefrom ada/,
  ]);
  const one = beans(page).getByRole("region", { name: "Sow the beans earlier" });
  await expect(one).toContainText("2 commits, 2 files, 3 lines added, 1 deleted");
  await expect(one).toContainText("check passed");
  await expect(one).toContainText(
    "it becomes part of garden/beans. beans.example shows it right away.",
  );
  await expect(one.locator("strong")).toHaveText("south wall");
  await expect(one.getByRole("list", { name: "The lines of README.md" })).toContainText(
    "# Beans, sown in April",
  );
  await one.getByRole("button", { name: "beds/south.md" }).click();
  await expect(one.getByRole("list", { name: "The lines of beds/south.md" })).toContainText(
    "Two rows",
  );
  await settled(page);
  await page.screenshot(picture("request"));

  // One that does not fit any more is not taken in; it can be turned down.
  await proposed(page).filter({ hasText: "Peas" }).getByRole("button").click();
  const other = beans(page).getByRole("region", { name: "Peas in the shade" });
  await expect(other).toContainText("Both sides changed the same places");
  await expect(other.getByRole("button", { name: "Accept it" })).toBeDisabled();
  expect(changed()).toEqual([]);

  // Something was added to it since it was looked at: GitHub refuses, and it is looked at anew.
  await proposed(page).filter({ hasText: "Sow" }).getByRole("button").click();
  github.tell("merge/7", "409 Head branch was modified. Review and try the merge again.");
  tell({ ...sow, title: "Sow the beans much earlier", upTo: "d".repeat(40) }, peas);
  await press(page, "Accept it");
  await expect(beans(page)).toContainText("Something changed on GitHub in the meantime");
  await expect(proposed(page).first()).toContainText("Sow the beans much earlier");

  // Taken in, as it stands now; and got from there.
  github.untell("merge/7");
  github.goOn("garden/beans", { "README.md": "# Beans, sown in April\n" }, "Sow the beans earlier");
  github.tellThen("merge/7", having(peas));
  await press(page, "Accept it");
  await expect(beans(page)).toContainText("is part of garden/beans now");
  await expect(beans(page)).toContainText("Ahead of this computer");
  await expect(proposed(page)).toHaveCount(1);
  expect(changed()).toEqual([
    `PUT repos/garden/beans/pulls/7/merge sha=${"c".repeat(40)} merge_method=merge`,
    `PUT repos/garden/beans/pulls/7/merge sha=${"d".repeat(40)} merge_method=merge`,
  ]);
  // git puts a new file in the place of the old one: for a moment there may be none
  const file = path.join(home, "github", "beans", "README.md");
  const readme = () => {
    try {
      return readFileSync(file, "utf8").trim();
    } catch {
      return null;
    }
  };
  expect(readme()).toBe("# Beans");
  await settled(page);
  await page.screenshot(picture("taken"));
  await beans(page).getByRole("status").getByRole("button", { name: "Get the latest" }).click();
  await expect.poll(readme).toBe("# Beans, sown in April");
  await expect(beans(page)).toContainText("The same as here");

  // Turned down, and that taken back; with none left there is nothing to look at.
  github.tellThen("pulls/6", having());
  await press(page, "Turn it down");
  await expect(beans(page)).toContainText("It stays on GitHub.");
  await expect(proposed(page)).toHaveCount(0);
  github.tellThen("pulls/6", having(peas));
  await press(page, "Undo that");
  await expect(proposed(page)).toHaveCount(1);
  github.tellThen("pulls/6", having());
  await press(page, "Turn it down");
  await expect(beans(page)).toContainText("You turned down");
  await press(page, "Done");
  await expect(beans(page).getByRole("region", { name: "Last changes" })).toBeVisible();
  await expect(beans(page).getByRole("button", { name: /^Pull requests/ })).toHaveCount(0);
  expect(changed().slice(2)).toEqual([
    "PATCH repos/garden/beans/pulls/6 state=closed",
    "PATCH repos/garden/beans/pulls/6 state=open",
    "PATCH repos/garden/beans/pulls/6 state=closed",
  ]);
  await app.close();
});

test("the one being read stays, whatever comes before it; gone, none takes its place under the hand", async () => {
  tell(sow);
  const { app, page } = await withBeans(root, github);
  /** GitHub is asked anew, as it is every few minutes. */
  const again = () =>
    page.evaluate(async () => {
      await (window as unknown as { myux: Window["myux"] }).myux.github.about("beans", true);
      window.dispatchEvent(new Event("focus"));
    });
  await press(page, "beans");
  await press(page, /^Pull requests/);
  const one = beans(page).getByRole("region", { name: "Sow the beans earlier" });
  await expect(one).toBeVisible();
  // a newer one stands first in the list, and not in the place of what is read
  tell({ number: 8, title: "Everything anew" }, sow);
  await again();
  await expect(proposed(page)).toHaveText([/^Everything anew/, /^Sow the beans earlier/]);
  await expect(one.getByRole("button", { name: "Accept it" })).toBeVisible();
  await expect(beans(page).getByRole("region", { name: "Everything anew" })).toHaveCount(0);
  // accepted by somebody else meanwhile
  tell({ number: 8, title: "Everything anew" });
  await again();
  await expect(proposed(page)).toHaveCount(1);
  await expect(beans(page)).toContainText("isn't on this list any more");
  await expect(beans(page).getByRole("button", { name: "Accept it" })).toHaveCount(0);
  await proposed(page).getByRole("button").click();
  await expect(beans(page).getByRole("region", { name: "Everything anew" })).toBeVisible();
  expect(changed()).toEqual([]);
  await app.close();
});

test("what is new in the original comes into the copy on GitHub, and from there into the home", async () => {
  github.tell("garden/beans", answerOf({ parent: "orchard/beans" }));
  github.tell("news/garden/beans", newsOf(5));
  const { app, page, home } = await withBeans(root, github);
  await press(page, "5 new there");
  const tray = beans(page).getByRole("region", { name: "From the original" });
  await expect(tray).toContainText("New in orchard/beans");
  await expect(tray.getByRole("listitem")).toHaveText([
    /^Seed 5/,
    /^Seed 4/,
    /^Seed 3/,
    "and 2 more",
  ]);
  await expect(tray).toContainText("They go into garden/beans, your copy on GitHub.");
  await settled(page);
  await page.screenshot(picture("original"));
  expect(changed()).toEqual([]);

  github.tell("merge-upstream/", "409 There are merge conflicts");
  await tray.getByRole("button", { name: "Bring in 5 commits" }).click();
  await expect(tray).toContainText("Both sides changed the same places");
  github.untell("merge-upstream/");
  github.goOn("garden/beans", { "seed.md": "Five\n" }, "Seed 5");
  github.tellThen("merge-upstream/", { "news/garden/beans": newsOf(0) });
  await tray.getByRole("button", { name: "Bring in 5 commits" }).click();
  await expect(tray).toContainText("They're in garden/beans now.");
  await expect(beans(page).getByText("new there", { exact: true })).toBeVisible();
  expect(changed()).toEqual(Array(2).fill("POST repos/garden/beans/merge-upstream branch=main"));
  await tray.getByRole("button", { name: "Get the latest" }).click();
  await expect.poll(() => existsSync(path.join(home, "github", "beans", "seed.md"))).toBe(true);
  await tray.getByRole("button", { name: "Done" }).click();
  await expect(tray).toHaveCount(0);
  await expect(beans(page)).toContainText("nothing new there");
  await app.close();
});
