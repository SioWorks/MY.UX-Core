import {
  appendFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { launch, settled, sized } from "./launch";

// THE DESK ON THE DECK: its dial — every note a spoke, pointed at and pressed, a brain opened wide —
// and beside it the notes changed outside with what changed in them, the links that lead nowhere,
// the note open last; its three sizes. And THE DECK ARRANGED: pieces out of the tray, moved, sized and
// taken off, with the mouse and with the keys, kept with the home.

let root: string;
let home: string;
const at = (...names: string[]) => path.join(home, "brains", ...names);
const words = (n: number) => "row ".repeat(n);
/** Changed that many days ago, at noon. */
const DAY = 24 * 60 * 60;
const noon = Math.floor(new Date().setHours(12, 0, 0, 0) / 1000);

test.beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "my-ux-deck-"));
  home = path.join(root, "Mine");
  const notes: [string, string, number, number][] = [
    ["Garden", "The south wall", 300, 2],
    ["Garden", "Beans", 120, 3],
    ["Garden", "Peas", 40, 9],
    ["Garden", "Tools", 10, 40],
    ["Kitchen", "Bread", 500, 4],
    ["Kitchen", "Salt", 20, 60],
  ];
  for (const [brain, name, many, days] of notes) {
    mkdirSync(at(brain), { recursive: true });
    writeFileSync(at(brain, `${name}.md`), `${words(many)}\n`);
    utimesSync(at(brain, `${name}.md`), noon - days * DAY, noon - days * DAY);
  }
  mkdirSync(at("Ideas"));
  appendFileSync(at("Garden", "Peas.md"), "\nSee [the shed](The%20shed.md).\n");
  utimesSync(at("Garden", "Peas.md"), noon - 9 * DAY, noon - 9 * DAY);
  mkdirSync(path.join(home, "parts"));
  writeFileSync(path.join(home, "AGENTS.md"), "My rules, five words long\n");
  writeFileSync(path.join(home, "CLAUDE.md"), "@AGENTS.md\n");
  writeFileSync(
    path.join(home, "my.ux.json"),
    `${JSON.stringify({ format: 1, off: ["breaks"] }, null, 2)}\n`,
  );
  mkdirSync(path.join(root, "user"));
  writeFileSync(path.join(root, "user", "computer.json"), JSON.stringify({ home }));
});
test.afterEach(() => rmSync(root, { recursive: true, force: true }));

const start = async (width = 1460, height = 900) => {
  const run = await launch(path.join(root, "user"));
  await sized(run.app, width, height);
  await expect(dial(run.page)).toBeVisible();
  await settled(run.page);
  return run;
};
const tile = (page: Page) => page.getByRole("article", { name: "Desk", exact: true });
const dial = (page: Page) => tile(page).getByRole("slider", { name: "The notes, brain by brain" });
const said = (page: Page) => tile(page).locator(".desk-dial-said");
const rows = (page: Page) => tile(page).locator(".desk-tile-row");
const place = (page: Page, name: RegExp) =>
  page.getByRole("navigation", { name: "MY.UX" }).getByRole("button", { name });
const note = (page: Page) => page.getByRole("textbox", { name: "The note" });
/** The pointer on a spoke, as many points along it. */
async function onSpoke(spoke: Locator, press = false) {
  const box = await spoke.boundingBox();
  if (!box) throw new Error("the spoke is not drawn");
  const page = spoke.page();
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x - 1, y);
  await page.mouse.move(x, y);
  if (press) await page.mouse.click(x, y);
}

test("the dial: every note a spoke, named when pointed at, opened when pressed", async () => {
  const { app, page } = await start();
  await expect(said(page)).toHaveText("6notes993 words");
  await expect(dial(page).locator(".spoke")).toHaveCount(6);
  // a brain without notes is named beside the dial, and has no place on it
  await expect(dial(page).locator(".desk-dial-brain")).toHaveCount(2);
  await expect(tile(page).getByRole("button", { name: "Ideas" })).toHaveText("Ideas0");
  // nothing changed outside: the notes changed last, the newest first
  await expect(tile(page).getByRole("heading")).toHaveText("Changed last");
  await expect(rows(page).first()).toContainText("The south wall");
  // the longer note is the longer spoke, the newer one the brighter
  const [wall, beans] = [0, 1].map((n) => dial(page).locator(".spoke line").nth(n));
  if (!wall || !beans) throw new Error("no spokes");
  const far = async (l: Locator) => Number(await l.getAttribute("x2"));
  expect(await far(wall)).toBeGreaterThan(await far(beans));

  await onSpoke(dial(page).locator(".spoke").nth(1));
  await expect(said(page)).toContainText("Beans");
  await expect(said(page)).toContainText("120 words");
  await expect(rows(page).filter({ hasText: "Beans" })).toHaveClass(/lit/);
  await settled(page);
  await page.screenshot({ path: test.info().outputPath(`dial-${process.platform}.png`) });
  await onSpoke(dial(page).locator(".spoke").nth(1), true);
  await expect(note(page)).toContainText("row row");
  await expect(page.locator(".desk-where")).toContainText("120 words");

  // back on the deck: the note open last, a press away
  await place(page, /^Deck/).click();
  const last = tile(page).getByRole("button", { name: /^Last opened/ });
  await expect(last).toContainText("Beans");
  await last.click();
  await expect(page.locator(".desk-where")).toContainText("120 words");
  await app.close();
});

test("with the keys: from note to note, one opened, a brain let go", async () => {
  const { app, page } = await start();
  await dial(page).focus();
  await page.keyboard.press("ArrowRight");
  await expect(dial(page)).toHaveAttribute("aria-valuetext", /^The south wall, 300 words/);
  await page.keyboard.press("ArrowLeft");
  await expect(dial(page)).toHaveAttribute("aria-valuetext", /^Salt, 20 words/);
  await page.keyboard.press("Escape");
  await expect(dial(page)).toHaveAttribute("aria-valuetext", "6 notes, 993 words");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await expect(page.locator(".desk-where")).toContainText("300 words");
  await app.close();
});

test("a brain opened wide; a note changed outside, told line by line; a link to nowhere", async () => {
  const { app, page } = await start();
  // a brain pressed: its own numbers, its newest, the others drawn together
  const kitchen = tile(page).getByRole("button", { name: /^Kitchen/ });
  const wide = () =>
    dial(page)
      .locator('[data-brain="Kitchen"] .ring')
      .evaluate((ring) => Number.parseFloat((ring as SVGElement).style.strokeDasharray));
  const before = await wide();
  await kitchen.click();
  await expect(kitchen).toHaveAttribute("aria-pressed", "true");
  await expect(said(page)).toHaveText("2notes in Kitchen520 words");
  await expect(tile(page).getByRole("heading")).toHaveText("Newest in Kitchen");
  expect(await wide()).toBeGreaterThan(before * 1.3);
  await kitchen.click();
  await expect(said(page)).toContainText("6notes");

  // its look: a second after the Desk first saw this home, a change counts as one from outside
  await page.waitForTimeout(1200);
  writeFileSync(at("Kitchen", "Bread.md"), `${words(500)}\n\nLet it rest\nBake it hot\n`);
  writeFileSync(at("Kitchen", "Soup.md"), "Leeks and potatoes\n");
  await expect(tile(page).getByRole("heading")).toHaveText("2 changed outside");
  await expect(rows(page).filter({ hasText: "Bread" })).toContainText("+2");
  await expect(rows(page).filter({ hasText: "Soup" })).toContainText("new");
  await expect(dial(page).locator(".outside")).toHaveCount(2);
  await expect(said(page)).toContainText("7notes");

  // the link that leads nowhere: named, and its line opened
  const lost = tile(page).getByRole("button", { name: "1 link that leads nowhere" });
  await lost.click();
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page)).toContainText("Peas");
  await expect(rows(page)).toContainText("line 3");
  await rows(page).click();
  await expect(page.locator(".desk-where")).toContainText("line 3");
  // what it leads to is made: none is lost any more
  writeFileSync(at("Garden", "The shed.md"), "Tools\n");
  await place(page, /^Deck/).click();
  await expect(tile(page).getByRole("button", { name: /nowhere/ })).toHaveCount(0);

  // what an AI always reads, and the way there
  const read = tile(page).getByRole("button", { name: /^Always read/ });
  await expect(read).toHaveText("Always read 2 files, 6 words");
  // a row of the list opens its note, and it is seen
  await rows(page).filter({ hasText: "Bread" }).click();
  await expect(page.getByRole("region", { name: "Changed outside" })).toContainText(
    "2 lines added",
  );
  await place(page, /^Deck/).click();
  await expect(rows(page).filter({ hasText: "Bread" })).toHaveCount(0);
  await app.close();
});

const deck = (page: Page) => page.getByRole("region", { name: "Deck" });
/** What stands on the deck, in order: "desk:l". */
const standing = (page: Page) =>
  deck(page)
    .locator("[data-piece]")
    .evaluateAll((all) =>
      all.map((p) => [p.dataset.piece, p.dataset.size].filter(Boolean).join(":")),
    );
const piece = (page: Page, key: string) => deck(page).locator(`[data-piece="${key}"]`);
const tray = (page: Page) => page.getByRole("dialog", { name: "Arrange the deck" });
/** One that waits in the tray, not a button drawn small inside one. */
const spare = (page: Page, name: RegExp) =>
  tray(page).locator(".shell-spare").and(page.getByRole("button", { name }));
const kept = () => JSON.parse(readFileSync(path.join(home, "my.ux.json"), "utf8")).deck;
async function arrange(page: Page) {
  await page.getByRole("button", { name: "Arrange" }).click();
  await expect(tray(page)).toBeVisible();
  await settled(page);
}
/** Taken with the mouse and carried there, in steps, as a hand does; it is not let go. */
async function carry(from: Locator, x: number, y: number) {
  const box = await from.boundingBox();
  if (!box) throw new Error("nothing to take");
  const { mouse } = from.page();
  // by its lower left: its tools are at the upper right
  await mouse.move(box.x + 30, box.y + box.height - 24);
  await mouse.down();
  await mouse.move(x, y, { steps: 12 });
}
const middle = async (l: Locator) => {
  const box = await l.boundingBox();
  if (!box) throw new Error("not there");
  return { ...box, x: box.x, cx: box.x + box.width / 2, cy: box.y + box.height / 2 };
};

test("arranged with the mouse: out of the tray, moved, back into it; kept with the home", async () => {
  // a low window, where the deck scrolls: on GitHub's machines a window's frame takes this much away
  let { app, page } = await start(1460, 780);
  expect(await standing(page)).toEqual(["desk:l", "example"]);
  await arrange(page);
  // one brain alone waits for each brain; the greeting made way, and nothing lies under the tray
  await expect(tray(page).getByRole("listitem")).toHaveCount(3);
  const edge = await middle(page.locator(".shell-pour"));
  expect((await middle(piece(page, "desk"))).y).toBeGreaterThan(edge.y + edge.height);
  // what is in a piece is not pressed now
  await piece(page, "desk").getByRole("heading", { name: "Changed last" }).click({ force: true });
  await expect(tray(page)).toBeVisible();

  // Garden before the example: its place is kept free while it is held, and it stands there when let go
  const to = await middle(piece(page, "example"));
  await carry(spare(page, /^Garden/), to.x + 60, to.cy);
  await expect(piece(page, "desk/Garden")).toHaveAttribute("data-held", "true");
  await expect(page.locator(".shell-held")).toBeVisible();
  expect(await standing(page)).toEqual(["desk:l", "desk/Garden:s", "example"]);
  await page.screenshot({ path: test.info().outputPath(`held-${process.platform}.png`) });
  await page.mouse.up();
  await expect(page.locator(".shell-held")).toHaveCount(0);
  await expect(spare(page, /^Garden/)).toHaveCount(0);
  await expect
    .poll(kept)
    .toEqual([
      { part: "desk", size: "l" },
      { part: "desk", of: "Garden", size: "s" },
      { part: "example" },
    ]);
  await settled(page);

  // pressed in the tray, it stands behind the others; carried, it goes to the front
  await spare(page, /^Kitchen/).click();
  await expect.poll(() => standing(page)).toHaveLength(4);
  await settled(page);
  await piece(page, "desk/Kitchen").scrollIntoViewIfNeeded();
  const [first, near] = [
    await middle(piece(page, "desk")),
    await middle(piece(page, "desk/Garden")),
  ];
  const own = await middle(piece(page, "desk/Kitchen"));
  await carry(piece(page, "desk/Kitchen"), own.x + 60, own.cy);
  // a quick hand: over another piece, over the first, and still, faster than places are tried
  await page.evaluate(
    (way) => {
      for (const [clientX, clientY] of way)
        window.dispatchEvent(new PointerEvent("pointermove", { clientX, clientY }));
    },
    [
      [near.x + 40, near.cy],
      [first.x + 80, first.cy],
    ] as const,
  );
  await expect
    .poll(() => standing(page))
    .toEqual(["desk/Kitchen:s", "desk:l", "desk/Garden:s", "example"]);
  await page.mouse.up();
  await settled(page);

  // Esc with a piece in the hand puts it back, and goes on arranging
  const far = await middle(piece(page, "desk/Garden"));
  await carry(piece(page, "desk/Kitchen"), far.cx, far.cy);
  await expect
    .poll(() => standing(page))
    .not.toEqual(["desk/Kitchen:s", "desk:l", "desk/Garden:s", "example"]);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  expect(await standing(page)).toEqual(["desk/Kitchen:s", "desk:l", "desk/Garden:s", "example"]);
  await expect(tray(page)).toBeVisible();

  // it glides back, and in a low window the deck has scrolled meanwhile
  await settled(page);
  await piece(page, "desk/Kitchen").scrollIntoViewIfNeeded();
  // laid into the tray, and taken off at its corner: both wait there, no note is touched
  await carry(piece(page, "desk/Kitchen"), edge.cx, edge.cy);
  await expect(spare(page, /^Kitchen/)).toBeVisible();
  await page.mouse.up();
  await piece(page, "example")
    .getByRole("button", { name: "Remove Example from the deck" })
    .click();
  await expect.poll(() => standing(page)).toEqual(["desk:l", "desk/Garden:s"]);
  await expect(spare(page, /^Example/)).toBeVisible();
  await expect.poll(kept).toEqual([
    { part: "desk", size: "l" },
    { part: "desk", of: "Garden", size: "s" },
    { part: "example", off: true },
  ]);
  expect(readFileSync(at("Kitchen", "Salt.md"), "utf8")).toContain("row");
  await tray(page).getByRole("button", { name: "Done" }).click();
  await expect(tray(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Arrange" })).toBeFocused();

  // one brain alone: its own numbers, and its note opens
  const garden = piece(page, "desk/Garden");
  await expect(garden.locator(".desk-dial-said")).toHaveText("4in Garden");
  await expect(garden).toContainText("The south wall");
  await app.close();

  // there again when MY.UX opens next; a brain deleted elsewhere takes its piece along
  ({ app, page } = await start());
  await expect.poll(() => standing(page)).toEqual(["desk:l", "desk/Garden:s"]);
  rmSync(at("Garden"), { recursive: true });
  await expect.poll(() => standing(page)).toEqual(["desk:l"]);
  await app.close();
});

test("arranged with the keys; done with Esc, and by going elsewhere", async () => {
  const { app, page } = await start();
  await page.getByRole("button", { name: "Arrange" }).focus();
  await page.keyboard.press("Enter");
  await expect(tray(page).getByRole("button", { name: "Done" })).toBeFocused();
  await spare(page, /^Garden/).focus();
  await page.keyboard.press("Enter");
  await expect.poll(() => standing(page)).toEqual(["desk:l", "example", "desk/Garden:s"]);
  await piece(page, "desk/Garden").focus();
  await page.keyboard.press("Alt+ArrowLeft");
  await expect.poll(() => standing(page)).toEqual(["desk:l", "desk/Garden:s", "example"]);
  await expect(piece(page, "desk/Garden")).toBeFocused();
  await page.keyboard.press("Alt+ArrowDown");
  await expect.poll(() => standing(page)).toEqual(["desk:l", "example", "desk/Garden:s"]);
  await page.keyboard.press("Delete");
  await expect.poll(() => standing(page)).toEqual(["desk:l", "example"]);
  await page.keyboard.press("Escape");
  await expect(tray(page)).toHaveCount(0);

  // the pointer over another place opens nothing meanwhile; pressed, one is there, and it is done
  await arrange(page);
  await place(page, /^Modules/).hover();
  await page.waitForTimeout(400);
  await expect(tray(page)).toBeVisible();
  await page.getByRole("button", { name: "Look", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "The look" })).toBeVisible();
  await expect(tray(page)).toHaveCount(0);
  await page.keyboard.press("Escape");
  await arrange(page);
  await place(page, /^Desk/).click();
  await expect(page.getByRole("navigation", { name: "Brains" })).toBeVisible();
  await place(page, /^Deck/).click();
  await expect(tile(page)).toBeVisible();
  await expect(tray(page)).toHaveCount(0);
  await app.close();
});

test("three sizes, chosen while arranged and kept with the home", async () => {
  let { app, page } = await start();
  const size = (name: string) =>
    tile(page)
      .getByRole("group", { name: "Size of Desk" })
      .getByRole("button", { name, exact: true });
  const box = async () => {
    const b = await tile(page).boundingBox();
    if (!b) throw new Error("no piece");
    return b;
  };
  // measured anew for each size: the ground is wider where the deck needs no scrollbar any more
  const field = async () => ((await middle(deck(page))).width - 3 * 16) / 4;
  const large = await box();
  expect(large.width).toBeCloseTo(2 * (await field()) + 16, 0);
  expect(large.height).toBeGreaterThanOrEqual(2 * 240);

  // on an ordinary day a piece has no tools
  await tile(page).hover();
  await expect(size("Medium")).toHaveCount(0);
  await arrange(page);
  await size("Medium").click();
  await expect(tile(page)).toHaveAttribute("data-size", "m");
  await settled(page);
  await expect(rows(page)).toHaveCount(4);
  await expect(tile(page).getByRole("button", { name: /^Always read/ })).toHaveCount(0);
  await size("Small").click();
  await settled(page);
  expect((await box()).width).toBeCloseTo(await field(), 0);
  await expect(rows(page)).toHaveCount(0);
  await expect(tile(page).getByRole("button", { name: /^Garden/ })).toBeVisible();
  await expect
    .poll(() => JSON.parse(readFileSync(path.join(home, "my.ux.json"), "utf8")))
    .toEqual({
      format: 1,
      off: ["breaks"],
      deck: [{ part: "desk", size: "s" }, { part: "example" }],
    });
  await page.screenshot({ path: test.info().outputPath(`small-${process.platform}.png`) });
  await app.close();

  // there again when MY.UX opens next; and nothing hangs over in a narrow window
  ({ app, page } = await start());
  await expect(tile(page)).toHaveAttribute("data-size", "s");
  await arrange(page);
  await size("Large").click();
  await expect(tile(page)).toHaveAttribute("data-size", "l");
  await tray(page).getByRole("button", { name: "Done" }).click();
  for (const width of [1460, 1000, 660]) {
    await sized(app, width, 820);
    const over = () =>
      page.locator(".shell-page").evaluate((p) => {
        const right = p.getBoundingClientRect().right;
        return [...p.querySelectorAll(".mx-panel, .desk-dial, .desk-tile-row, .desk-tile-last")]
          .filter((e) => e.getBoundingClientRect().right > right + 1)
          .map((e) => e.className);
      });
    await expect.poll(over).toEqual([]);
  }
  // pieces higher than the window scroll, and squeeze nothing: the greeting stands over them whole
  await sized(app, 1000, 560);
  const [greeting, ground2] = [page.getByRole("heading", { level: 1 }), deck(page)];
  await expect(greeting).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("button", { name: "Arrange" })).toBeInViewport({ ratio: 1 });
  expect((await middle(ground2)).y).toBeGreaterThan((await middle(greeting)).y + 40);
  await app.close();
});
