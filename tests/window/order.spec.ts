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
import { type ElectronApplication, expect, type Page, test } from "@playwright/test";
import { answerOpen, launch, settled, sized } from "./launch";

// THE ORDER AND THE PLACE: what is in a folder put in an order of the person's own, by dragging and
// with the keys, kept with the home; all folders closed and opened with one press; and the Desk as
// it was left, after another tab and after MY.UX was closed. Then the home disconnected.

let root: string;
let home: string;
test.beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "my-ux-order-"));
  home = path.join(root, "Mine");
  const brain = path.join(home, "brains", "Garden");
  mkdirSync(path.join(home, "parts"), { recursive: true });
  for (const [folder, notes] of [
    ["Beds", ["North", "South"]],
    ["Beds/Old", ["Moss"]],
    ["Tools", ["Rake", "Saw", "Spade"]],
    [".", ["Beans", "Water"]],
  ] as const) {
    mkdirSync(path.join(brain, folder), { recursive: true });
    for (const note of notes) writeFileSync(path.join(brain, folder, `${note}.md`), `${note}\n`);
  }
  mkdirSync(path.join(home, "brains", "Kitchen"));
  writeFileSync(
    path.join(home, "brains", "Kitchen", "Soup.md"),
    "Soup, with [beans](../Garden/Beans.md)\n",
  );
  writeFileSync(path.join(home, "my.ux.json"), `${JSON.stringify({ format: 1 }, null, 2)}\n`);
  mkdirSync(path.join(root, "user"));
  writeFileSync(path.join(root, "user", "computer.json"), JSON.stringify({ home }));
});
test.afterEach(() => rmSync(root, { recursive: true, force: true }));

const start = async () => {
  const run = await launch(path.join(root, "user"));
  await sized(run.app, 1280, 820);
  return run;
};
const goTo = (page: Page, name: RegExp) =>
  page.getByRole("navigation", { name: "MY.UX" }).getByRole("button", { name }).click();
const spine = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "Brains" }).getByRole("button", { name, exact: true });
const tree = (page: Page, brain = "Garden") =>
  page.getByRole("list", { name: `The brain ${brain}` });
const row = (page: Page, name: string) => tree(page).getByRole("button", { name, exact: true });
/** The rows as they stand, from top to bottom. */
const rows = (page: Page, brain?: string) =>
  tree(page, brain).locator("[data-row]").allInnerTexts();
const order = () => JSON.parse(readFileSync(path.join(home, "my.ux.json"), "utf8")).order;

/** Drags a row and lets it go on another: at its upper edge, its middle or its lower edge. Asked first where the line, or the folder's frame, shows. */
async function drag(page: Page, from: string, to: string, where: "over" | "into" | "under") {
  // pressed while its panel still glides in, a row is not taken up
  await settled(page);
  const part = { over: 0.12, into: 0.5, under: 0.88 }[where];
  const hold = await row(page, from).boundingBox();
  const aim = await row(page, to).boundingBox();
  if (!hold || !aim) throw new Error("a row is not there");
  await page.mouse.move(hold.x + 40, hold.y + hold.height / 2);
  await page.mouse.down();
  await page.mouse.move(hold.x + 46, hold.y + hold.height / 2 + 4, { steps: 3 });
  await expect(tree(page).locator(".desk-dragged")).toContainText(from);
  await page.mouse.move(aim.x + 60, aim.y + aim.height * part, { steps: 8 });
  const shown = { over: ".desk-before", into: ".desk-drop", under: ".desk-after" }[where];
  // a hand is never quite still, and the browser says where a drag is only while it moves
  let by = 0;
  await expect(async () => {
    by = 1 - by;
    await page.mouse.move(aim.x + 60 + by, aim.y + aim.height * part);
    await expect(tree(page).locator(shown)).toContainText(to, { timeout: 100 });
  }).toPass();
  await page.mouse.up();
  await expect(tree(page).locator(".desk-before, .desk-after, .desk-drop")).toHaveCount(0);
}

test("an order of one's own: dragged, with the keys, kept with the home, and A to Z again", async () => {
  let { app, page } = await start();
  await goTo(page, /^Desk/);
  await expect.poll(() => rows(page)).toEqual(["Beds", "Tools", "Beans", "Water"]);
  expect(order()).toBeUndefined();

  // Between two rows: notes and folders mixed. No file is touched.
  await drag(page, "Water", "Beds", "over");
  await expect.poll(() => rows(page)).toEqual(["Water", "Beds", "Tools", "Beans"]);
  await expect.poll(order).toEqual({ "brains/Garden": ["Water.md", "Beds", "Tools", "Beans.md"] });
  await drag(page, "Beds", "Beans", "under");
  await expect.poll(() => rows(page)).toEqual(["Water", "Tools", "Beans", "Beds"]);
  expect(readdirSync(path.join(home, "brains", "Garden")).sort()).toEqual(
    ["Beans.md", "Beds", "Tools", "Water.md"].sort(),
  );

  // Inside a folder too; and the middle of a folder is still the way into it.
  await row(page, "Tools").click();
  await drag(page, "Spade", "Rake", "over");
  await expect
    .poll(() => rows(page))
    .toEqual(["Water", "Tools", "Spade", "Rake", "Saw", "Beans", "Beds"]);
  await drag(page, "Beans", "Beds", "into");
  await expect.poll(() => rows(page)).toEqual(["Water", "Tools", "Spade", "Rake", "Saw", "Beds"]);
  await expect(page.getByRole("status")).toContainText("Moved. 1 link in 1 note written anew.");
  expect(existsSync(path.join(home, "brains", "Garden", "Beds", "Beans.md"))).toBe(true);

  // Between two rows of another folder: moved there, and it stands where the line was.
  await drag(page, "Water", "Rake", "under");
  await expect.poll(() => rows(page)).toEqual(["Tools", "Spade", "Rake", "Water", "Saw", "Beds"]);
  await expect.poll(order).toEqual({
    "brains/Garden": ["Tools", "Beds"],
    "brains/Garden/Tools": ["Spade.md", "Rake.md", "Water.md", "Saw.md"],
  });

  // With the keys, and the row keeps them.
  await row(page, "Saw").focus();
  await page.keyboard.press("Alt+ArrowUp");
  await page.keyboard.press("Alt+ArrowUp");
  await expect.poll(() => rows(page)).toEqual(["Tools", "Spade", "Saw", "Rake", "Water", "Beds"]);
  await expect(row(page, "Saw")).toBeFocused();

  // A new name stands where the old one stood; what comes later stands at the end; a file gone and
  // there under a new name from outside is a new one.
  await page.keyboard.press("F2");
  await page.getByRole("textbox", { name: "New name for Saw" }).fill("Big saw");
  await page.keyboard.press("Enter");
  await expect
    .poll(() => rows(page))
    .toEqual(["Tools", "Spade", "Big saw", "Rake", "Water", "Beds"]);
  writeFileSync(path.join(home, "brains", "Garden", "Tools", "Axe.md"), "Axe\n");
  await expect
    .poll(() => rows(page))
    .toEqual(["Tools", "Spade", "Big saw", "Rake", "Water", "Axe", "Beds"]);
  renameSync(
    path.join(home, "brains", "Garden", "Tools", "Spade.md"),
    path.join(home, "brains", "Garden", "Tools", "Shovel.md"),
  );
  await expect
    .poll(() => rows(page))
    .toEqual(["Tools", "Big saw", "Rake", "Water", "Axe", "Shovel", "Beds"]);
  await page.screenshot({ path: test.info().outputPath("order.png") });

  // There again when MY.UX opens next; a folder put back stands A to Z, the others as they were.
  await app.close();
  ({ app, page } = await start());
  await goTo(page, /^Desk/);
  await expect
    .poll(() => rows(page))
    .toEqual(["Tools", "Big saw", "Rake", "Water", "Axe", "Shovel", "Beds"]);
  await row(page, "Tools").click({ button: "right" });
  await page.getByRole("menuitem", { name: "Back to A to Z" }).click();
  await expect
    .poll(() => rows(page))
    .toEqual(["Tools", "Axe", "Big saw", "Rake", "Shovel", "Water", "Beds"]);
  await expect.poll(order).toEqual({ "brains/Garden": ["Tools", "Beds"] });
  await page.getByRole("button", { name: "Actions for the brain Garden" }).click();
  await page.getByRole("menuitem", { name: "Back to A to Z" }).click();
  await expect.poll(order).toBeUndefined();
  expect((await rows(page))[0]).toBe("Beds");
  await app.close();
});

test("asked for as it stands from A to Z, a folder gets no order; into itself nothing goes", async () => {
  const { app, page } = await start();
  await goTo(page, /^Desk/);
  await row(page, "Beds").click();
  await expect
    .poll(() => rows(page))
    .toEqual(["Beds", "Old", "North", "South", "Tools", "Beans", "Water"]);
  // a note into a folder, where its name would put it anyway
  await drag(page, "Beans", "North", "over");
  await expect
    .poll(() => rows(page))
    .toEqual(["Beds", "Old", "Beans", "North", "South", "Tools", "Water"]);
  expect(order()).toBeUndefined();
  // a folder over what is in it: no line, and nothing happens
  const hold = await row(page, "Beds").boundingBox();
  const inside = await row(page, "North").boundingBox();
  if (!hold || !inside) throw new Error("a row is not there");
  await page.mouse.move(hold.x + 40, hold.y + hold.height / 2);
  await page.mouse.down();
  await page.mouse.move(inside.x + 60, inside.y + 4, { steps: 8 });
  await page.mouse.move(inside.x + 62, inside.y + 4, { steps: 2 });
  await expect(tree(page).locator(".desk-dragged")).toHaveCount(1);
  await expect(tree(page).locator(".desk-before, .desk-after, .desk-drop")).toHaveCount(0);
  await page.mouse.up();
  expect(await rows(page)).toEqual(["Beds", "Old", "Beans", "North", "South", "Tools", "Water"]);
  await app.close();
});

test("closed and opened all together; the Desk stands as it was left, after a tab and after a start", async () => {
  // a brain with a list longer than the window
  const long = path.join(home, "brains", "Kitchen");
  for (let i = 10; i < 70; i++) writeFileSync(path.join(long, `Dish ${i}.md`), `Dish ${i}\n`);
  let { app, page } = await start();
  const all = (what: "Close" | "Open") =>
    page.getByRole("button", { name: `${what} all folders`, exact: true });
  await goTo(page, /^Desk/);
  await all("Open").click();
  await expect
    .poll(() => rows(page))
    .toEqual([
      "Beds",
      "Old",
      "Moss",
      "North",
      "South",
      "Tools",
      "Rake",
      "Saw",
      "Spade",
      "Beans",
      "Water",
    ]);
  await row(page, "Moss").click();
  await expect(page.getByRole("textbox", { name: "The note" })).toHaveText("Moss");
  await all("Close").click();
  await expect.poll(() => rows(page)).toEqual(["Beds", "Tools", "Beans", "Water"]);

  // Another tab and back: the open note does not open its folders again.
  await goTo(page, /^Deck/);
  await goTo(page, /^Desk/);
  await expect(page.getByRole("textbox", { name: "The note" })).toHaveText("Moss");
  await expect.poll(() => rows(page)).toEqual(["Beds", "Tools", "Beans", "Water"]);

  // Another brain looked at, scrolled, no note opened in it: there again too.
  await spine(page, "Kitchen").click();
  await expect(
    tree(page, "Kitchen").getByRole("button", { name: "Dish 69", exact: true }),
  ).toBeAttached();
  await expect(all("Close").or(all("Open"))).toHaveCount(0);
  const list = page.locator(".desk-column-body");
  const scrolled = () => list.evaluate((l) => Math.round(l.scrollTop));
  await list.hover();
  await page.mouse.wheel(0, 700);
  await expect.poll(scrolled).toBeGreaterThan(500);
  // the wheel runs on for a moment, and what it came to is kept when it rests
  let was = -1;
  await expect
    .poll(async () => {
      const [before, now] = [was, await scrolled()];
      was = now;
      return before === now;
    })
    .toBe(true);
  await page.waitForTimeout(400);
  await goTo(page, /^Deck/);
  await goTo(page, /^Desk/);
  await expect(spine(page, "Kitchen")).toHaveAttribute("aria-pressed", "true");
  await expect.poll(scrolled).toBe(was);

  // Closed and started again: the brain, its list, the note that was open, the folders closed.
  await app.close();
  ({ app, page } = await start());
  await goTo(page, /^Desk/);
  await expect(page.getByRole("textbox", { name: "The note" })).toHaveText("Moss");
  await expect(spine(page, "Kitchen")).toHaveAttribute("aria-pressed", "true");
  await expect
    .poll(() => page.locator(".desk-column-body").evaluate((l) => Math.round(l.scrollTop)))
    .toBe(was);
  await spine(page, "Garden").click();
  await expect.poll(() => rows(page)).toEqual(["Beds", "Tools", "Beans", "Water"]);

  // A note opened from elsewhere opens its folders.
  await page.getByRole("searchbox", { name: "Search the brains" }).fill("South");
  await page.getByRole("list", { name: "Found" }).getByRole("button").first().click();
  await page.getByRole("searchbox", { name: "Search the brains" }).fill("");
  await expect
    .poll(() => rows(page))
    .toEqual(["Beds", "Old", "North", "South", "Tools", "Beans", "Water"]);
  // its folders open at once, the note when it is read
  await expect(page.getByRole("textbox", { name: "The note" })).toHaveText("South");
  // gone while MY.UX was closed, it is not asked for
  await app.close();
  rmSync(path.join(home, "brains", "Garden", "Beds", "South.md"));
  ({ app, page } = await start());
  await goTo(page, /^Desk/);
  await expect.poll(() => rows(page)).toEqual(["Beds", "Old", "North", "Tools", "Beans", "Water"]);
  await expect(page.getByRole("textbox", { name: "The note" })).toHaveCount(0);
  await expect(page.getByRole("status")).toHaveCount(0);
  await app.close();
});

test("a log its AI titles keeps its place", async () => {
  const logs = path.join(home, "brains", "Garden", "Prompt Logs");
  const log = (n: number, title: string) => `G.${n} - Prompt Log - 0${n}.12.2026 -- ${title}.md`;
  mkdirSync(logs);
  for (const n of [1, 2, 3])
    writeFileSync(
      path.join(logs, log(n, "Where do they go")),
      `---\nsession: G.${n}\ndate: 0${n}.12.2026\ntitle: Where do they go\nmodel: An AI\n---\n\n## Prompt ${1}:\nWhere?\n\n### Answer ${1}:\n`,
    );
  const placed = [3, 1, 2].map((n) => log(n, "Where do they go"));
  writeFileSync(
    path.join(home, "my.ux.json"),
    JSON.stringify({ format: 1, added: ["logs"], order: { "brains/Garden/Prompt Logs": placed } }),
  );
  const { app, page } = await start();
  await goTo(page, /^Desk/);
  await page.getByRole("button", { name: "Open all folders", exact: true }).click();
  const named = () =>
    tree(page)
      .locator('[data-row*="Prompt Logs/"]')
      .evaluateAll((all) => all.map((r) => (r as HTMLElement).dataset.row?.split("/").pop()));
  await expect.poll(named).toEqual(placed);
  const titled = log(1, "The south wall");
  renameSync(path.join(logs, log(1, "Where do they go")), path.join(logs, titled));
  await expect.poll(named).toEqual([placed[0], titled, placed[2]]);
  await expect.poll(order).toEqual({ "brains/Garden/Prompt Logs": [placed[0], titled, placed[2]] });
  await app.close();
});

/** The home's name at the bar's end. */
const homeMenu = (page: Page) => page.getByRole("button", { name: "Mine", exact: true });
const kept = (_: ElectronApplication) =>
  JSON.parse(readFileSync(path.join(root, "user", "computer.json"), "utf8"));

test("the home disconnected: asked first, the start again, no file touched, and opened as it was", async () => {
  const { app, page } = await start();
  await goTo(page, /^Desk/);
  await row(page, "Beans").click();
  const note = page.getByRole("textbox", { name: "The note" });
  await expect(note).toHaveText("Beans");
  await note.press("ControlOrMeta+a");
  await page.keyboard.insertText("Beans, not saved");
  await expect(page.getByText("Not saved", { exact: true })).toBeVisible();
  const files = () => readdirSync(home, { recursive: true }).map(String).sort();
  const before = files();

  // in the smallest window its name is out of sight, and still what the button is called
  await sized(app, 640, 480);
  await homeMenu(page).click();
  const menu = page.getByRole("dialog", { name: "Home" });
  await expect(menu).toContainText(path.basename(root));
  await menu.getByRole("button", { name: "Disconnect this home" }).click();
  await expect(menu).toContainText("The folder and every file in it stay.");
  await page.screenshot({ path: test.info().outputPath("home.png") });
  // Keep has the keys, and changes nothing
  await expect(menu.getByRole("button", { name: "Keep" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(menu).toHaveCount(0);
  expect(kept(app)).toEqual({ home });

  await homeMenu(page).click();
  await menu.getByRole("button", { name: "Disconnect this home" }).click();
  await menu.getByRole("button", { name: "Disconnect", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Where your work lives" })).toBeVisible();
  await expect(page.locator('#shell[data-home="none"]')).toBeAttached();
  await expect.poll(() => page.title()).toBe("MY.UX");
  expect(kept(app)).toEqual({});
  expect(files()).toEqual(before);
  expect(readFileSync(path.join(home, "brains", "Garden", "Beans.md"), "utf8")).toBe("Beans\n");
  // nobody watches the folder any more, and nothing of it is answered
  expect(await page.evaluate(() => window.myux.brains.list())).toEqual({
    ok: false,
    reason: "no-home",
  });

  // Opened again: as it was left, the unsaved words too.
  await answerOpen(app, home);
  await page.getByRole("button", { name: "Open a home" }).click();
  await expect(page.locator('#shell[data-home="ready"]')).toBeAttached();
  await goTo(page, /^Desk/);
  await expect(note).toHaveText("Beans, not saved");
  await expect(page.getByText("Not saved", { exact: true })).toBeVisible();
  await app.close();
});
