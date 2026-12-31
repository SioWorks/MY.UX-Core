import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { answerOf, HEAD, listOf, OLDER } from "../github/answers";
import { type MadeUpGitHub, madeUpGitHub } from "../github/github";
import { settled, sized } from "./launch";
import { fetched, withBeans } from "./on-github";

// THE CHECK: the repositories on the deck. Each a line through three places, what waits standing
// where it waits, and a press away from where it is done with. GitHub is made up.

test.use({ actionTimeout: 9000 });

let root: string;
let github: MadeUpGitHub;
test.beforeEach(async () => {
  root = mkdtempSync(path.join(tmpdir(), "my-ux-lines-"));
  github = await madeUpGitHub();
  for (const name of ["garden/beans", "garden/notes", "garden/labels", "garden/planner"])
    github.put(name, { "README.md": `# ${name}\n` });
});
test.afterEach(async () => {
  await github.close();
  rmSync(root, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });
});

const back = (page: Page) => page.evaluate(() => window.dispatchEvent(new Event("focus")));
const goTo = (page: Page, place: RegExp) =>
  page.getByRole("navigation", { name: "MY.UX" }).getByRole("button", { name: place }).click();
const card = (page: Page, name: string) => page.getByRole("article", { name, exact: true });
const deck = (page: Page) => page.getByRole("region", { name: "Deck" });
const piece = (page: Page, key = "github") => deck(page).locator(`[data-piece="${key}"]`);
const lines = (page: Page) =>
  piece(page).getByRole("list", { name: "Repositories" }).getByRole("listitem");
const picture = (name: string) => ({
  path: test.info().outputPath(`${name}-${process.platform}.png`),
});

test("every repository a line: what waits stands where it waits, and leads there", async () => {
  const check = (name: string, conclusion: string | null) =>
    conclusion
      ? { name, status: "COMPLETED", conclusion }
      : { name, status: "IN_PROGRESS", conclusion };
  const site = { environment: "Production", at: "2026-12-12T10:00:00Z" };
  github.tell(
    "garden/beans",
    answerOf({
      home: "https://beans.example",
      requests: 1,
      checks: [check("build", "SUCCESS")],
      deployments: [{ ...site, commitOid: HEAD, state: "SUCCESS" }],
    }),
  );
  github.tell(
    "garden/labels",
    answerOf({
      home: "https://labels.example",
      overall: "FAILURE",
      checks: [check("build", "SUCCESS"), check("window", "FAILURE")],
      deployments: [
        { ...site, commitOid: HEAD, state: "ERROR" },
        { ...site, commitOid: OLDER, state: "SUCCESS" },
      ],
    }),
  );
  github.tell("garden/planner", answerOf({ overall: "PENDING", checks: [check("build", null)] }));
  github.tell("garden/notes", answerOf({ isPrivate: true }));
  const weather = (tag: string) => answerOf({ isMine: false, releases: [{ tag }] });
  github.tell("far/weather", weather("2.4"));
  github.tell("mine", listOf([]));
  github.tell("starred", listOf([{ name: "weather", owner: "far", version: "2.4" }]));
  const { app, page, home } = await withBeans(root, github);
  await sized(app, 1460, 900);

  // One repository, and nothing waits but a request.
  await goTo(page, /^Deck/);
  await expect(lines(page)).toHaveCount(1);
  await expect(piece(page)).toContainText("1 pull request to look at");
  await settled(page);
  await page.screenshot(picture("one"));

  await goTo(page, /^GitHub/);
  for (const name of ["notes", "labels", "planner"]) {
    await fetched(page, `garden/${name}`);
    await expect(card(page, name)).toContainText("Nothing to commit");
  }
  await page.getByRole("button", { name: "+ Add from GitHub" }).click();
  await page.getByRole("button", { name: "Add weather without files", exact: true }).click();
  await expect(card(page, "weather")).toContainText("2.4");
  await page.keyboard.press("Escape");
  github.tell("far/weather", weather("2.5"));
  await page.evaluate(() =>
    (window as unknown as { myux: Window["myux"] }).myux.github.about("weather", true),
  );
  const at = (name: string, file: string) => path.join(home, "github", name, file);
  for (const file of ["Beans.md", "Peas.md", "Pond.md"]) writeFileSync(at("notes", file), "New\n");
  const beans = path.join(home, "github", "beans");
  for (const words of ["Sow earlier", "The second row"]) {
    writeFileSync(at("beans", "plan.md"), `${words}\n`);
    github.git(beans, "add", "-A");
    github.git(
      beans,
      ...["-c", "user.name=Someone", "-c", "user.email=someone@example.com"],
      ...["commit", "-q", "-m", words],
    );
  }

  // Medium: the three where something waits, the rest told.
  await goTo(page, /^Deck/);
  await back(page);
  await expect(lines(page)).toHaveText([
    /^labels.*didn't arrive.*labels\.example/,
    /^notes3/,
    /^beans2 to push1beans\.example/,
  ]);
  await expect(piece(page)).toContainText("and 2 more");
  await settled(page);
  await page.screenshot(picture("medium"));

  // Large: all of them, and what waits under the pointer in words.
  await page.getByRole("button", { name: "Arrange" }).click();
  const tray = page.getByRole("dialog", { name: "Arrange the deck" });
  await tray.getByRole("button", { name: "beans, GitHub" }).click();
  await piece(page).getByRole("button", { name: "Large" }).click();
  await piece(page, "github/beans").getByRole("button", { name: "Small" }).click();
  await tray.getByRole("button", { name: "Done" }).click();
  await settled(page);
  await expect(lines(page)).toHaveCount(5);
  const foot = piece(page).locator(".github-deck-foot");
  await piece(page).scrollIntoViewIfNeeded();
  // the pointer elsewhere: the first thing that waits
  await page.mouse.move(5, 5);
  await expect(foot).toContainText("labels1 of 2 checks failed: window");
  await lines(page).filter({ hasText: "weather" }).hover();
  await expect(foot).toContainText("weather2.5 is out");
  await lines(page).filter({ hasText: "labels" }).hover();
  await expect(foot).toContainText("labels1 of 2 checks failed: window");
  await settled(page);
  await page.screenshot(picture("large"));
  await lines(page).filter({ hasText: "notes" }).hover();
  await expect(foot).toContainText("notes3 files to commit: Beans.md, Peas.md and 1 more");
  const spot = (name: string) => piece(page).getByRole("button", { name, exact: true });
  await spot("1 pull request to look at, beans").hover();
  await expect(foot).toContainText("1 pull request to look at");
  await spot("2 commits to push, beans").focus();
  await expect(foot).toContainText("2 commits to push");
  // one where nothing waits leaves the words as they are
  await expect(lines(page).filter({ hasText: "planner" })).toContainText("checks running");

  // Pressed, each leads to where it is done with. On the way from a line to its button the words stay.
  await lines(page).filter({ hasText: "notes" }).hover();
  await foot.getByRole("button", { name: "Commit" }).hover();
  await settled(page);
  await expect(foot).toContainText("notes3 files to commit");
  await foot.getByRole("button", { name: "Commit" }).click();
  await expect(card(page, "notes").getByRole("form", { name: "Commit" })).toBeVisible();
  await goTo(page, /^Deck/);
  await spot("2 commits to push, beans").click();
  await expect(card(page, "beans").getByRole("region", { name: "Push" })).toBeVisible();
  await goTo(page, /^Deck/);
  await piece(page).getByRole("button", { name: "1 of 2 checks failed, labels" }).first().click();
  await expect(card(page, "labels").getByRole("region", { name: "Checks" })).toBeVisible();
  // a version looked at is no news any more
  await goTo(page, /^Deck/);
  await piece(page).getByRole("button", { name: "2.5 is out, weather" }).first().click();
  await expect(card(page, "weather").getByRole("list", { name: "Releases" })).toBeVisible();
  await goTo(page, /^Deck/);
  await expect(lines(page).filter({ hasText: "weather" })).toContainText(/2\.5, /);
  await expect(foot).not.toContainText("weather");

  // Small: one repository alone, and all of them as one line with their sums.
  const alone = piece(page, "github/beans");
  await expect(alone).toContainText("2 to push");
  await expect(alone).toContainText("beans.example");
  await alone.getByRole("button", { name: "Pull requests to look at" }).click();
  await expect(
    card(page, "beans")
      .getByRole("group", { name: "What is shown" })
      .getByRole("button", { name: /^Pull requests/ }),
  ).toHaveAttribute("aria-pressed", "true");
  await goTo(page, /^Deck/);
  await page.getByRole("button", { name: "Arrange" }).click();
  await piece(page).getByRole("button", { name: "Small" }).click();
  await tray.getByRole("button", { name: "Done" }).click();
  await settled(page);
  for (const words of [
    "3 to commit",
    "2 to push",
    "2 live",
    "checks failed in 1",
    "1 pull request",
  ])
    await expect(piece(page)).toContainText(words);
  await page.screenshot(picture("small"));
  // a check that failed, a pull request and checks running, all three at once: none runs past the others' edge
  const wide = await piece(page)
    .locator(".github-deck-state")
    .evaluate((row) => {
      const { right } = row.getBoundingClientRect();
      return [...row.children]
        .filter((e) => e.getBoundingClientRect().right > right + 1)
        .map((e) => e.textContent);
    });
  expect(wide).toEqual([]);
  await piece(page).getByRole("button", { name: "3 to commit" }).click();
  await expect(card(page, "notes").getByRole("form", { name: "Commit" })).toBeVisible();

  // In every width nothing of it stands past its piece.
  await goTo(page, /^Deck/);
  await page.getByRole("button", { name: "Arrange" }).click();
  await piece(page).getByRole("button", { name: "Large" }).click();
  await tray.getByRole("button", { name: "Done" }).click();
  for (const [width, height] of [
    [1000, 800],
    [640, 700],
  ] as const) {
    await sized(app, width, height);
    await settled(page);
    await piece(page).scrollIntoViewIfNeeded();
    await page.screenshot(picture(`wide-${width}`));
    const past = await piece(page).evaluate((el) => {
      const all = el.getBoundingClientRect();
      return [...el.querySelectorAll("*")]
        .filter((e) => {
          const r = e.getBoundingClientRect();
          return r.width > 0 && (r.right > all.right + 1 || r.bottom > all.bottom + 1);
        })
        .map((e) => e.className);
    });
    expect(past).toEqual([]);
  }
  await app.close();
});
