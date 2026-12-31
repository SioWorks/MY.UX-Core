import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { writeOver } from "./hand";
import { dotted, launch, makeHome } from "./launch";

// THE CHECK: what was typed is not lost. A note's unsaved words stand when its row is pressed
// again, when another tab was opened, when the window was loaded anew — and when the file changed
// meanwhile, the choice is offered. A file from Windows opens unchanged and keeps its line ends.
// A new log's words stand in its brain until the log is made; a prompt that would break it is
// said; what a log's box holds back stands under the log's new name. A note gone with its folder
// is made again or let go; another home of the same name never shows this one's words.

let root: string;
let home: string;
test.beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "my-ux-kept-"));
  home = path.join(root, "home");
});
test.afterEach(() => rmSync(root, { recursive: true, force: true }));

const at = (relative: string) => path.join(home, ...relative.split("/"));
const goTo = (page: Page, place: RegExp) =>
  page.getByRole("navigation", { name: "MY.UX" }).getByRole("button", { name: place }).click();
const tree = (page: Page, brain: string) =>
  page.getByRole("list", { name: `The brain ${brain}`, exact: true });

test("unsaved words: the same row pressed, another tab, the window loaded anew, the file changed", async () => {
  const { app, page } = await launch(path.join(root, "user"));
  await makeHome(app, page, home);
  mkdirSync(at("brains/Work"), { recursive: true });
  writeFileSync(at("brains/Work/plan.md"), "One.\n");
  writeFileSync(at("brains/Work/windows.md"), "One.\r\nTwo.\r\nThree.\r\n");
  await goTo(page, /^Desk/);
  const note = page.getByRole("textbox", { name: "The note" });
  const row = (name: RegExp) => tree(page, "Work").getByRole("button", { name });

  // A file from Windows: opened, it is as saved; written into at its end, every line keeps its ending.
  await row(/^windows/).click();
  await expect(note).toContainText("Three.");
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await note.press("ControlOrMeta+End");
  await page.keyboard.type("Four.");
  await expect(page.getByText("Not saved", { exact: true })).toBeVisible();
  await page.keyboard.press("ControlOrMeta+s");
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  expect(readFileSync(at("brains/Work/windows.md"), "utf8")).toBe(
    "One.\r\nTwo.\r\nThree.\r\nFour.",
  );
  // taken in from outside, shorter than where the cursor stands
  writeFileSync(at("brains/Work/windows.md"), "Short.\r\n");
  await expect(note).toHaveText("Short.");
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();

  // emptied and written anew, it is still a file from Windows
  await note.press("ControlOrMeta+a");
  await page.keyboard.press("Backspace");
  await page.keyboard.type("A");
  await page.keyboard.press("Enter");
  await page.keyboard.type("B");
  await page.keyboard.press("ControlOrMeta+s");
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  expect(readFileSync(at("brains/Work/windows.md"), "utf8")).toBe("A\r\nB");

  await row(/^plan/).click();
  await expect(note).toHaveText("One.");
  await writeOver(note, "Mine, not saved.");
  await row(/^plan/).click();
  await expect(note).toHaveText("Mine, not saved.");
  await expect(page.getByText("Not saved", { exact: true })).toBeVisible();

  await goTo(page, /^Modules/);
  await expect(note).toHaveCount(0);
  await goTo(page, /^Desk/);
  await expect(note).toHaveText("Mine, not saved.");

  await page.reload();
  await goTo(page, /^Desk/);
  await expect(note).toHaveText("Mine, not saved.");
  await expect(page.getByText("Not saved", { exact: true })).toBeVisible();
  expect(readFileSync(at("brains/Work/plan.md"), "utf8")).toBe("One.\n");

  // Changed on disk while the Desk was away: said when it is back, and the words are still there.
  await goTo(page, /^Deck/);
  writeFileSync(at("brains/Work/plan.md"), "From outside.\n");
  await goTo(page, /^Desk/);
  await expect(page.getByRole("alert")).toContainText("Changed on disk.");
  await expect(note).toHaveText("Mine, not saved.");
  await page.getByRole("alert").getByRole("button", { name: "Keep mine" }).click();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  expect(readFileSync(at("brains/Work/plan.md"), "utf8")).toBe("Mine, not saved.");

  // Saved, nothing is held for the next start: the note that was open is, as it is on disk.
  await page.reload();
  expect(
    await page.evaluate(() => Object.keys(localStorage).filter((key) => key.includes("unsaved"))),
  ).toEqual([]);
  writeFileSync(at("brains/Work/plan.md"), "Written while the Desk was away.\n");
  await goTo(page, /^Desk/);
  await expect(note).toHaveText("Written while the Desk was away.");
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();

  await app.close();
});

test("a new log's words, one for each brain; a prompt that would break it; a log's new name", async () => {
  const { app, page } = await launch(path.join(root, "user"));
  await makeHome(app, page, home);
  for (const brain of ["Sessions", "Work"]) {
    mkdirSync(at(`brains/${brain}/Book/Prompt Logs`), { recursive: true });
    writeFileSync(at(`brains/${brain}/PROMPT LOGS.md`), "# Our own rules\n");
  }
  await goTo(page, /^Modules/);
  await page.getByRole("button", { name: "+ Add to home" }).click();
  await expect(
    page
      .getByRole("region", { name: "Session logs", exact: true })
      .getByText("Added", { exact: true }),
  ).toBeVisible();
  const day = dotted(new Date());
  const log = (brain: string, title: string) =>
    at(`brains/${brain}/Book/Prompt Logs/B.1 - Prompt Log - ${day} -- ${title}.md`);
  const slots = [1, 2, 3].map((n) => `## Prompt ${n}:\n\n### Answer ${n}:\n`).join("\n");
  writeFileSync(log("Work", "First words"), `---\nsession: B.1\n---\n\n${slots}`);
  await goTo(page, /^Desk/);

  const brains = page.getByRole("navigation", { name: "Brains" });
  const begin = page.getByRole("button", { name: "+ New log" });
  const draft = page.getByRole("region", { name: "New log" });
  const first = draft.getByRole("textbox", { name: "First prompt" });
  await brains.getByRole("button", { name: "Sessions" }).click();
  await begin.click();
  await draft.getByRole("textbox", { name: "New series' name" }).fill("Garden");
  await first.fill("Where do the beans go?");
  await draft.getByRole("combobox", { name: "Model" }).fill("An AI");

  // Another brain's new log is its own; this one stands, also after the window is loaded anew.
  await brains.getByRole("button", { name: "Work" }).click();
  await begin.click();
  await expect(first).toHaveValue("");
  await page.reload();
  await goTo(page, /^Desk/);
  await brains.getByRole("button", { name: "Sessions" }).click();
  await begin.click();
  await expect(first).toHaveValue("Where do the beans go?");
  await expect(draft.getByRole("textbox", { name: "New series' name" })).toHaveValue("Garden");

  const make = draft.getByRole("button", { name: "Make the log" });
  await first.fill("Look at this:\n```\nnever closed");
  await expect(draft.getByRole("status")).toContainText("a code block is still open");
  await expect(make).toBeDisabled();
  await first.fill("Look at this:\n```\nclosed\n```");
  await expect(draft.getByRole("status")).toHaveCount(0);
  await make.click();
  await expect(page.getByRole("region", { name: "Start the session" })).toBeVisible();
  // made, it is let go: the next one begins empty
  await begin.click();
  await expect(first).toHaveValue("");
  await expect(draft.getByRole("combobox", { name: "Model" })).toHaveValue("An AI");

  // Words a log's box holds back stand when the AI gives the log its title.
  await brains.getByRole("button", { name: "Work" }).click();
  await page.getByRole("region", { name: "Logs" }).getByRole("button", { name: /^B\.1/ }).click();
  // until it is open, the log before it stands there, with a box of its own
  await expect(page.getByRole("heading", { name: "First words" })).toBeVisible();
  const box = page.getByRole("textbox", { name: `Prompt ${1}` });
  await box.fill("```\nnot closed yet");
  await expect(page.getByText("Not in the log yet:")).toBeVisible();
  renameSync(log("Work", "First words"), log("Work", "A better title"));
  await expect(page.getByRole("heading", { name: "A better title" })).toBeVisible();
  await expect(box).toHaveValue("```\nnot closed yet");
  await app.close();
});

test("a note gone with its folder: made again, or let go; another home of the same name", async () => {
  const user = path.join(root, "user");
  const first = await launch(user);
  await makeHome(first.app, first.page, home);
  mkdirSync(at("brains/Work/Trip/Days"), { recursive: true });
  writeFileSync(at("brains/Work/Trip/Days/one.md"), "One.\n");
  writeFileSync(at("brains/Work/plan.md"), "The plan.\n");
  const { page } = first;
  await goTo(page, /^Desk/);
  const note = page.getByRole("textbox", { name: "The note" });
  const alert = page.getByRole("alert");
  const row = (name: RegExp) => tree(page, "Work").getByRole("button", { name });
  await row(/^Trip/).click();
  await row(/^Days/).click();
  await row(/^one/).click();
  await writeOver(note, "Mine.");

  // Its folder gone: kept, it is made again where it was.
  rmSync(at("brains/Work/Trip"), { recursive: true });
  await expect(alert).toContainText("No longer on disk.");
  await alert.getByRole("button", { name: "Keep mine" }).click();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await expect(alert).toHaveCount(0);
  expect(readFileSync(at("brains/Work/Trip/Days/one.md"), "utf8")).toBe("Mine.");

  // Gone again and let go: nothing is held, and the Desk goes on.
  await writeOver(note, "Mine, once more.");
  rmSync(at("brains/Work/Trip"), { recursive: true });
  await expect(alert).toContainText("No longer on disk.");
  await alert.getByRole("button", { name: "Let it go" }).click();
  await row(/^plan/).click();
  await expect(note).toHaveText("The plan.");
  expect(existsSync(at("brains/Work/Trip"))).toBe(false);

  // Another home of the same name, opened on this computer: its Desk opens without them.
  await writeOver(note, "Only in the first home.");
  await page.reload();
  await goTo(page, /^Desk/);
  await expect(note).toHaveText("Only in the first home.");
  await first.app.close();
  const other = path.join(root, "other", "home");
  cpSync(home, other, { recursive: true });
  writeFileSync(path.join(user, "computer.json"), JSON.stringify({ home: other }));
  const second = await launch(user);
  await goTo(second.page, /^Desk/);
  await expect(tree(second.page, "Work")).toBeVisible();
  await expect(second.page.getByRole("textbox", { name: "The note" })).toHaveCount(0);
  await second.app.close();
});
