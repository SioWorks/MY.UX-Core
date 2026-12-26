import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { answerOf, checksOf, wroteOf } from "../github/answers";
import { type MadeUpGitHub, madeUpGitHub } from "../github/github";
import { settled } from "./launch";
import { beans, withBeans } from "./on-github";

// THE CHECK: the checks of a repository, opened from its way: how each went, why one failed, that
// put on the clipboard for an AI, and one run again. GitHub is made up, gh stood in for.

test.use({ actionTimeout: 9000 });

let root: string;
let github: MadeUpGitHub;
test.beforeEach(async () => {
  root = mkdtempSync(path.join(tmpdir(), "my-ux-checks-"));
  github = await madeUpGitHub();
  github.put("garden/beans", { "README.md": "# Beans\n" });
});
test.afterEach(async () => {
  await github.close();
  rmSync(root, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });
});

const all = (page: Page) =>
  beans(page).getByRole("list", { name: "The checks" }).getByRole("listitem");
const wrote = (page: Page) => beans(page).getByRole("list", { name: "What it wrote" });
const press = (page: Page, name: string) => beans(page).getByRole("button", { name }).click();
const asked = () => {
  const file = path.join(github.answers, "asked");
  return existsSync(file) ? readFileSync(file, "utf8").trim().split("\n") : [];
};
const picture = (name: string) => ({
  path: test.info().outputPath(`${name}-${process.platform}.png`),
});

const to = "2026-12-24T10:00:41Z";
const steps = (how: string): [string, string, string?, string?][] => [
  ["Set up", "SUCCESS", "2026-12-24T10:00:00Z", "2026-12-24T10:00:04Z"],
  ["The tests", how, "2026-12-24T10:00:04Z", to],
];
const build = { id: 101, name: "build", how: "SUCCESS", to, steps: steps("SUCCESS") };
/** GitHub from now on: the check "test" as it stands, on the way and by itself. */
function tell(id: number, how: string): void {
  const [state, overall] =
    how === "IN_PROGRESS" ? [how, "PENDING"] : ["COMPLETED", how === "SUCCESS" ? how : "FAILURE"];
  github.tell(
    "garden/beans",
    answerOf({
      overall,
      checks: [
        { name: "build", status: "COMPLETED", conclusion: "SUCCESS" },
        { name: "test", status: state, conclusion: state === "COMPLETED" ? how : null },
      ],
    }),
  );
  github.tell(
    "checks/garden/beans",
    checksOf([build, { id, name: "test", how, to, steps: steps(how) }]),
  );
}

/** The repository fetched; what the window copies and what is opened is kept here. */
async function start() {
  const { app, page } = await withBeans(root, github);
  await page.evaluate(() => {
    const kept = window as unknown as { copied: string };
    Object.defineProperty(navigator.clipboard, "writeText", {
      value: async (words: string) => {
        kept.copied = words;
      },
    });
  });
  await app.evaluate(({ shell }) => {
    const opened: string[] = [];
    Object.assign(globalThis, { opened });
    shell.openExternal = async (url: string) => void opened.push(url);
  });
  return { app, page };
}

test("why a check failed: opened from the way, its lines, copied for an AI, and run again", async () => {
  tell(102, "FAILURE");
  github.tell(
    "lines/102",
    wroteOf("The tests", [
      "##[group]Run npm test",
      "##[endgroup]",
      ...Array.from({ length: 30 }, (_, i) => `  ✓ bed ${i + 1} has its label`),
      "  ✘ every seed has a label",
      "",
      "    tests/labels.test.ts, line 40",
      "    Expected 12 labels, found 11",
      "    The label for the runner beans is missing.",
      "",
      "  1 failed, 30 passed",
      "##[error]Process completed with exit code 1.",
    ]),
  );
  github.tell("again/102", "The workflow run containing this job is already running");
  const { app, page } = await start();

  // Pressed on the way, the repository opens at its checks, the failed one first, and why.
  await press(page, "1 of 2 checks failed");
  await expect(all(page)).toHaveText([
    /^test\s*failed after 41 seconds$/,
    /^build\s*passed after 41/,
  ]);
  await expect(wrote(page).getByRole("listitem").first()).toHaveText("28 lines left out");
  await expect(wrote(page)).toContainText("Expected 12 labels, found 11");
  await expect(beans(page)).toContainText("test failed at: The tests");
  await expect(beans(page)).toContainText("it ran npm test");
  await expect(
    beans(page).getByRole("group", { name: "What of it is shown" }).getByRole("button"),
  ).toHaveText(["About", "History", "Checks1 failed", "Releases"]);
  await settled(page);
  await page.screenshot(picture("failed"));

  // For an AI: what is to be done, where it lies, and what the check wrote.
  await press(page, "Copy for an AI");
  await expect(beans(page).getByRole("button", { name: "Copied" })).toBeVisible();
  const copied = await page.evaluate(() => (window as unknown as { copied: string }).copied);
  expect(copied).toContain("A check of my repository garden/beans failed on GitHub.");
  expect(copied).toContain("- Where it lies: github/beans, in my home");
  expect(copied).toContain("- That ran: npm test");
  expect(copied).toContain("\n    Expected 12 labels, found 11\n");
  await press(page, "Open this check");
  await expect
    .poll(() => app.evaluate(() => (globalThis as unknown as { opened: string[] }).opened))
    .toEqual(["https://github.com/garden/beans/actions/runs/1/job/102"]);

  // Nothing runs again unless it is pressed; GitHub's no is said, and nothing begins.
  expect(asked().filter((a) => a.startsWith("again"))).toEqual([]);
  await press(page, "Run it again");
  await expect(beans(page)).toContainText("GitHub is still at work on the checks");
  github.untell("again/102");
  await press(page, "Run it again");
  await expect(all(page).first()).toContainText("begins again");
  expect(asked().filter((a) => a.startsWith("again"))).toEqual(["again/102", "again/102"]);

  // It begins, with a new number: here, and on the way, which hears of it from here.
  tell(103, "IN_PROGRESS");
  await expect(all(page)).toHaveText([/^test\s*running$/, /^build/]);
  await expect(beans(page).getByRole("button", { name: "checks running" })).toBeVisible();
  await expect(beans(page).getByRole("list", { name: "Its steps" })).toContainText(
    "The tests running",
  );
  tell(103, "SUCCESS");
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(all(page).filter({ hasText: "test" })).toHaveText(
    /^test\s*passed after 41 seconds$/,
  );
  await expect(beans(page).getByRole("button", { name: "2 checks passed" })).toBeVisible();
  await expect(beans(page).getByRole("button", { name: "Copy for an AI" })).toHaveCount(0);
  await expect(beans(page).getByRole("region", { name: "test", exact: true })).toBeVisible();
  await settled(page);
  await page.screenshot(picture("passed"));

  // Pressed again on the way, it closes; what was looked at is kept for the next one opened.
  await press(page, "2 checks passed");
  await expect(all(page)).toHaveCount(0);
  await press(page, "beans");
  await expect(all(page)).toHaveCount(2);
  await app.close();
});

test("a check of another service, and one whose lines are gone, say what is known of them", async () => {
  const check = { name: "test", status: "COMPLETED", conclusion: "FAILURE" };
  github.tell(
    "garden/beans",
    answerOf({ overall: "FAILURE", checks: [check, { context: "The site", state: "FAILURE" }] }),
  );
  github.tell(
    "checks/garden/beans",
    checksOf([
      {
        id: 102,
        name: "test",
        how: "FAILURE",
        found: [{ at: "src/beans.ts", line: 40, words: "Expected 12 labels, found 11" }],
      },
      { name: "The site", how: "FAILURE", words: "Deployment failed", page: "https://a.example/1" },
    ]),
  );
  const { app, page } = await start();
  await press(page, "2 of 2 checks failed");
  await expect(beans(page).getByRole("list", { name: "What it says" })).toHaveText(
    "src/beans.ts:40: Expected 12 labels, found 11",
  );
  await expect(beans(page)).toContainText("GitHub has none of the lines this check wrote");
  await expect(beans(page).getByRole("button", { name: "Run it again" })).toBeEnabled();

  await all(page).filter({ hasText: "The site" }).getByRole("button").click();
  await expect(beans(page).getByRole("list", { name: "What it says" })).toHaveText(
    "Deployment failed",
  );
  await expect(beans(page).getByRole("button", { name: "Run it again" })).toHaveCount(0);
  await press(page, "Copy for an AI");
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { copied: string }).copied))
    .toContain("Deployment failed");
  await press(page, "Open this check");
  await expect
    .poll(() => app.evaluate(() => (globalThis as unknown as { opened: string[] }).opened))
    .toEqual(["https://a.example/1"]);
  await app.close();
});
