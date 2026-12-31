import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { answerOpen, answerSave, launch, settled } from "./launch";

// THE CHECK, step 2: the home folder, made and opened through the first run,
// and notes read and saved through the bridge, with the guards on.

let root: string;
test.beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "my-ux-home-"));
});
test.afterEach(() => rmSync(root, { recursive: true, force: true }));

test("the first run makes a home, the computer remembers it, and finds it again", async () => {
  const userData = path.join(root, "user");
  const mine = path.join(root, "homes", "Mine");

  let { app, page } = await launch(userData);
  await expect(page.locator('#shell[data-home="none"]')).toBeAttached();
  await expect(page.getByRole("heading", { name: "Where should your work live?" })).toBeVisible();
  await settled(page);
  await page.screenshot({ path: test.info().outputPath(`first-run-${process.platform}.png`) });
  await answerSave(app, mine);
  await page.getByRole("button", { name: "Make a new home" }).click();
  await expect(page.locator('#shell[data-home="ready"]')).toBeAttached();
  await expect(page).toHaveTitle("MY.UX — Mine");
  await app.close();

  expect(readdirSync(mine).sort()).toEqual([
    "AGENTS.md",
    "CLAUDE.md",
    "brains",
    "my.ux.json",
    "parts",
  ]);
  expect(JSON.parse(readFileSync(path.join(mine, "my.ux.json"), "utf8"))).toEqual({ format: 1 });
  expect(JSON.parse(readFileSync(path.join(userData, "computer.json"), "utf8"))).toEqual({
    home: mine,
  });

  ({ app, page } = await launch(userData));
  await expect(page.locator('#shell[data-home="ready"]')).toBeAttached();
  await app.close();

  // Moved, and copied without its empty folders — as git copies a home to another computer.
  const moved = path.join(root, "homes", "Moved");
  renameSync(mine, moved);
  rmSync(path.join(moved, "brains"), { recursive: true });
  rmSync(path.join(moved, "parts"), { recursive: true });
  ({ app, page } = await launch(userData));
  await expect(page.locator('#shell[data-home="missing"]')).toBeAttached();
  await expect(page.getByText(mine)).toBeVisible();
  await answerOpen(app, moved);
  await page.getByRole("button", { name: "Open a home" }).click();
  await expect(page).toHaveTitle("MY.UX — Moved");
  await app.close();
  expect(readdirSync(moved).sort()).toEqual([
    "AGENTS.md",
    "CLAUDE.md",
    "brains",
    "my.ux.json",
    "parts",
  ]);
});

test("a my.ux.json with a conflict of git's in it is said, and the home opens once it is mended", async () => {
  const user = path.join(root, "user");
  const home = path.join(root, "homes", "Mine");
  const file = path.join(home, "my.ux.json");
  mkdirSync(path.join(home, "brains", "One"), { recursive: true });
  mkdirSync(user);
  writeFileSync(path.join(user, "computer.json"), JSON.stringify({ home }));
  const conflict = '{\n  "format": 1,\n<<<<<<< HEAD\n  "off": []\n=======\n>>>>>>> theirs\n}\n';
  writeFileSync(file, conflict);

  const { app, page } = await launch(user);
  await expect(page.locator('#shell[data-home="unreadable"]')).toBeAttached();
  await expect(page.getByRole("heading", { name: "MY.UX can't read my.ux.json" })).toBeVisible();
  await expect(page.getByText(home)).toBeVisible();
  await answerOpen(app, home);
  await page.getByRole("button", { name: "Open a home" }).click();
  await expect(page.getByRole("alert")).toHaveText(/can't read the my.ux.json in that folder/);
  // notes are asked for and saved all the same, and nothing is written over the file
  expect(
    await page.evaluate(() => window.myux.notes.save("brains/One/new.md", "new", null)),
  ).toMatchObject({ ok: true });
  expect(readFileSync(file, "utf8")).toBe(conflict);

  writeFileSync(file, '{ "format": 1 }\n');
  await expect(page.locator('#shell[data-home="ready"]')).toBeAttached();
  await app.close();
});

test("a folder that is not a home is not opened, and a full folder is not written into", async () => {
  const empty = path.join(root, "empty");
  const full = path.join(root, "full");
  mkdirSync(empty);
  mkdirSync(full);
  writeFileSync(path.join(full, "theirs.txt"), "someone's");

  const { app, page } = await launch(path.join(root, "user"));
  await answerOpen(app, empty);
  await page.getByRole("button", { name: "Open a home" }).click();
  await expect(page.getByRole("alert")).toHaveText(/isn't a home/);

  await answerSave(app, full);
  await page.getByRole("button", { name: "Make a new home" }).click();
  await expect(page.getByRole("alert")).toHaveText(/other things in that folder already/);
  await expect(page.locator('#shell[data-home="none"]')).toBeAttached();
  await app.close();

  expect(readdirSync(full)).toEqual(["theirs.txt"]);
  expect(readdirSync(empty)).toEqual([]);
});

test("notes through the bridge: read, save, the guard on versions, the watch", async () => {
  const home = path.join(root, "home");
  const { app, page } = await launch(path.join(root, "user"));
  await answerSave(app, home);
  await page.getByRole("button", { name: "Make a new home" }).click();
  await expect(page.locator('#shell[data-home="ready"]')).toBeAttached();

  mkdirSync(path.join(home, "brains", "One"));
  const today = path.join(home, "brains", "One", "today.md");
  writeFileSync(today, "first");

  expect(await page.evaluate(() => window.myux.brains.list())).toEqual({
    ok: true,
    value: ["One"],
  });
  expect(await page.evaluate(() => window.myux.notes.list("One"))).toEqual({
    ok: true,
    value: [{ path: "brains/One/today.md", kind: "note", changed: expect.any(Number) }],
  });

  const read = await page.evaluate(() => window.myux.notes.read("brains/One/today.md"));
  if (!read.ok) throw new Error(`read refused: ${read.reason}`);
  expect(read.value.text).toBe("first");

  const saved = await page.evaluate(
    (version) => window.myux.notes.save("brains/One/today.md", "second", version),
    read.value.version,
  );
  if (!saved.ok) throw new Error(`save refused: ${saved.reason}`);
  expect(readFileSync(today, "utf8")).toBe("second");

  // A change from outside reaches the window.
  await page.evaluate(() => {
    const seen: { path: string; exists: boolean }[] = [];
    (window as unknown as { seen: typeof seen }).seen = seen;
    window.myux.onChange((change) => seen.push(change));
  });
  await page.waitForTimeout(400);
  await page.evaluate(() => {
    (window as unknown as { seen: unknown[] }).seen.length = 0;
  });
  writeFileSync(today, "written from outside");
  await expect
    .poll(() =>
      page.evaluate(() =>
        (window as unknown as { seen: { path: string }[] }).seen.some(
          (change) => change.path === "brains/One/today.md",
        ),
      ),
    )
    .toBe(true);

  // A save over a version the disk has moved past is refused, and nothing is written.
  expect(
    await page.evaluate(
      (version) => window.myux.notes.save("brains/One/today.md", "mine", version),
      saved.value.version,
    ),
  ).toEqual({ ok: false, reason: "changed" });
  expect(readFileSync(today, "utf8")).toBe("written from outside");

  // The guards hold through the bridge: a way out, and something that is not a path.
  expect(await page.evaluate(() => window.myux.notes.read("../outside.md"))).toEqual({
    ok: false,
    reason: "outside",
  });
  expect(await page.evaluate(() => window.myux.notes.read(42 as unknown as string))).toEqual({
    ok: false,
    reason: "outside",
  });

  // A new note.
  expect(
    await page.evaluate(() => window.myux.notes.save("brains/One/new.md", "new", null)),
  ).toMatchObject({ ok: true });
  expect(existsSync(path.join(home, "brains", "One", "new.md"))).toBe(true);
  await app.close();
});
