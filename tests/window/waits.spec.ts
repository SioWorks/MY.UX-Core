import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { answerOf, listOf, yearOf } from "../github/answers";
import { type MadeUpGitHub, madeUpGitHub } from "../github/github";
import { settled, sized } from "./launch";
import { beans, fetched, withBeans } from "./on-github";

// THE CHECK: the page's top. What waits in all repositories, each a press from where it is done
// with; and the person's year. GitHub is made up.

test.use({ actionTimeout: 9000 });

let root: string;
let github: MadeUpGitHub;
test.beforeEach(async () => {
  root = mkdtempSync(path.join(tmpdir(), "my-ux-waits-"));
  github = await madeUpGitHub();
  for (const name of ["garden/beans", "garden/peas"])
    github.put(name, { "README.md": `# ${name}\n` });
});
test.afterEach(async () => {
  await github.close();
  rmSync(root, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });
});

const waits = (page: Page) =>
  page.getByRole("list", { name: "What's waiting" }).getByRole("listitem");
const card = (page: Page, name: string) => page.getByRole("article", { name, exact: true });
const back = (page: Page) => page.evaluate(() => window.dispatchEvent(new Event("focus")));
const picture = (name: string) => ({
  path: test.info().outputPath(`${name}-${process.platform}.png`),
});

test("what waits in all repositories stands on top, and leads there; and the year", async () => {
  github.tell(
    "year",
    yearOf("2026-12-25", [9, 0, 3, 5, 0, 1, 2, ...Array.from({ length: 200 }, (_, i) => i % 4)]),
  );
  const { app, page, home } = await withBeans(root, github);
  const year = page.getByRole("region", { name: "Your year" });
  await expect(year).toContainText("320 contributions in the last twelve months");
  await expect(year.locator("i")).toHaveCount(52 * 7 + 6);
  // a day under the hand says how much it was
  await year.locator("i").last().hover();
  await expect(year).toContainText(/Dec 25|25 Dec/);
  await expect(year).toContainText(/: 9(?=\D)/);

  // Nothing waits: nothing stands there.
  await expect(waits(page)).toHaveCount(0);
  await fetched(page, "github.com/garden/peas");
  await expect(card(page, "peas")).toContainText("Nothing to commit");
  await expect(waits(page)).toHaveCount(0);

  // Files in both, a commit in one, a check that failed and a request in the other.
  const at = (name: string, file: string) => path.join(home, "github", name, file);
  writeFileSync(at("beans", "two.md"), "Two\n");
  github.git(path.join(home, "github", "beans"), "add", "-A");
  github.git(
    path.join(home, "github", "beans"),
    ...["-c", "user.name=Someone", "-c", "user.email=someone@example.com"],
    ...["commit", "-q", "-m", "Two"],
  );
  writeFileSync(at("beans", "three.md"), "Three\n");
  writeFileSync(at("peas", "one.md"), "One\n");
  writeFileSync(at("peas", "more.md"), "More\n");
  await back(page);
  await expect(waits(page)).toHaveText([/^3 filesto commit/, /^1 committo pushbeans$/]);
  await settled(page);
  await page.screenshot(picture("two"));
  await expect(waits(page).first().getByRole("button")).toHaveText([
    "3 filesto commit",
    "peas",
    "beans",
  ]);

  // Pressed, it leads to where it is done with: the tray of the one that is named.
  await waits(page).nth(1).getByRole("button").click();
  await expect(beans(page).getByRole("region", { name: "Push" })).toBeVisible();
  await waits(page).first().getByRole("button", { name: "beans" }).click();
  await expect(beans(page).getByRole("form", { name: "Commit" })).toBeVisible();
  await expect(card(page, "peas").getByRole("form", { name: "Commit" })).toHaveCount(0);
  await beans(page).getByRole("button", { name: "Not now" }).click();
  await waits(page).first().getByRole("button", { name: "beans" }).click();
  await expect(beans(page).getByRole("form", { name: "Commit" })).toBeVisible();
  await beans(page).getByRole("button", { name: "Not now" }).click();
  await app.close();
});

test("a check that failed, a request, a version of what is followed: each once it is news", async () => {
  const check = { name: "test", status: "COMPLETED", conclusion: "FAILURE" };
  // nor do its checks concern anybody who only follows it
  const weather = (tag: string) =>
    answerOf({
      isMine: false,
      releases: [{ tag }],
      requests: 9,
      overall: "FAILURE",
      checks: [check],
    });
  github.tell("garden/beans", answerOf({ overall: "FAILURE", checks: [check], requests: 2 }));
  github.tell("far/weather", weather("2.4"));
  github.tell("mine", listOf([]));
  github.tell("starred", listOf([{ name: "weather", owner: "far", version: "2.4" }]));
  const { app, page } = await withBeans(root, github);
  await expect(waits(page)).toHaveText([
    /^1 checkfailedbeans$/,
    /^2 pull requeststo look atbeans$/,
  ]);
  await page.getByRole("button", { name: "+ Add from GitHub" }).click();
  await page.getByRole("button", { name: "Add weather without files", exact: true }).click();
  await expect(card(page, "weather")).toContainText("2.4");
  await page.keyboard.press("Escape");
  // the version there is when one begins to follow is no news, and others' requests are none either
  await expect(waits(page)).toHaveCount(2);

  // Another one, seen when the page is opened anew.
  github.tell("far/weather", weather("2.5"));
  await page.evaluate(() =>
    (window as unknown as { myux: Window["myux"] }).myux.github.about("weather", true),
  );
  await back(page);
  await expect(waits(page)).toHaveCount(3);
  await expect(waits(page).last()).toHaveText(/^2\.5new from what you followweather$/);
  await sized(app, 1440, 900);
  await settled(page);
  await page.screenshot(picture("waits"));

  // Looked at, it is no news any more; the check that failed opens where it says why.
  await waits(page).last().getByRole("button").click();
  await expect(card(page, "weather").getByRole("list", { name: "Releases" })).toBeVisible();
  await expect(waits(page)).toHaveCount(2);
  await waits(page).first().getByRole("button").click();
  await expect(beans(page).getByRole("region", { name: "Checks" })).toBeVisible();
  await waits(page).last().getByRole("button").click();
  await expect(
    beans(page)
      .getByRole("group", { name: "What is shown" })
      .getByRole("button", { name: /^Pull requests/ }),
  ).toHaveAttribute("aria-pressed", "true");
  await app.close();
});

test("taken out of the home: asked first, with what is nowhere else; into the bin, and off the page", async () => {
  const { app, page, home } = await withBeans(root, github);
  const bin = path.join(root, "bin");
  mkdirSync(bin);
  await app.evaluate(({ shell }, bin) => {
    const { renameSync } = process.getBuiltinModule("node:fs");
    const { join, basename } = process.getBuiltinModule("node:path");
    shell.trashItem = async (full: string) => renameSync(full, join(bin, basename(full)));
  }, bin);
  const folder = path.join(home, "github", "beans");
  writeFileSync(path.join(folder, "two.md"), "Two\n");
  await back(page);
  await expect(beans(page)).toContainText("1 file to commit");
  await beans(page).getByRole("button", { name: "beans", exact: true }).click();
  const ask = beans(page).getByRole("button", { name: "Remove it from my home" });
  await ask.click();
  const sure = beans(page).getByRole("alertdialog", { name: "Remove beans" });
  await expect(sure).toContainText("garden/beans stays on GitHub as it is.");
  await expect(sure).toContainText("1 file not committed. You have that nowhere else.");
  await settled(page);
  await page.screenshot(picture("out"));
  await sure.getByRole("button", { name: "Keep it" }).click();
  expect(existsSync(folder)).toBe(true);
  await ask.click();
  await sure.getByRole("button", { name: "Move to bin" }).click();
  await expect(beans(page)).toHaveCount(0);
  expect(existsSync(folder)).toBe(false);
  expect(readFileSync(path.join(bin, "beans", "two.md"), "utf8")).toBe("Two\n");
  const list = readFileSync(path.join(home, "parts", "github", "github.json"), "utf8");
  expect(JSON.parse(list).repositories).toEqual([]);
  await app.close();
});
