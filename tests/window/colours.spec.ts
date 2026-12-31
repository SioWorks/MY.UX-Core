import {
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
import { type ElectronApplication, expect, type Locator, type Page, test } from "@playwright/test";
import type eightFile from "../../palettes/eight.json";
import { launch, makeHome, settled, sized } from "./launch";

// THE CHECK: the colours a person gives files and folders. Given by a right-click, the menu with
// the mouse and with the keys; shown wherever the Desk names the file; kept in the home's
// my.ux.json and nowhere in the file; going along with a new name, a move, a log its AI titles;
// gone with the bin.

let root: string;
let home: string;
test.beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "my-ux-colours-"));
  home = path.join(root, "home");
});
test.afterEach(() => rmSync(root, { recursive: true, force: true }));

const eight: typeof eightFile = JSON.parse(
  readFileSync(path.join(import.meta.dirname, "../../palettes/eight.json"), "utf8"),
);
type Colour = keyof typeof eight.light;
type Role = "background" | "text" | "full";
const rgb = (hex: string) =>
  `rgb(${[1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)).join(", ")})`;
const WHITE = "rgb(255, 255, 255)";

const garden = (...names: string[]) => path.join(home, "brains", "Garden", ...names);
const LOG = "G.1 - Prompt Log - 01.12.2026 -- Where do the beans go.md";
const logs = (...names: string[]) => garden("Planting", "Prompt Logs", ...names);

/** A home with a brain of files, folders and one log, in light. */
async function planted(app: ElectronApplication, page: Page): Promise<void> {
  await makeHome(app, page, home);
  const write = (file: string, text: string) => {
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, text);
  };
  write(garden("Plan.md"), "See [Beans](Beds/Beans.md).\n");
  write(garden("Beds", "Beans.md"), "Back to [Plan](../Plan.md).\n");
  write(garden("Beds", "Herbs.md"), "Thyme.\n");
  mkdirSync(garden("Old"), { recursive: true });
  write(
    logs(LOG),
    `---\nsession: G.1\ndate: 01.12.2026\ntitle: Where do the beans go\nmodel: An AI\n---\n\n## Prompt ${1}:\nWhere?\n\n### Answer ${1}:\n`,
  );
  const mark = path.join(home, "my.ux.json");
  writeFileSync(
    mark,
    JSON.stringify({
      ...JSON.parse(readFileSync(mark, "utf8")),
      added: ["logs"],
      look: { palette: "iris", mode: "light", picture: null, soft: 0.25, quiet: 0.45 },
    }),
  );
  await page.reload();
  await openDesk(page);
}
const openDesk = (page: Page) =>
  page.getByRole("navigation", { name: "MY.UX" }).getByRole("button", { name: /^Desk/ }).click();
const kept = () => JSON.parse(readFileSync(path.join(home, "my.ux.json"), "utf8")).colours;

const tree = (page: Page) => page.getByRole("list", { name: "The brain Garden" });
const row = (page: Page, name: string) => tree(page).getByRole("button", { name, exact: true });
/** The whole row, its ⋯ with it: what carries the colour in the tree. */
const item = (page: Page, name: string) => row(page, name).locator("..");
const menu = (page: Page) => page.getByRole("menu");
const pick = (page: Page, what: "Background" | "Text", colour: string) =>
  menu(page)
    .getByRole("group", { name: what })
    .getByRole("menuitemradio", { name: colour, exact: true })
    .click();
const shows = async (of: Locator, what: "background-color" | "color", colour: Colour, role: Role) =>
  expect(of).toHaveCSS(what, rgb(eight.light[colour][role]));

test("given by a right-click, with the mouse or the keys, and taken away again", async () => {
  const user = path.join(root, "user");
  let { app, page } = await launch(user);
  await planted(app, page);
  await sized(app, 1280, 820);
  const before = readFileSync(garden("Plan.md"), "utf8");

  // A folder: the menu holds its actions and the colours, and stays while they are tried.
  await row(page, "Beds").click({ button: "right" });
  await expect(menu(page).getByRole("menuitem")).toHaveText([
    "New note here",
    "New folder here",
    "Rename",
    "Move to bin",
  ]);
  await expect(menu(page).getByRole("menuitemradio")).toHaveCount(18);
  await pick(page, "Background", "Yellow");
  await shows(item(page, "Beds"), "background-color", "yellow", "background");
  await pick(page, "Background", "Green");
  await pick(page, "Text", "Red");
  await expect(menu(page).getByRole("menuitemradio", { name: "Green", checked: true })).toHaveCount(
    1,
  );
  await settled(page);
  await page.screenshot({ path: test.info().outputPath(`menu-${process.platform}.png`) });
  await page.keyboard.press("Escape");
  await expect(menu(page)).toHaveCount(0);
  await shows(item(page, "Beds"), "background-color", "green", "background");
  await shows(row(page, "Beds"), "color", "red", "text");
  await expect.poll(kept).toEqual({ "brains/Garden/Beds": { background: "green", text: "red" } });
  // the row alone: what is in the folder keeps its own
  await row(page, "Beds").click();
  await expect(item(page, "Beans")).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");

  // A file, with the keys alone: down past Rename to the background, along to Blue, down to the text.
  await row(page, "Plan").click({ button: "right" });
  await expect(menu(page).getByRole("menuitem", { name: "Rename" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  for (let i = 0; i < 6; i++) await page.keyboard.press("ArrowRight");
  await expect(
    menu(page)
      .getByRole("group", { name: "Background" })
      .getByRole("menuitemradio", { name: "Blue" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowDown");
  await expect(
    menu(page).getByRole("group", { name: "Text" }).getByRole("menuitemradio", { name: "None" }),
  ).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(menu(page).getByRole("menuitem", { name: "Move to bin" })).toBeFocused();
  await page.keyboard.press("Escape");
  // closed, the row it was asked for on has the keys again; a name to be typed takes them itself
  await expect(row(page, "Plan")).toBeFocused();
  await row(page, "Plan").click({ button: "right" });
  await page.keyboard.press("Enter");
  await expect(page.getByRole("textbox", { name: "New name for Plan" })).toBeFocused();
  await page.keyboard.press("Escape");
  await shows(item(page, "Plan"), "background-color", "blue", "background");

  // Open, it shows its colour in full, under white writing; over the note, soft again.
  await row(page, "Plan").click();
  await shows(item(page, "Plan"), "background-color", "blue", "full");
  await expect(row(page, "Plan")).toHaveCSS("color", WHITE);
  await shows(
    page.getByRole("heading", { name: "Plan", exact: true }),
    "background-color",
    "blue",
    "background",
  );
  expect(readFileSync(garden("Plan.md"), "utf8")).toBe(before);
  await app.close();

  // Started again, they stand; taken away, nothing of them is left.
  ({ app, page } = await launch(user));
  await openDesk(page);
  await shows(item(page, "Beds"), "background-color", "green", "background");
  await row(page, "Beds").click({ button: "right" });
  await pick(page, "Background", "None");
  await pick(page, "Text", "None");
  await page.keyboard.press("Escape");
  await expect(item(page, "Beds")).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect.poll(kept).toEqual({ "brains/Garden/Plan.md": { background: "blue" } });
  await app.close();
});

test("shown, and given, wherever the Desk names the file", async () => {
  const { app, page } = await launch(path.join(root, "user"));
  await planted(app, page);
  await sized(app, 1280, 820);
  await row(page, "Beds").click();
  await row(page, "Beans").click();

  // In the links, by a right-click there: the colours alone, and the tree shows it too.
  const links = page.getByRole("region", { name: "Linked from" });
  await links.getByRole("button", { name: /Plan/ }).click({ button: "right" });
  await expect(menu(page).getByRole("menuitem")).toHaveCount(0);
  await pick(page, "Background", "Pink");
  await page.keyboard.press("Escape");
  await shows(
    links.getByRole("button", { name: /Plan/ }),
    "background-color",
    "pink",
    "background",
  );
  await shows(item(page, "Plan"), "background-color", "pink", "background");

  // Over the open note; and in what it points at, once Plan is open.
  await page.getByRole("heading", { name: "Beans", exact: true }).click({ button: "right" });
  await pick(page, "Text", "Violet");
  await page.keyboard.press("Escape");
  await row(page, "Plan").click();
  await shows(
    page.getByRole("region", { name: "From here" }).getByRole("button", { name: /Beans/ }),
    "color",
    "violet",
    "text",
  );

  // Always read, Ongoing, and what a search finds.
  const always = page.getByRole("button", { name: "AGENTS.md", exact: true });
  await always.click({ button: "right" });
  await pick(page, "Background", "Teal");
  await page.keyboard.press("Escape");
  await shows(always, "background-color", "teal", "background");
  const ongoing = page
    .getByRole("region", { name: "Logs" })
    .getByRole("button", { name: /Where do the beans go/ });
  await ongoing.click({ button: "right" });
  await pick(page, "Background", "Orange");
  await page.keyboard.press("Escape");
  await shows(ongoing, "background-color", "orange", "background");
  await ongoing.click();
  await shows(ongoing, "background-color", "orange", "full");
  await shows(
    page.getByRole("heading", { name: "Where do the beans go" }),
    "background-color",
    "orange",
    "background",
  );
  await settled(page);
  await page.screenshot({ path: test.info().outputPath(`desk-${process.platform}.png`) });
  await page.getByRole("searchbox", { name: "Search all brains" }).fill("plan");
  const found = page
    .getByRole("list", { name: "Found" })
    .getByRole("button", { name: /Plan/ })
    .first();
  await shows(found, "background-color", "pink", "background");

  // In a low window, at its foot, the menu still stands inside.
  await sized(app, 900, 480);
  await page.keyboard.press("Escape");
  const last = tree(page).locator(".desk-row").last();
  await last.scrollIntoViewIfNeeded();
  await last.click({ button: "right" });
  await settled(page);
  const inside = await menu(page).evaluate((e) => {
    const b = e.getBoundingClientRect();
    return b.top >= 0 && b.left >= 0 && b.bottom <= innerHeight && b.right <= innerWidth;
  });
  expect(inside).toBe(true);
  await app.close();
});

test("a new name, a move, the bin, a log its AI titles: the colours go along", async () => {
  const { app, page } = await launch(path.join(root, "user"));
  await planted(app, page);
  await sized(app, 1280, 820);
  // the bin, answered by the check
  await app.evaluate(({ shell }) => {
    shell.trashItem = async (full: string) => {
      const { rmSync } = process.getBuiltinModule("node:fs");
      rmSync(full, { recursive: true });
    };
  });
  const give = async (name: string, what: "Background" | "Text", colour: string) => {
    await row(page, name).click({ button: "right" });
    await pick(page, what, colour);
    await page.keyboard.press("Escape");
  };
  await give("Beds", "Background", "Green");
  await row(page, "Beds").click();
  await give("Beans", "Text", "Red");
  await give("Herbs", "Background", "Violet");
  await row(page, "Planting").click();
  await row(page, "Prompt Logs").click();
  const log = tree(page).locator(".desk-row", { hasText: "G.1" });
  await log.click({ button: "right" });
  await pick(page, "Background", "Teal");
  await page.keyboard.press("Escape");

  // The folder renamed, then dragged into another: its own and its files' with it.
  await row(page, "Beds").focus();
  await page.keyboard.press("F2");
  await page.getByRole("textbox", { name: "New name for Beds" }).fill("Rows");
  await page.keyboard.press("Enter");
  await shows(item(page, "Rows"), "background-color", "green", "background");
  await shows(row(page, "Beans"), "color", "red", "text");
  await row(page, "Rows").dragTo(row(page, "Old"));
  await expect.poll(() => existsSync(garden("Old", "Rows", "Beans.md"))).toBe(true);
  const teal = { [`brains/Garden/Planting/Prompt Logs/${LOG}`]: { background: "teal" } };
  await expect.poll(kept).toEqual({
    "brains/Garden/Old/Rows": { background: "green" },
    "brains/Garden/Old/Rows/Beans.md": { text: "red" },
    "brains/Garden/Old/Rows/Herbs.md": { background: "violet" },
    ...teal,
  });

  // A file in the bin is coloured no more, and one made anew by its name has none.
  if ((await row(page, "Old").getAttribute("aria-expanded")) !== "true")
    await row(page, "Old").click();
  await row(page, "Herbs").click({ button: "right" });
  await menu(page).getByRole("menuitem", { name: "Move to bin" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Move to bin" }).click();
  await expect(row(page, "Herbs")).toHaveCount(0);
  await expect.poll(() => Object.keys(kept())).not.toContain("brains/Garden/Old/Rows/Herbs.md");

  // Renamed on disk, as an AI titles a log: known again, it keeps its colour, though it was not open.
  const titled = LOG.replace("Where do the beans go", "The south wall");
  renameSync(logs(LOG), logs(titled));
  await expect
    .poll(() => kept()[`brains/Garden/Planting/Prompt Logs/${titled}`])
    .toEqual({ background: "teal" });
  expect(kept()[`brains/Garden/Planting/Prompt Logs/${LOG}`]).toBeUndefined();
  await shows(log.locator(".."), "background-color", "teal", "background");
  await app.close();
});
