import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { type ElectronApplication, expect, type Page, test } from "@playwright/test";
import { launch, settled, sized } from "./launch";

// THE BAR, by the pointer and by the keys: a menu pours down where the pointer rests, glides on to
// the next place, goes when the pointer has gone, and leads into the page; a place pressed opens,
// and its menu stays shut. The bar folded and opened, and found folded again. The person's own
// picture: a phone's photo, upright, square, kept in the home, and the mark again.

let root: string;
let home: string;
test.beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "my-ux-bar-"));
  home = path.join(root, "Mine");
  const write = (at: string, text: string) => {
    mkdirSync(path.dirname(path.join(home, at)), { recursive: true });
    writeFileSync(path.join(home, at), text);
  };
  for (const note of ["Beans", "Water"]) write(`brains/Garden/${note}.md`, `${note}\n`);
  write("brains/Kitchen/Soup.md", "Soup\n");
  mkdirSync(path.join(home, "parts"));
  write("my.ux.json", `${JSON.stringify({ format: 1, off: ["breaks"] }, null, 2)}\n`);
  mkdirSync(path.join(root, "user"));
  writeFileSync(path.join(root, "user", "computer.json"), JSON.stringify({ home }));
});
test.afterEach(() => rmSync(root, { recursive: true, force: true }));

const start = async () => {
  const run = await launch(path.join(root, "user"));
  await sized(run.app, 1280, 820);
  await expect(run.page.locator('#shell[data-home="ready"]')).toBeAttached();
  return run;
};
const mark = () => JSON.parse(readFileSync(path.join(home, "my.ux.json"), "utf8"));
const place = (page: Page, name: RegExp) =>
  page.getByRole("navigation", { name: "MY.UX" }).getByRole("button", { name });
const menu = (page: Page, name: string) => page.getByRole("dialog", { name, exact: true });
/** The pointer comes to rest in the middle of something. */
async function restOn(page: Page, on: ReturnType<Page["locator"]>): Promise<void> {
  const box = await on.boundingBox();
  if (!box) throw new Error("it is not there");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 4 });
}
const away = (page: Page) => page.mouse.move(640, 780, { steps: 4 });

test("a menu pours down where the pointer rests, goes on to the next, and leads into the page", async () => {
  const { app, page } = await start();
  await restOn(page, place(page, /^Desk/));
  await expect(menu(page, "Desk")).toBeVisible();
  await expect(place(page, /^Desk/)).toHaveAttribute("aria-expanded", "true");
  await expect(menu(page, "Desk").getByRole("button", { name: /^Garden/ })).toHaveText("Garden2");
  await settled(page);
  await page.screenshot({ path: test.info().outputPath(`desk-menu-${process.platform}.png`) });

  // one line runs round the bar and the menu: the menu begins where the bar ends
  const at = await page.evaluate(() => {
    const box = (s: string) => document.querySelector(s)?.getBoundingClientRect();
    return { bar: box(".shell-top")?.bottom, menu: box(".shell-pour")?.top };
  });
  expect(at.menu).toBe(at.bar);

  // in the menu it stays; on to the next, one is there at a time; gone when the pointer has gone
  await restOn(page, menu(page, "Desk").getByRole("button", { name: /^Kitchen/ }));
  await page.waitForTimeout(500);
  await expect(menu(page, "Desk")).toBeVisible();
  await restOn(page, place(page, /^Modules/));
  await expect(menu(page, "Modules")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await expect(menu(page, "Modules").getByRole("button", { name: /^GitHub/ })).toContainText(
    "not added",
  );
  await away(page);
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // a brain in the menu opens the Desk at it, and the menu is gone
  await restOn(page, place(page, /^Desk/));
  await menu(page, "Desk")
    .getByRole("button", { name: /^Kitchen/ })
    .click();
  await expect(page.getByRole("list", { name: "The brain Kitchen" })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  // and from the Desk itself: another brain, a new note
  await away(page);
  await restOn(page, place(page, /^Desk/));
  await menu(page, "Desk")
    .getByRole("button", { name: /^Garden/ })
    .click();
  await expect(page.getByRole("list", { name: "The brain Garden" })).toBeVisible();
  await away(page);
  await restOn(page, place(page, /^Desk/));
  await menu(page, "Desk").getByRole("button", { name: "+ New note" }).click();
  await expect(page.getByRole("textbox", { name: "Name of a new note or folder" })).toBeFocused();

  // a module in the menu opens the modules page at it
  await away(page);
  await restOn(page, place(page, /^Modules/));
  await menu(page, "Modules")
    .getByRole("button", { name: /^Session logs/ })
    .click();
  await expect(page.getByRole("button", { name: "+ Add to home" })).toBeVisible();
  // and from the modules page itself another one, and the first again
  const shown = (name: string) => page.getByRole("heading", { level: 1, name, exact: true });
  await expect(shown("Session logs")).toBeVisible();
  for (const name of ["GitHub", "Session logs"]) {
    await away(page);
    await restOn(page, place(page, /^Modules/));
    await menu(page, "Modules")
      .getByRole("button", { name: new RegExp(`^${name}`) })
      .click();
    await expect(shown(name)).toBeVisible();
  }
  await app.close();
});

test("the count at the Desk is what changed outside, and the menu names it", async () => {
  const { app, page } = await start();
  await expect(place(page, /^Desk/)).toHaveText("Desk");
  // a change within the moment the Desk first opened on this computer is its own
  await page.waitForTimeout(1200);
  writeFileSync(path.join(home, "brains", "Garden", "Water.md"), "Water, by another hand\n");
  await expect(place(page, /^Desk/)).toHaveText("Desk1");
  await restOn(page, place(page, /^Deck/));
  await expect(menu(page, "Deck").getByRole("button", { name: /^Desk/ })).toContainText(
    "1 note changed outside",
  );
  await restOn(page, place(page, /^Desk/));
  await menu(page, "Desk")
    .getByRole("button", { name: /^Water/ })
    .click();
  await expect(page.getByRole("textbox", { name: "The note" })).toHaveText(
    "Water, by another hand",
  );
  // looked at, it is counted no more
  await expect(place(page, /^Desk/)).toHaveText("Desk");
  await app.close();
});

test("pressed, a place opens and its menu stays shut; by the keys a menu is opened, and given back", async () => {
  const { app, page } = await start();
  await place(page, /^Desk/).click();
  await expect(page.getByRole("navigation", { name: "Brains" })).toBeVisible();
  // the pointer still there, moving a little
  const box = await place(page, /^Desk/).boundingBox();
  if (!box) throw new Error("the Desk has no place");
  await page.mouse.move(box.x + 12, box.y + 20, { steps: 5 });
  await page.waitForTimeout(500);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  // away and back, it opens
  await away(page);
  await restOn(page, place(page, /^Desk/));
  await expect(menu(page, "Desk")).toBeVisible();
  await away(page);
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // the keys: down into the menu, and Esc back to its place
  await place(page, /^Modules/).focus();
  await page.keyboard.press("ArrowDown");
  await expect(menu(page, "Modules")).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(menu(page, "Modules").getByRole("button").first()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(place(page, /^Modules/)).toBeFocused();

  // pressed into, the look's menu stays while the pointer is elsewhere, and Look closes it again
  const look = page.getByRole("button", { name: "Look", exact: true });
  await look.click();
  await away(page);
  await page.waitForTimeout(500);
  await expect(menu(page, "The look")).toBeVisible();
  await look.click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await app.close();
});

test("the bar folded: the name and the picture stay, the pointer opens it, and it is found folded", async () => {
  let { app, page } = await start();
  const end = () =>
    page.locator(".shell-ground .fill").evaluate((p) => (p as SVGPathElement).getBBox().width);
  const whole = await end();
  await page.getByRole("button", { name: "Fold the bar" }).click();
  await settled(page);
  expect(await end()).toBeLessThan(whole / 3);
  await expect(page.getByRole("button", { name: "Your picture" })).toBeVisible();
  // what is folded in is not to be reached by the keys either
  await expect(page.locator(".shell-bar")).toHaveAttribute("inert");
  await page.screenshot({ path: test.info().outputPath(`folded-${process.platform}.png`) });

  // under the pointer it opens for as long as the pointer is there
  await away(page);
  await restOn(page, page.locator(".shell-name b"));
  await expect.poll(end).toBeGreaterThan(whole - 2);
  await restOn(page, place(page, /^Desk/));
  await expect(menu(page, "Desk")).toBeVisible();
  await away(page);
  await expect.poll(end).toBeLessThan(whole / 3);
  await app.close();

  // kept on this computer; opened again, it stays open
  ({ app, page } = await start());
  await settled(page);
  expect(await end()).toBeLessThan(whole / 3);
  await page.getByRole("button", { name: "Keep the bar open" }).click();
  await away(page);
  await page.waitForTimeout(600);
  await expect.poll(end).toBeGreaterThan(whole - 2);
  await app.close();
});

/** Answers the file window with a picture made by the program itself: its left half red, its right half blue; `turn` as a phone writes it beside a photo. */
async function choosing(app: ElectronApplication, file: string, turn: number): Promise<void> {
  await app.evaluate(
    ({ nativeImage, dialog }, { file, turn }) => {
      const fs = process.getBuiltinModule("node:fs");
      const [w, h] = [1200, 900];
      const points = Buffer.alloc(w * h * 4);
      for (let i = 0; i < w * h; i++)
        points.set(i % w < w / 2 ? [40, 40, 230, 255] : [230, 60, 40, 255], i * 4);
      const jpeg = nativeImage.createFromBitmap(points, { width: w, height: h }).toJPEG(92);
      const facts = [0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, turn];
      const body = Buffer.concat([
        Buffer.from("Exif\0\0", "latin1"),
        Buffer.from([...facts, 0, 0, 0, 0, 0, 0]),
      ]);
      const head = Buffer.from([0xff, 0xe1, 0, body.length + 2]);
      fs.writeFileSync(file, Buffer.concat([jpeg.subarray(0, 2), head, body, jpeg.subarray(2)]));
      dialog.showOpenDialog = (async () => ({
        canceled: false,
        filePaths: [file],
      })) as unknown as typeof dialog.showOpenDialog;
    },
    { file, turn },
  );
}

const shownIn = (page: Page) => page.getByRole("button", { name: "Your picture" }).locator("img");

test("your picture: a phone's photo stands upright, is kept in the home, and the mark comes back", async () => {
  let { app, page } = await start();
  const you = page.getByRole("button", { name: "Your picture" });
  const shown = you.locator("img");
  await expect(shown).toHaveCount(0);
  await choosing(app, path.join(root, "Me on the hill.jpg"), 6);
  await you.click();
  await menu(page, "Your picture").getByRole("button", { name: "Choose a picture…" }).click();
  await expect(shown).toBeVisible();
  const kept = "look/profile/Me on the hill.jpg";
  await expect.poll(() => mark().profile).toBe(kept);
  expect(existsSync(path.join(home, kept))).toBe(true);
  // turned to the right, the red that was on the left is above; and it is a square
  const seen = await shown.evaluate(async (img: HTMLImageElement) => {
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const draw = canvas.getContext("2d");
    draw?.drawImage(img, 0, 0);
    const at = (x: number, y: number) => [...(draw?.getImageData(x, y, 1, 1).data ?? [])];
    return { size: [canvas.width, canvas.height], above: at(60, 60), below: at(450, 450) };
  });
  expect(seen.size).toEqual([512, 512]);
  expect(seen.above[0]).toBeGreaterThan(180);
  expect(seen.below[2]).toBeGreaterThan(180);
  await settled(page);
  await page.screenshot({ path: test.info().outputPath(`picture-${process.platform}.png`) });

  // the look changed, the picture stands; and it is found again
  await page.getByRole("button", { name: "Look", exact: true }).click();
  await menu(page, "The look").getByTitle("Dark", { exact: true }).click();
  await expect.poll(() => mark().look?.mode).toBe("dark");
  expect(mark().profile).toBe(kept);
  await app.close();
  ({ app, page } = await start());
  await expect(page.getByRole("button", { name: "Your picture" }).locator("img")).toBeVisible();

  // MY.UX's mark again: the picture is no longer named, and stays where it is to be chosen again
  await page.getByRole("button", { name: "Your picture" }).click();
  await menu(page, "Your picture").getByTitle("MY.UX's mark").click();
  await expect(page.getByRole("button", { name: "Your picture" }).locator("img")).toHaveCount(0);
  await expect.poll(() => "profile" in mark()).toBe(false);
  await menu(page, "Your picture").getByTitle("Me on the hill.jpg").click();
  await expect.poll(() => mark().profile).toBe(kept);

  // another photo of the very same name: shown at once, and the first one stays
  const first = await shownIn(page).getAttribute("src");
  mkdirSync(path.join(root, "phone"));
  await choosing(app, path.join(root, "phone", "Me on the hill.jpg"), 3);
  await menu(page, "Your picture").getByRole("button", { name: "Choose a picture…" }).click();
  await expect.poll(() => mark().profile).toBe("look/profile/Me on the hill 2.jpg");
  await expect(shownIn(page)).not.toHaveAttribute("src", first ?? "");
  // and the same one again is no third
  await menu(page, "Your picture").getByRole("button", { name: "Choose a picture…" }).click();
  await menu(page, "Your picture").getByTitle("Me on the hill.jpg").click();
  await expect.poll(() => mark().profile).toBe(kept);
  expect(readdirSync(path.join(home, "look", "profile"))).toHaveLength(2);

  // what is no picture is refused, and said; what lies elsewhere is no picture of the person's
  const text = path.join(root, "words.jpg");
  writeFileSync(text, "words, and no picture");
  await app.evaluate(({ dialog }, file) => {
    dialog.showOpenDialog = (async () => ({
      canceled: false,
      filePaths: [file],
    })) as unknown as typeof dialog.showOpenDialog;
  }, text);
  await menu(page, "Your picture").getByRole("button", { name: "Choose a picture…" }).click();
  await expect(menu(page, "Your picture").getByRole("status")).not.toBeEmpty();
  expect(mark().profile).toBe(kept);
  expect(
    await page.evaluate(() => window.myux.choices.setProfile("look/profile/../../AGENTS.md")),
  ).toEqual({ ok: false, reason: "name" });
  expect(await page.evaluate(() => window.myux.choices.setProfile("look/profile/no.jpg"))).toEqual({
    ok: false,
    reason: "missing",
  });
  await app.close();
});

test("with less motion a menu is simply there", async () => {
  const { app, page } = await start();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByRole("button", { name: "Look", exact: true }).click();
  await expect(menu(page, "The look")).toBeVisible();
  // two drawings later the frame is where it goes
  const [now, then] = await page.evaluate(async () => {
    const read = () => document.querySelector(".shell-ground .fill")?.getAttribute("d");
    const next = () => new Promise((done) => requestAnimationFrame(() => done(null)));
    await next();
    await next();
    const first = read();
    await new Promise((done) => setTimeout(done, 400));
    return [first, read()];
  });
  expect(now).toBe(then);
  await app.close();
});
