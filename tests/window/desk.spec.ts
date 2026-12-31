import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { drag } from "./hand";
import { launch, makeHome, settled, sized } from "./launch";

// THE CHECK: the Desk, pressed like a hand — a brain made, a note made,
// written and saved; changed from outside and taken in; changed from outside
// with typing unsaved, and the choice offered. Then links: written as paths
// by the picker, followed, listed both ways; the live view and its source; search.
// Then the tree: folders, renaming and moving with links mended, the bin, the dot.
// Then the foundation: made with a home, read in order, its imports followed and mended.

let root: string;
test.beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "my-ux-desk-"));
});
test.afterEach(() => rmSync(root, { recursive: true, force: true }));

/** The note written anew as a hand does it: everything chosen with the keys, then typed over. `fill` chooses behind the editor's back, and a slow machine's editor has not heard of it when the words come. */
async function writeOver(note: Locator, words: string): Promise<void> {
  await note.press("ControlOrMeta+a");
  await note.page().keyboard.insertText(words);
}

test("the Desk: a brain, a note, saving, and changes from outside", async () => {
  const home = path.join(root, "home");
  const { app, page } = await launch(path.join(root, "user"));
  await makeHome(app, page, home);

  const tile = page.getByRole("article", { name: "Desk" });
  await expect(tile).toContainText("Your notes live in brains");

  await page
    .getByRole("navigation", { name: "MY.UX" })
    .getByRole("button", { name: "Desk" })
    .click();
  await page.getByRole("textbox", { name: "New brain's name" }).fill("Work");
  await page.getByRole("button", { name: "New brain" }).click();
  await expect(spine(page, "Work")).toHaveAttribute("aria-pressed", "true");

  // A name no system can hold is refused, and said.
  await make(page, "note", "a:b");
  await expect(page.getByRole("status")).toContainText("doesn't work on every system");

  const name = page.getByRole("textbox", { name: "Name of a new note or folder" });
  await name.fill("today");
  await name.press("Enter");
  const note = page.getByRole("textbox", { name: "The note" });
  await expect(note).toBeVisible();
  const file = path.join(home, "brains", "Work", "today.md");
  expect(readFileSync(file, "utf8")).toBe("");
  // Its place counts what changed outside: the person's own note is none of it.
  const tab = page
    .getByRole("navigation", { name: "MY.UX" })
    .getByRole("button", { name: /^Desk/ });
  await expect(tab).toHaveText("Desk");

  await writeOver(note, "written by hand");
  await expect(page.getByText("Not saved")).toBeVisible();
  await page.keyboard.press("ControlOrMeta+s");
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  expect(readFileSync(file, "utf8")).toBe("written by hand");
  await settled(page);
  await page.screenshot({ path: test.info().outputPath(`desk-${process.platform}.png`) });

  // Changed from outside, nothing typed: taken in by itself.
  writeFileSync(file, "written by an AI");
  await expect(note).toHaveText("written by an AI");

  // Changed from outside with typing unsaved: it waits. Load the file.
  await writeOver(note, "mine, unsaved");
  writeFileSync(file, "written by git");
  const changed = page.getByRole("alert");
  await expect(changed).toContainText("Changed on disk.");
  await changed.getByRole("button", { name: "Load the file" }).click();
  await expect(note).toHaveText("written by git");

  // Again — and this time keep mine.
  await writeOver(note, "mine, kept");
  writeFileSync(file, "written from outside again");
  await expect(changed).toContainText("Changed on disk.");
  await changed.getByRole("button", { name: "Keep mine" }).click();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  expect(readFileSync(file, "utf8")).toBe("mine, kept");

  // A note made from outside appears in the tree; the tile counts it.
  mkdirSync(path.join(home, "brains", "Work", "Ideas"));
  writeFileSync(path.join(home, "brains", "Work", "Ideas", "later.md"), "later");
  const tree = page.getByRole("list", { name: "The brain Work" });
  await tree.getByRole("button", { name: "Ideas", exact: true }).click();
  await expect(tree.getByRole("button", { name: "later", exact: true })).toBeVisible();
  await page
    .getByRole("navigation", { name: "MY.UX" })
    .getByRole("button", { name: "Deck" })
    .click();
  await expect(tile.locator(".desk-dial-said")).toHaveText(/^2notes/);
  await app.close();
});

/** Opens the Desk from the top bar. */
/** A new note or folder, named at the top of the brain as a hand would: its sign, its name, Enter. */
async function make(page: Page, kind: "note" | "folder", name: string) {
  await page
    .getByRole("button", { name: kind === "note" ? "New note" : "New folder", exact: true })
    .click();
  const field = page.getByRole("textbox", { name: "Name of a new note or folder" });
  await field.fill(name);
  await field.press("Enter");
}

/** A brain on the spine. */
const spine = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "Brains" }).getByRole("button", { name, exact: true });

async function openDesk(page: Page) {
  await page
    .getByRole("navigation", { name: "MY.UX" })
    .getByRole("button", { name: /^Desk/ })
    .click();
}

test("links: the picker writes a path; followed, listed both ways; live and source; search", async () => {
  const home = path.join(root, "home");
  const { app, page } = await launch(path.join(root, "user"));
  await makeHome(app, page, home);
  const work = path.join(home, "brains", "Work");
  mkdirSync(path.join(work, "Ideas"), { recursive: true });
  writeFileSync(
    path.join(work, "plan.md"),
    "# The plan\nSee [the colours](Ideas/colours.md) and [[today]].\n\n- first\n- **second**\n",
  );
  writeFileSync(path.join(work, "today.md"), "Today.\n");
  writeFileSync(
    path.join(work, "Ideas", "colours.md"),
    "# Colours\nBack to [plan](../plan.md).\nThe ground is decided.\n",
  );
  await openDesk(page);

  const tree = page.getByRole("list", { name: "The brain Work" });
  await tree.getByRole("button", { name: "plan", exact: true }).click();
  const note = page.getByRole("textbox", { name: "The note" });
  const editor = page.locator(".desk-editor");

  // Away from the editor, the live view reads clean: no marks, two links, both there.
  await expect(note).toContainText("The plan");
  await expect(note).not.toContainText("#");
  await expect(note).not.toContainText("](Ideas");
  await expect(note).not.toContainText("**");
  await expect(editor.locator(".cm-md-link")).toHaveCount(2);
  await expect(editor.locator(".cm-md-link.missing")).toHaveCount(0);
  await expect(editor.locator(".cm-md-bullet")).toHaveCount(2);

  // Its links, both ways.
  const from = page.getByRole("region", { name: "From here" });
  await expect(from.getByRole("button")).toHaveText([/colours/, /today/]);
  const pointed = page.getByRole("region", { name: "Linked from" });
  await expect(pointed.getByRole("button")).toHaveText([/colours.*line 2/]);
  await settled(page);
  await page.screenshot({ path: test.info().outputPath(`desk-live-${process.platform}.png`) });

  // The source: every mark as written.
  await page.getByRole("button", { name: "Source" }).click();
  await expect(note).toContainText("[the colours](Ideas/colours.md)");
  await expect(note).toContainText("# The plan");

  // Typing [[ offers the notes; the one picked is written as a path from this note.
  await note.click();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.type("Next: [[col");
  const picker = page.locator(".cm-tooltip-autocomplete");
  await expect(picker).toContainText("colours");
  await page.screenshot({ path: test.info().outputPath(`desk-picker-${process.platform}.png`) });
  // the picker takes no keys for its first moments, so typing never picks by accident: a hand picks from the list
  await picker.getByRole("option", { name: /colours/ }).click();
  await expect(note).toContainText("Next: [colours](Ideas/colours.md)");
  await page.keyboard.type(" and [[nowhere]]");
  await page.keyboard.press("Escape");
  await expect(from.getByRole("button")).toHaveText([
    /colours/,
    /today/,
    /colours/,
    /missing.*nowhere/,
  ]);
  await page.keyboard.press("ControlOrMeta+s");
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  expect(readFileSync(path.join(work, "plan.md"), "utf8")).toContain(
    "Next: [colours](Ideas/colours.md) and [[nowhere]]",
  );

  // Back to the live view; a link leading nowhere shows so. ⌘- or Ctrl-click follows a link.
  await page.getByRole("button", { name: "Live" }).click();
  await page.locator(".desk-links").click({ position: { x: 40, y: 40 } });
  await expect(editor.locator(".cm-md-link.missing")).toHaveCount(1);
  await editor
    .locator(".cm-md-link", { hasText: "the colours" })
    .click({ modifiers: ["ControlOrMeta"] });
  await expect(page.locator(".desk-note .mx-title")).toHaveText("colours");
  await expect(note).toContainText("The ground is decided.");

  // Search, from anywhere: ⌘K or Ctrl+K; a finding opens its note at its line.
  await page.keyboard.press("ControlOrMeta+k");
  await expect(page.getByRole("searchbox", { name: "Search all brains" })).toBeFocused();
  await page.keyboard.type("decided");
  const found = page.getByRole("list", { name: "Found" });
  await expect(found.getByRole("button")).toHaveText([/colours.*line 3.*The ground is decided/]);
  await page.keyboard.press("Escape");
  await expect(tree).toBeVisible();
  await page.keyboard.press("ControlOrMeta+k");
  await page.keyboard.type("today");
  await expect(found.getByRole("button").first()).toContainText("in the name");
  await found.getByRole("button").first().click();
  await expect(page.locator(".desk-note .mx-title")).toHaveText("today");
  await app.close();
});

test("the tree: folders, renaming and moving with links mended, the bin, the dot", async () => {
  const home = path.join(root, "home");
  const { app, page } = await launch(path.join(root, "user"));
  await makeHome(app, page, home);
  const work = path.join(home, "brains", "Work");
  const read = (...names: string[]) => readFileSync(path.join(work, ...names), "utf8");
  mkdirSync(path.join(work, "Ideas"), { recursive: true });
  writeFileSync(path.join(work, "plan.md"), "See [colours](Ideas/colours.md) and [[today]].\n");
  writeFileSync(path.join(work, "today.md"), "Today.\n");
  writeFileSync(path.join(work, "Ideas", "colours.md"), "Back to [plan](../plan.md).\n");
  await openDesk(page);
  const tree = page.getByRole("list", { name: "The brain Work" });
  const row = (name: string) => tree.getByRole("button", { name, exact: true });
  const said = page.getByRole("status");

  // Folders start closed; a press opens one.
  await expect(row("plan")).toBeVisible();
  await expect(row("colours")).toBeHidden();
  await row("Ideas").click();
  await expect(row("Ideas")).toHaveAttribute("aria-expanded", "true");
  await expect(row("colours")).toBeVisible();

  // Renamed from its actions: the link to it by name follows.
  await row("today").click({ button: "right" });
  await page.getByRole("menuitem", { name: "Rename" }).click();
  await page.getByRole("textbox", { name: "New name for today" }).fill("day");
  await page.keyboard.press("Enter");
  await expect(row("day")).toBeVisible();
  await expect(said).toHaveText("Renamed. 1 link in 1 note updated.");
  expect(read("plan.md")).toBe("See [colours](Ideas/colours.md) and [[day]].\n");

  // F2 renames too: the path, and the link's words that were the name, follow.
  await row("colours").focus();
  await page.keyboard.press("F2");
  await page.getByRole("textbox", { name: "New name for colours" }).fill("palette");
  await page.keyboard.press("Enter");
  await expect(row("palette")).toBeVisible();
  expect(read("plan.md")).toBe("See [palette](Ideas/palette.md) and [[day]].\n");

  // Dragged onto a note at the brain's top: moved there; links both ways written from where they stand.
  await drag(tree, "palette", "plan", "over");
  await expect(said).toHaveText("Moved. 2 links in 2 notes updated.");
  expect(read("plan.md")).toBe("See [palette](palette.md) and [[day]].\n");
  expect(read("palette.md")).toBe("Back to [plan](plan.md).\n");

  // the tree stands in its new order first: rows that move while a note is in the hand are no
  // longer where it aimed
  await expect
    .poll(() =>
      tree
        .locator("[data-row]")
        .evaluateAll((all) => all.map((r) => (r as HTMLElement).dataset.row?.split("/").at(-1))),
    )
    .toEqual(["Ideas", "day.md", "palette.md", "plan.md"]);
  // Dragged onto a folder: into it. A link by name still leads, so nothing is written.
  await drag(tree, "day", "Ideas", "into");
  await expect(said).toHaveText("Moved.");
  expect(existsSync(path.join(work, "Ideas", "day.md"))).toBe(true);
  expect(read("plan.md")).toBe("See [palette](palette.md) and [[day]].\n");

  // A new folder at the top; a new note in it from its actions, opened at once.
  await make(page, "folder", "Later");
  await row("Later").click({ button: "right" });
  const menu = page.getByRole("menu", { name: "Actions for Later" });
  await expect(menu).toBeVisible();
  // it opens at the pointer, which pressed the row's middle — or, in a low window, as far above it
  // as it needs to stand inside — measured once its arrival has played
  await settled(page);
  const pressed = await row("Later").boundingBox();
  const opened = await menu.boundingBox();
  if (!pressed || !opened) throw new Error("the row or its menu has no place");
  const lowest = (await page.evaluate(() => innerHeight)) - opened.height - 8;
  const pointer = pressed.y + pressed.height / 2;
  expect(Math.abs(opened.y - Math.min(pointer, lowest))).toBeLessThan(3);
  await page.screenshot({ path: test.info().outputPath(`desk-tree-${process.platform}.png`) });
  await page.getByRole("menuitem", { name: "New note here" }).click();
  await page.getByRole("textbox", { name: "New note's name in Later" }).fill("idea");
  await page.keyboard.press("Enter");
  await expect(page.locator(".desk-note .mx-title")).toHaveText("idea");
  expect(existsSync(path.join(work, "Later", "idea.md"))).toBe(true);

  // With typing unsaved, the tree changes nothing.
  await page.getByRole("textbox", { name: "The note" }).click();
  await page.keyboard.type("unsaved");
  await row("plan").click({ button: "right" });
  await page.getByRole("menuitem", { name: "Rename" }).click();
  await page.getByRole("textbox", { name: "New name for plan" }).fill("plans");
  await page.keyboard.press("Enter");
  await expect(said).toHaveText("Save first.");
  await expect(row("plan")).toBeVisible();
  await page.keyboard.press("ControlOrMeta+s");
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();

  // The bin: asked first, with what points there. The check's bin is a scratch one, never the computer's.
  await app.evaluate(({ shell }) => {
    const fs = process.getBuiltinModule("node:fs");
    const binned: string[] = [];
    (globalThis as { binned?: string[] }).binned = binned;
    shell.trashItem = async (full: string) => {
      binned.push(full);
      fs.rmSync(full, { recursive: true });
    };
  });
  await row("palette").click({ button: "right" });
  await page.getByRole("menuitem", { name: "Move to bin" }).click();
  const ask = page.getByRole("alertdialog", { name: "Move to the bin" });
  await expect(ask).toContainText("Move “palette” to the bin? 1 note links to it.");
  await expect(ask.getByRole("button", { name: "Keep" })).toBeFocused();
  await ask.getByRole("button", { name: "Move to bin" }).click();
  await expect(said).toHaveText("Moved to the bin.");
  await expect(row("palette")).toBeHidden();
  expect(await app.evaluate(() => (globalThis as { binned?: string[] }).binned)).toEqual([
    path.join(work, "palette.md"),
  ]);

  // The dot: a note changed outside since it was last looked at; a closed folder carries it.
  await page.waitForTimeout(1100);
  writeFileSync(path.join(work, "Ideas", "day.md"), "Changed by an AI.\n");
  const dot = "Changed outside since you last looked";
  await expect(row("day")).toHaveAttribute("title", dot);
  await row("Ideas").click();
  await expect(row("Ideas")).toHaveAttribute("title", dot);
  await row("Ideas").click();
  await row("day").click();
  await expect(row("day")).not.toHaveAttribute("title");
  await app.close();
});

test("the foundation: made with a home, read in order, its imports followed and mended", async () => {
  const home = path.join(root, "home");
  const { app, page } = await launch(path.join(root, "user"));
  await makeHome(app, page, home);
  const read = (name: string) => readFileSync(path.join(home, name), "utf8");

  // A new home has one: the rules in AGENTS.md, for every AI; CLAUDE.md brings them to Claude.
  expect(read("CLAUDE.md")).toBe("@AGENTS.md\n");
  expect(read("AGENTS.md")).toContain("My rules for any AI that works in this folder.");
  await openDesk(page);
  const found = page.getByRole("region", { name: "Foundation" });
  await expect(found).toContainText("Always read");
  await expect(found.getByRole("list").getByRole("button")).toHaveText([
    /^1CLAUDE\.md1$/,
    /^2AGENTS\.md\d+pulled in by CLAUDE\.md$/,
  ]);
  await expect(found.getByRole("button", { name: /^Always read/ })).toContainText(
    /2 files · \d+ words/,
  );

  // A rules note brought in from outside: listed beneath what brings it in.
  mkdirSync(path.join(home, "brains", "Rules"), { recursive: true });
  writeFileSync(path.join(home, "brains", "Rules", "how we work.md"), "One step at a time.\n");
  writeFileSync(
    path.join(home, "AGENTS.md"),
    "# Rules\n\nAlways: @brains/Rules/how\\ we\\ work.md\n",
  );
  await expect(found.getByRole("list").getByRole("button")).toHaveText([
    /^1CLAUDE\.md/,
    /^2AGENTS\.md/,
    /^3how we work\.md5pulled in by AGENTS\.md$/,
  ]);

  // Opened from the foundation: its import is a link — listed, followed, and pointing back.
  await found.getByRole("button", { name: "AGENTS.md" }).click();
  await expect(page.locator(".desk-note .mx-title")).toHaveText("AGENTS");
  await expect(page.getByRole("region", { name: "From here" }).getByRole("button")).toHaveText([
    /import.*how we work.*line 3/,
  ]);
  await settled(page);
  await page.screenshot({
    path: test.info().outputPath(`desk-foundation-${process.platform}.png`),
  });
  await page.locator(".desk-editor .cm-md-link.import").click({ modifiers: ["ControlOrMeta"] });
  await expect(page.locator(".desk-note .mx-title")).toHaveText("how we work");
  await expect(page.getByRole("region", { name: "Linked from" }).getByRole("button")).toHaveText([
    /AGENTS.*line 3/,
  ]);

  // Renamed in the tree: the import follows, and the foundation with it.
  const tree = page.getByRole("list", { name: "The brain Rules" });
  await tree.getByRole("button", { name: "how we work", exact: true }).click({ button: "right" });
  await page.getByRole("menuitem", { name: "Rename" }).click();
  await page.getByRole("textbox", { name: "New name for how we work" }).fill("the rules");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status")).toHaveText("Renamed. 1 link in 1 note updated.");
  expect(read("AGENTS.md")).toBe("# Rules\n\nAlways: @brains/Rules/the\\ rules.md\n");
  await expect(found.getByRole("list").getByRole("button")).toHaveText([
    /^1CLAUDE/,
    /^2AGENTS/,
    /^3the rules\.md/,
  ]);

  // What leads nowhere, or out of the home, is named.
  writeFileSync(path.join(home, "CLAUDE.md"), "@AGENTS.md\n@gone.md\n@~/.claude/mine.md\n");
  await expect(found).toContainText("gone.mdmissing");
  await expect(found).toContainText("~/.claude/mine.mdoutside the home");

  // A home without one is offered one.
  rmSync(path.join(home, "CLAUDE.md"));
  rmSync(path.join(home, "AGENTS.md"));
  await expect(found).toContainText("none");
  await found.getByRole("button", { name: "Make AGENTS.md and CLAUDE.md" }).click();
  await expect(page.locator(".desk-note .mx-title")).toHaveText("AGENTS");
  expect(read("CLAUDE.md")).toBe("@AGENTS.md\n");
  await app.close();
});

test("the toolbar and the folding sides: marks put on and taken off, the size, the page, folded and kept", async () => {
  const home = path.join(root, "home");
  const user = path.join(root, "user");
  let { app, page } = await launch(user);
  await page.emulateMedia({ colorScheme: "dark" });
  await makeHome(app, page, home);
  const deskTab = () =>
    page.getByRole("navigation", { name: "MY.UX" }).getByRole("button", { name: /^Desk/ });
  await deskTab().click();
  await page.getByRole("textbox", { name: "New brain's name" }).fill("Work");
  await page.getByRole("button", { name: "New brain" }).click();
  await make(page, "note", "today");
  const note = page.getByRole("textbox", { name: "The note" });
  await note.fill("plain");
  const tools = page.getByRole("toolbar", { name: "Formatting" });
  const press = async (name: RegExp | string) => {
    await page.keyboard.press("ControlOrMeta+a");
    await tools
      .getByRole("button", typeof name === "string" ? { name, exact: true } : { name })
      .click();
  };

  // A mark put on, and taken off by the same button; a heading swapped for another; a list for a list.
  await page.getByRole("button", { name: "Source" }).click();
  await note.click();
  await press(/^Bold/);
  await expect(note).toHaveText("**plain**");
  await tools.getByRole("button", { name: /^Bold/ }).click();
  await expect(note).toHaveText("plain");
  await press("Heading 2");
  await expect(note).toHaveText("## plain");
  await press("Heading 1");
  await expect(note).toHaveText("# plain");
  await press("Heading 1");
  await expect(note).toHaveText("plain");
  await press("List");
  await press("Numbered list");
  await expect(note).toHaveText("1. plain");
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("ControlOrMeta+i");
  await expect(note).toHaveText("*1. plain*");

  // The size: two steps larger.
  const editor = page.locator(".desk-editor .cm-editor");
  await expect(editor).toHaveCSS("font-size", "15px");
  await tools.getByRole("button", { name: "Larger text" }).click();
  await tools.getByRole("button", { name: "Larger text" }).click();
  await expect(editor).toHaveCSS("font-size", "17px");

  // The page as paper, in a dark window: the look's own light card under the note.
  const iris = JSON.parse(
    readFileSync(path.join(import.meta.dirname, "../../palettes/iris.json"), "utf8"),
  );
  const rgb = (hex: string) =>
    `rgb(${[1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)).join(", ")})`;
  await page
    .getByRole("group", { name: "The page" })
    .getByRole("button", { name: "Paper" })
    .click();
  await expect(page.locator(".desk-editor")).toHaveCSS("background-color", rgb(iris.light.card));

  // Both sides folded — by a key and by a button; the note takes the room.
  const wide = async () => (await page.locator(".desk-note").boundingBox())?.width ?? 0;
  const before = await wide();
  await note.click();
  await page.keyboard.press("ControlOrMeta+BracketLeft");
  await expect(page.getByRole("button", { name: "Show the brain" })).toBeVisible();
  await expect(spine(page, "Work")).toBeVisible();
  await expect(page.getByRole("searchbox", { name: "Search all brains" })).toBeHidden();
  await page.getByRole("button", { name: "Fold the links" }).click();
  await expect(page.getByRole("navigation", { name: "The links, folded" })).toBeVisible();
  await expect.poll(wide).toBeGreaterThan(before + 400);
  await settled(page);
  await page.screenshot({ path: test.info().outputPath(`desk-focused-${process.platform}.png`) });

  // Kept: closed and opened again, the sides stay folded, the size and the page as they were.
  await app.close();
  ({ app, page } = await launch(user));
  await page.emulateMedia({ colorScheme: "dark" });
  await deskTab().click();
  await expect(page.getByRole("button", { name: "Show the brain" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "The links, folded" })).toBeVisible();

  // ⌘K opens the brain's side again, straight into the search.
  await page.keyboard.press("ControlOrMeta+k");
  await expect(page.getByRole("searchbox", { name: "Search all brains" })).toBeFocused();
  await page.locator(".desk-side").getByText("today", { exact: true }).click();
  await expect(page.locator(".desk-editor .cm-editor")).toHaveCSS("font-size", "17px");
  await expect(page.locator(".desk-editor")).toHaveCSS("background-color", rgb(iris.light.card));
  await page.getByRole("button", { name: "Show the links" }).click();
  await expect(page.getByRole("region", { name: "From here" })).toBeVisible();
  await app.close();
});

test("the spine: brains made and opened, their colours and counts; always read folded; folded, the spine stays", async () => {
  const home = path.join(root, "home");
  const { app, page } = await launch(path.join(root, "user"));
  await page.emulateMedia({ colorScheme: "dark" });
  await makeHome(app, page, home);
  await openDesk(page);

  // With no brain yet, the side asks for one's name, and the + leads to that same field; then the +
  // beside the spine makes the next.
  const first = page.getByRole("textbox", { name: "New brain's name" });
  await expect(first).toBeVisible();
  await first.blur();
  await page.getByRole("button", { name: "Make a brain" }).click();
  await expect(first).toHaveCount(1);
  await expect(first).toBeFocused();
  await first.fill("Work");
  await page.getByRole("button", { name: "New brain" }).click();
  await make(page, "note", "today");
  await expect(page.getByRole("textbox", { name: "The note" })).toBeVisible();
  await page.getByRole("button", { name: "Make a brain" }).click();
  await page.getByRole("textbox", { name: "New brain's name" }).fill("Ideas");
  await page.getByRole("button", { name: "New brain" }).click();
  await expect(page.getByRole("textbox", { name: "New brain's name" })).toBeHidden();
  await expect(spine(page, "Ideas")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("heading", { name: "Ideas" })).toBeVisible();

  // Each brain its colour, the same on every computer, and its count of notes.
  const { colourOfName } = await import("../../src/kit/ladder");
  const rgb = (hex: string) =>
    `rgb(${[1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)).join(", ")})`;
  await expect(spine(page, "Ideas")).toHaveCSS(
    "background-color",
    rgb(colourOfName("Ideas").dark.fill),
  );
  await expect(spine(page, "Work")).toContainText("1");
  await expect(spine(page, "Ideas")).toContainText("0");

  // One press opens another brain; the note stays open.
  await spine(page, "Work").click();
  await expect(spine(page, "Work")).toHaveAttribute("aria-pressed", "true");
  await expect(spine(page, "Ideas")).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator(".desk-column").getByText("today", { exact: true })).toBeVisible();

  // Always read stands above the brain, in a frame of its own.
  const top = async (selector: string) =>
    (await page.locator(selector).first().boundingBox())?.y ?? Number.NaN;
  expect(await top(".desk-foundation")).toBeLessThan(await top(".desk-column-head"));

  // Always read: folded to its one line by the ring, shown again by its own line.
  const found = page.getByRole("region", { name: "Foundation" });
  await expect(found.getByRole("button", { name: "CLAUDE.md" })).toBeVisible();
  await page.getByRole("button", { name: "Always read", exact: true }).click();
  await expect(found.getByRole("button", { name: "CLAUDE.md" })).toBeHidden();
  await found.getByRole("button", { name: /^Always read/ }).click();
  await expect(found.getByRole("button", { name: "CLAUDE.md" })).toBeVisible();
  await settled(page);
  await page.screenshot({ path: test.info().outputPath(`desk-spine-${process.platform}.png`) });

  // Folded, the spine is all that stays; a brain pressed on it opens the side again.
  await page.getByRole("button", { name: "Fold the brain" }).click();
  await expect(page.getByRole("searchbox", { name: "Search all brains" })).toBeHidden();
  await expect(spine(page, "Ideas")).toBeVisible();
  await settled(page);
  await page.screenshot({
    path: test.info().outputPath(`desk-spine-folded-${process.platform}.png`),
  });
  await spine(page, "Ideas").click();
  await expect(page.getByRole("searchbox", { name: "Search all brains" })).toBeVisible();
  await expect(spine(page, "Ideas")).toHaveAttribute("aria-pressed", "true");
  await app.close();
});

test("a brain deleted: asked first, with what goes along; put in the bin, whole", async () => {
  const home = path.join(root, "home");
  const { app, page } = await launch(path.join(root, "user"));
  await makeHome(app, page, home);
  const brains = path.join(home, "brains");
  mkdirSync(path.join(brains, "Rules"), { recursive: true });
  mkdirSync(path.join(brains, "Work", ".git"), { recursive: true });
  writeFileSync(path.join(brains, "Rules", "ours.md"), "See [the plan](../Work/plan.md).\n");
  writeFileSync(path.join(brains, "Work", "plan.md"), "The harbour.\n");
  writeFileSync(path.join(brains, "Work", "sketch.png"), "x");
  writeFileSync(path.join(home, "AGENTS.md"), "# Rules\n\nAlways: @brains/Rules/ours.md\n");
  // The check's bin is a scratch one, never the computer's. At first the computer refuses, until it is
  // let go of: on Windows it is asked more than once.
  await app.evaluate(({ shell }) => {
    const fs = process.getBuiltinModule("node:fs");
    const kept = globalThis as { binned?: string[]; inUse?: boolean };
    kept.inUse = true;
    shell.trashItem = async (full: string) => {
      if (kept.inUse) throw new Error("in use");
      kept.binned = [...(kept.binned ?? []), full];
      fs.rmSync(full, { recursive: true });
    };
  });
  await openDesk(page);
  await spine(page, "Work").click();
  await page.getByRole("button", { name: "plan", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "The note" })).toHaveText("The harbour.");

  // From the brain's ⋯: what it holds, all of it, and what points into it. Kept, nothing happens.
  await page.getByRole("button", { name: "Actions for the brain Work" }).click();
  await page.getByRole("menuitem", { name: "Delete brain…" }).click();
  const ask = page.getByRole("alertdialog", { name: "Delete Work" });
  await expect(ask).toContainText(
    "It contains 1 note, 1 file MY.UX doesn't show and its git history.",
  );
  await expect(ask).toContainText("1 note elsewhere links to it.");
  await expect(ask).toContainText("It goes into the bin, and you can get it back from there.");
  await expect(ask.getByRole("button", { name: "Keep" })).toBeFocused();
  await settled(page);
  await page.screenshot({ path: test.info().outputPath(`desk-delete-${process.platform}.png`) });
  await ask.getByRole("button", { name: "Keep" }).click();
  await expect(ask).toHaveCount(0);
  expect(existsSync(path.join(brains, "Work", "plan.md"))).toBe(true);

  // From the spine, by a right-click. Not while typing is unsaved; a refusal of the computer is said.
  const start = async (name: string) => {
    await spine(page, name).click({ button: "right" });
    await page.getByRole("menuitem", { name: "Delete brain…" }).click();
    await page
      .getByRole("alertdialog", { name: `Delete ${name}` })
      .getByRole("button", { name: "Delete brain" })
      .click();
  };
  const said = page.locator(".desk-column").getByRole("status");
  await page.getByRole("textbox", { name: "The note" }).fill("Unsaved.");
  await start("Work");
  await expect(said).toHaveText("Save first.");
  await page.keyboard.press("ControlOrMeta+s");
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await start("Work");
  await expect(said).toHaveText("Your computer didn't move it into the bin.");
  expect(existsSync(path.join(brains, "Work", "plan.md"))).toBe(true);
  await app.evaluate(() => Object.assign(globalThis, { inUse: false }) && undefined);
  await start("Work");
  await expect(said).toHaveText("“Work” is in the bin.");
  expect(await app.evaluate(() => (globalThis as { binned?: string[] }).binned)).toEqual([
    path.join(brains, "Work"),
  ]);
  await expect(spine(page, "Work")).toHaveCount(0);
  await expect(page.getByRole("textbox", { name: "The note" })).toHaveCount(0);
  await expect(spine(page, "Rules")).toHaveAttribute("aria-pressed", "true");

  // What an AI always reads from a brain is named before; afterwards its place says it is not there.
  await page.getByRole("button", { name: "Actions for the brain Rules" }).click();
  await page.getByRole("menuitem", { name: "Delete brain…" }).click();
  const rules = page.getByRole("alertdialog", { name: "Delete Rules" });
  await expect(rules).toContainText(
    "An AI always reads ours from it and wouldn't find it any more.",
  );
  await rules.getByRole("button", { name: "Delete brain" }).click();
  await expect(page.getByRole("region", { name: "Foundation" })).toContainText("ours.mdmissing");
  await expect(page.getByRole("textbox", { name: "New brain's name" })).toBeVisible();

  // Its ×: the line goes out of the file that asks for it, whole; undone, it is back as it was.
  const agents = path.join(home, "AGENTS.md");
  const found = page.getByRole("region", { name: "Foundation" });
  const forget = found.getByRole("button", { name: "Remove ours.md from AGENTS.md" });
  await settled(page);
  await page.screenshot({ path: test.info().outputPath(`desk-forget-${process.platform}.png`) });
  await forget.click();
  await expect(said).toContainText("AGENTS.md no longer pulls in ours.md.");
  await expect(forget).toHaveCount(0);
  expect(readFileSync(agents, "utf8")).toBe("# Rules\n");
  await said.getByRole("button", { name: "Undo" }).click();
  await expect(forget).toBeVisible();
  expect(readFileSync(agents, "utf8")).toBe("# Rules\n\nAlways: @brains/Rules/ours.md\n");
  await forget.click();
  await expect(found.getByRole("list").getByRole("listitem")).toHaveCount(2);
  await app.close();
});

test("what MY.UX writes by itself: marked in the lists and in the file, until it is accepted", async () => {
  const home = path.join(root, "home");
  let { app, page } = await launch(path.join(root, "user"));
  await makeHome(app, page, home);
  const at = (...names: string[]) => path.join(home, "brains", ...names);
  mkdirSync(at("Garden", "Beds"), { recursive: true });
  mkdirSync(at("House"), { recursive: true });
  writeFileSync(at("Garden", "Beds", "roses.md"), "Red.\n");
  writeFileSync(at("House", "vase.md"), "For [roses](../Garden/Beds/roses.md).\n");
  writeFileSync(
    at("Garden", "plan.md"),
    "# The plan\n\nFirst the [roses](Beds/roses.md), then the hedge.\n\nThe last word.\n",
  );
  const agents = path.join(home, "AGENTS.md");
  writeFileSync(agents, "# Rules\n\nAlways: @brains/House/gone.md\n\nBe kind.\n");
  await openDesk(page);
  await spine(page, "Garden").click();
  const note = page.getByRole("textbox", { name: "The note" });
  const bar = page.getByRole("region", { name: "Written by MY.UX" });
  const row = (name: string) => page.locator(".desk-tree .desk-row", { hasText: name });
  const mark = (name: string) => row(name).locator(".desk-wrote");
  const marked = note.locator(".cm-wrote");

  // What the person writes is never marked.
  await row("plan").click();
  await note.press("ControlOrMeta+End");
  await page.keyboard.type("Mine.");
  await page.keyboard.press("ControlOrMeta+s");
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await expect(bar).toHaveCount(0);

  // A rename: the link mended in it is marked in the tree, on the other brain's spine, and in the file.
  await row("Beds").click();
  await row("roses").press("F2");
  await page.getByRole("textbox", { name: "New name for roses" }).fill("tulips");
  await page.keyboard.press("Enter");
  await expect(mark("plan")).toHaveText("±1");
  await expect(row("plan")).toHaveAttribute("title", "MY.UX changed 1 line");
  await expect(spine(page, "House").locator(".desk-spine-wrote")).toBeVisible();
  await expect(bar).toContainText("MY.UX changed 1 line");
  await expect(bar).toContainText("roses is now tulips");
  await expect(marked).toHaveCount(1);
  await expect(marked.locator("del")).toHaveText("[roses](Beds/roses.md)");
  await expect(marked.locator(".cm-wrote-now")).toHaveText("tulips");
  const mended = "First the [tulips](Beds/tulips.md), then the hedge.";
  expect(readFileSync(at("Garden", "plan.md"), "utf8")).toContain(`\n${mended}\n`);
  await settled(page);
  await page.screenshot({ path: test.info().outputPath(`desk-wrote-${process.platform}.png`) });

  // In a low window the column scrolls: the text keeps its height, and Save stands under it, not over it.
  await sized(app, 1024, 640);
  await page.getByRole("button", { name: /^Save/ }).scrollIntoViewIfNeeded();
  await page.locator(".desk-note").evaluate((el) => el.scrollTo(0, el.scrollHeight));
  const text = await page.locator(".desk-editor").boundingBox();
  const foot = await page.locator(".desk-foot").boundingBox();
  expect(text?.height ?? 0).toBeGreaterThanOrEqual(240);
  expect(foot?.y ?? 0).toBeGreaterThanOrEqual((text?.y ?? 0) + (text?.height ?? 0));
  await page.screenshot({ path: test.info().outputPath(`desk-low-${process.platform}.png`) });

  // Typed into, saved, started again: the mark stays on its line.
  await marked.click({ position: { x: 14, y: 10 } });
  await page.keyboard.type("Soon: ");
  await expect(page.getByText("Not saved", { exact: true })).toBeVisible();
  // closed the moment it is saved, on a slow disk: what is being written is finished first, the note and its marks
  await app.evaluate(() => {
    const disk = process.getBuiltinModule("node:fs/promises");
    const { rename } = disk;
    disk.rename = async (...names) => {
      process.env.MYUX_CHECK_WRITES = "begun";
      await new Promise((done) => setTimeout(done, 600));
      return rename(...names);
    };
    process.getBuiltinModule("node:module").syncBuiltinESMExports();
  });
  await page.keyboard.press("ControlOrMeta+s");
  // the check closes by another way than its key goes, and must not overtake it: the note is being written, its marks not yet
  await expect.poll(() => app.evaluate(() => process.env.MYUX_CHECK_WRITES)).toBe("begun");
  await app.close();
  ({ app, page } = await launch(path.join(root, "user")));
  await openDesk(page);
  await spine(page, "Garden").click();
  await page.locator(".desk-tree .desk-row", { hasText: "plan" }).click();
  await expect(page.locator(".cm-wrote")).toHaveCount(1);
  await expect(page.locator(".cm-wrote")).toContainText("Soon: First the");

  // Something taken out: struck through where it stood; what an AI always reads is marked in its frame.
  const found = page.getByRole("region", { name: "Foundation" });
  await found.getByRole("button", { name: "Remove gone.md from AGENTS.md" }).click();
  const rules = found.getByRole("button", { name: "AGENTS.md", exact: true });
  await expect(rules.locator(".desk-wrote")).toHaveText("−1");
  await rules.click();
  const now = page.getByRole("region", { name: "Written by MY.UX" });
  await expect(now).toContainText("MY.UX removed 1 line");
  await expect(page.locator(".cm-wrote-out del")).toHaveText("Always: @brains/House/gone.md");
  expect(readFileSync(agents, "utf8")).toBe("# Rules\n\nBe kind.\n");

  // Accepted: the marks of this file go, and the file stays letter for letter; then all the others.
  await now.getByRole("button", { name: "Accept changes" }).click();
  await expect(now).toHaveCount(0);
  await expect(page.locator(".cm-wrote-out")).toHaveCount(0);
  await expect(rules.locator(".desk-wrote")).toHaveCount(0);
  expect(readFileSync(agents, "utf8")).toBe("# Rules\n\nBe kind.\n");
  await page.locator(".desk-tree .desk-row", { hasText: "plan" }).click();
  const before = readFileSync(at("House", "vase.md"), "utf8");
  await now.getByRole("button", { name: "Accept all 2 files" }).click();
  await expect(now).toHaveCount(0);
  await expect(page.locator(".desk-wrote")).toHaveCount(0);
  await expect(page.locator(".desk-spine-wrote")).toHaveCount(0);
  expect(readFileSync(at("House", "vase.md"), "utf8")).toBe(before);
  await app.close();
});

test("MY.UX's own files: read, never written; what an update changed marked until seen", async () => {
  const home = path.join(root, "home");
  const user = path.join(root, "user");
  // as an earlier version was seen: the rules without their last line, and one line in other words
  const rules = readFileSync("AGENTS.md", "utf8");
  const lines = rules.trimEnd().split("\n");
  const last = lines.at(-1) ?? "";
  const earlier = lines.slice(0, -1).map((l) => (l === "## Laws" ? "## Our laws" : l));
  mkdirSync(user, { recursive: true });
  writeFileSync(
    path.join(user, "own-seen.json"),
    JSON.stringify({ "AGENTS.md": { version: "0.0.9", text: `${earlier.join("\n")}\n` } }),
  );
  const { app, page } = await launch(user);
  await makeHome(app, page, home);
  mkdirSync(path.join(home, "brains", "Work"));
  writeFileSync(path.join(home, "brains", "Work", "today.md"), "Today.\n");
  await openDesk(page);
  const note = page.getByRole("textbox", { name: "The note" });
  await page.getByRole("button", { name: "today", exact: true }).click();
  await note.fill("mine, unsaved");

  // Behind MY.UX's own sign, which says that something changed; the home's own files stand apart.
  const sign = page.getByRole("button", { name: "MY.UX's own files" });
  await expect(sign.locator(".desk-spine-wrote")).toBeVisible();
  await sign.click();
  const own = page.getByRole("region", { name: "MY.UX's own files" });
  await expect(own.getByRole("button")).toHaveCount(3);
  await expect(page.getByRole("region", { name: "Foundation" })).toHaveCount(0);
  await expect(own.getByRole("button", { name: "README.md" }).locator(".desk-wrote")).toHaveCount(
    0,
  );
  // a picture is not drawn in a note: what it shows stands there in words
  await own.getByRole("button", { name: "README.md" }).click();
  await expect(note.locator(".cm-md-picture").first()).toContainText("The deck");
  await expect(note).not.toContainText("docs/pictures/deck");
  await expect(note).not.toContainText("<");
  await own.getByRole("button", { name: "AGENTS.md" }).click();
  const file = page.getByRole("region", { name: "MY.UX's own file", exact: true });
  await expect(file).toContainText("Read only");
  const bar = file.getByRole("region", { name: "Changed by an update" });
  await expect(bar).toContainText("MY.UX added 1 line and changed 1 line");
  await expect(bar).toContainText("since 0.0.9");
  await expect(file.locator(".cm-wrote").first()).toContainText("Laws");
  // far down a long file, Live hides the marks there too
  await expect(note).not.toContainText("**");
  await settled(page);
  await page.screenshot({ path: test.info().outputPath(`own-${process.platform}.png`) });

  // Typed into, nothing changes: here and on disk.
  await note.click();
  await page.keyboard.type("typed");
  await page.keyboard.press("Shift+ArrowUp");
  await page.keyboard.press("ControlOrMeta+b");
  await page.keyboard.press("Backspace");
  await page.keyboard.press("ControlOrMeta+s");
  await expect(note).not.toContainText("typed");
  await file.getByRole("button", { name: "Source" }).click();
  await expect(note).toContainText(
    "Every change keeps these. A change that cannot is discussed first.",
  );
  await expect(note).not.toContainText("****");
  await file.getByRole("button", { name: "Live" }).click();
  expect(readFileSync("AGENTS.md", "utf8")).toBe(rules);

  // README leads to the licence too, which is there though it is not among the three.
  await own.getByRole("button", { name: "README.md" }).click();
  await note.press("ControlOrMeta+End");
  await expect(note.locator(".cm-md-link", { hasText: "LICENSE" })).toHaveCount(1);
  await expect(note.locator(".cm-md-link.missing")).toHaveCount(0);
  await own.getByRole("button", { name: "AGENTS.md" }).click();

  // Seen: no mark any more, and none after MY.UX is opened again.
  await bar.getByRole("button", { name: "Mark as seen" }).click();
  await expect(bar).toHaveCount(0);
  await expect(sign.locator(".desk-spine-wrote")).toHaveCount(0);
  const kept = JSON.parse(readFileSync(path.join(user, "own-seen.json"), "utf8"));
  expect(kept["AGENTS.md"].text).toBe(rules);
  expect(kept["AGENTS.md"].text).toContain(last);

  // Back to the brain: the note stands as it was left, its typing unsaved.
  await spine(page, "Work").click();
  await expect(own).toHaveCount(0);
  await expect(note).toHaveText("mine, unsaved");
  expect(readFileSync(path.join(home, "brains", "Work", "today.md"), "utf8")).toBe("Today.\n");
  await app.close();
});

test("a picture's tag over several lines: the Desk stands, and what is typed is kept", async () => {
  const home = path.join(root, "home");
  const { app, page } = await launch(path.join(root, "user"));
  await makeHome(app, page, home);
  const file = path.join(home, "brains", "Work", "readme.md");
  mkdirSync(path.dirname(file), { recursive: true });
  const tag = '<img\n  src="a.png"\n  alt="The Desk"\n/>';
  writeFileSync(file, `# Name\n\n${tag}\n\nEnd.\n`);
  await openDesk(page);
  await page.getByRole("button", { name: "readme", exact: true }).click();
  const note = page.getByRole("textbox", { name: "The note" });
  await expect(note.locator(".cm-md-picture")).toHaveText("The Desk");
  await expect(note).not.toContainText("a.png");
  // put in and written on in Live
  await note.press("ControlOrMeta+End");
  await page.keyboard.insertText(`${tag}\n`);
  await page.keyboard.type("Mine.");
  await page.keyboard.press("ControlOrMeta+s");
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  expect(readFileSync(file, "utf8")).toBe(`# Name\n\n${tag}\n\nEnd.\n${tag}\nMine.`);
  await expect(page.getByText("stopped")).toHaveCount(0);
  await app.close();
});

test("the side folded, what is refused is said under the note", async () => {
  const home = path.join(root, "home");
  const { app, page } = await launch(path.join(root, "user"));
  await makeHome(app, page, home);
  const work = path.join(home, "brains", "Work");
  mkdirSync(work, { recursive: true });
  writeFileSync(path.join(work, "plan.md"), "See [[today]].\n");
  writeFileSync(path.join(work, "today.md"), "Today.\n");
  await openDesk(page);
  await page.getByRole("button", { name: "plan", exact: true }).click();
  const note = page.getByRole("textbox", { name: "The note" });
  await note.press("ControlOrMeta+End");
  await page.keyboard.type("Mine.");
  await page.getByRole("button", { name: "Fold the brain" }).click();
  const said = page.getByRole("status");
  await page.getByRole("region", { name: "From here" }).getByRole("button").click();
  await expect(said).toHaveText("Save first.");
  await expect(said).toBeInViewport();

  // the computer refuses the save
  await app.evaluate(() => {
    const disk = process.getBuiltinModule("node:fs/promises");
    disk.rename = async () => {
      throw Object.assign(new Error("full"), { code: "ENOSPC" });
    };
    process.getBuiltinModule("node:module").syncBuiltinESMExports();
  });
  await page.keyboard.press("ControlOrMeta+s");
  await expect(said).toContainText("Your computer refused.");
  await expect(page.getByText("Not saved", { exact: true })).toBeVisible();
  expect(readFileSync(path.join(work, "plan.md"), "utf8")).toBe("See [[today]].\n");
  await settled(page);
  await page.screenshot({ path: test.info().outputPath(`desk-said-${process.platform}.png`) });
  // unfolded, it stands in the side, once
  await page.getByRole("button", { name: "Show the brain" }).click();
  await expect(said).toHaveCount(1);
  await app.close();
});

test("a long tree and many links: the question in sight, the keys on their row, a hundred links at once", async () => {
  const home = path.join(root, "home");
  const { app, page } = await launch(path.join(root, "user"));
  await makeHome(app, page, home);
  const work = path.join(home, "brains", "Work");
  mkdirSync(work, { recursive: true });
  const names = Array.from({ length: 130 }, (_, i) => `note ${i + 1}`);
  for (const name of names) writeFileSync(path.join(work, `${name}.md`), "Text.\n");
  writeFileSync(path.join(work, "all.md"), names.map((name) => `- [[${name}]]\n`).join(""));
  await openDesk(page);
  const row = (name: string) =>
    page.getByRole("list", { name: "The brain Work" }).getByRole("button", { name, exact: true });

  // Asked under the last row, the question is brought into sight; kept, the row has the keys again.
  await row("note 3").click({ button: "right" });
  await page.getByRole("menuitem", { name: "Move to bin" }).click();
  const keep = page
    .getByRole("alertdialog", { name: "Move to the bin" })
    .getByRole("button", { name: "Keep" });
  await expect(keep).toBeFocused();
  await expect(keep).toBeInViewport();
  await page.keyboard.press("Enter");
  await expect(row("note 3")).toBeFocused();
  await expect(row("note 3")).toBeInViewport();

  // A new name by the keys: the row has them where it stands now; let go with Esc, where it stood.
  await page.keyboard.press("F2");
  await page.getByRole("textbox", { name: "New name for note 3" }).fill("the third");
  await page.keyboard.press("Enter");
  await expect(row("the third")).toBeFocused();
  await page.keyboard.press("F2");
  await page.keyboard.press("Escape");
  await expect(row("the third")).toBeFocused();

  // A hundred links are drawn, the others with a press.
  await row("all").click();
  const from = page.getByRole("region", { name: "From here" });
  await expect(from.getByRole("button")).toHaveCount(101);
  await from.getByRole("button", { name: "and 30 more" }).click();
  await expect(from.getByRole("button")).toHaveCount(130);
  await app.close();
});

test("the tree stands, in whatever order the computer answers", async () => {
  const home = path.join(root, "home");
  const { app, page } = await launch(path.join(root, "user"));
  await makeHome(app, page, home);
  const work = path.join(home, "brains", "Work");
  mkdirSync(path.join(work, "Ideas"), { recursive: true });
  writeFileSync(path.join(work, "plan.md"), "Plan.\n");
  // the watch has told of these before the Desk opens
  await page.waitForTimeout(800);
  // the first question is answered last, as it may be on a computer with much to do
  await app.evaluate(({ ipcMain }) => {
    type Answer = (...asked: unknown[]) => Promise<unknown>;
    const { _invokeHandlers: all } = ipcMain as unknown as { _invokeHandlers: Map<string, Answer> };
    const channel = "myux:notes:all";
    const answer = all.get(channel);
    if (!answer) throw new Error("Electron keeps its handlers elsewhere now");
    let asked = 0;
    all.set(channel, async (...given) => {
      const first = asked++ === 0;
      const said = await answer(...given);
      if (first) await new Promise((done) => setTimeout(done, 1500));
      Object.assign(globalThis, first ? { late: true } : {});
      return said;
    });
  });
  await openDesk(page);
  const tree = page.getByRole("list", { name: "The brain Work" });
  await expect(tree.getByRole("button", { name: "Ideas", exact: true })).toBeVisible();
  await expect.poll(() => app.evaluate(() => (globalThis as { late?: boolean }).late)).toBe(true);
  await page.waitForTimeout(400);
  await expect(tree.getByRole("button", { name: "Ideas", exact: true })).toBeVisible();
  await app.close();
});
