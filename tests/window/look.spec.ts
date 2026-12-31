import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { launch, makeHome, settled } from "./launch";

// THE LOOK, pressed like a hand: light, dark, or as the computer is — and the
// five palettes — chosen in the look's dropdown, laid on the page, kept in my.ux.json,
// and found again when MY.UX opens next. A picture of every palette, both ways.

type Palette = {
  id: string;
  name: string;
  idea: string;
  order: number;
  light: { accent: string };
  dark: { accent: string };
};
const folder = path.join(import.meta.dirname, "../../palettes");
const PALETTES: Palette[] = readdirSync(folder)
  // the colours of files and folders lie there too: no palette
  .filter((file) => file !== "eight.json")
  .map((file) => ({
    id: file.replace(/\.json$/, ""),
    ...JSON.parse(readFileSync(path.join(folder, file), "utf8")),
  }))
  .sort((a, b) => a.order - b.order);

let root: string;
test.beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "my-ux-look-"));
});
test.afterEach(() => rmSync(root, { recursive: true, force: true }));

test("the look: light and dark, the five palettes, kept with the home", async () => {
  test.setTimeout(90_000);
  const home = path.join(root, "home");
  const user = path.join(root, "user");
  let { app, page } = await launch(user);
  await page.emulateMedia({ colorScheme: "light" });
  await makeHome(app, page, home);
  for (const [brain, notes] of [
    ["Work", ["plan", "today", "colours"]],
    ["Ideas", ["names", "the look"]],
  ] as const) {
    mkdirSync(path.join(home, "brains", brain), { recursive: true });
    for (const n of notes) writeFileSync(path.join(home, "brains", brain, `${n}.md`), `# ${n}\n`);
  }
  const html = page.locator("html");
  const accent = () =>
    page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--mx-accent"));
  const menu = page.getByRole("dialog", { name: "The look" });
  const lookButton = page.getByRole("button", { name: "Look", exact: true });
  /** A choice in the look's dropdown, opened first if it is closed, as a hand would. */
  const pick = async (title: string) => {
    if (!(await menu.isVisible())) await lookButton.click();
    await menu.getByTitle(title, { exact: true }).click();
  };
  const mark = () => JSON.parse(readFileSync(path.join(home, "my.ux.json"), "utf8")).look;

  // A new home follows the computer, in the first palette.
  await expect(html).toHaveAttribute("data-mode", "light");
  await expect(html).toHaveAttribute("data-palette", "iris");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(html).toHaveAttribute("data-mode", "dark");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(html).toHaveAttribute("data-mode", "light");
  await expect(page.locator(".desk-dial-said")).toHaveText(/^5notes/);

  // Each palette, light and dark, chosen in the dropdown; a picture of each.
  for (const p of PALETTES) {
    await pick(`${p.name} — ${p.idea}`);
    await expect(html).toHaveAttribute("data-palette", p.id);
    for (const mode of ["light", "dark"] as const) {
      await pick(mode === "light" ? "Light" : "Dark");
      await expect(html).toHaveAttribute("data-mode", mode);
      expect((await accent()).trim()).toBe(p[mode].accent);
      await page.keyboard.press("Escape");
      await expect(menu).toBeHidden();
      await settled(page);
      await page.screenshot({ path: test.info().outputPath(`deck-${p.id}-${mode}.png`) });
    }
  }
  await expect.poll(mark).toMatchObject({ palette: "graphite", mode: "dark" });

  // The Desk, in two of them.
  await page
    .getByRole("navigation", { name: "MY.UX" })
    .getByRole("button", { name: /^Desk/ })
    .click();
  await page
    .getByRole("list", { name: "The brain Ideas" })
    .or(page.getByRole("list", { name: "The brain Work" }))
    .first()
    .waitFor();
  await pick("Cobalt — Trust");
  await pick("Light");
  await expect(html).toHaveAttribute("data-palette", "cobalt");
  await expect(html).toHaveAttribute("data-mode", "light");
  await page.getByRole("list").getByRole("button", { name: "names", exact: true }).click();
  await expect(page.getByRole("region", { name: "Linked from" })).toBeVisible();
  await page.keyboard.press("Escape");
  await settled(page);
  await page.screenshot({ path: test.info().outputPath("desk-cobalt-light.png") });
  await pick("Rose — Warmth");
  await pick("Dark");
  await expect(html).toHaveAttribute("data-palette", "rose");
  await expect(html).toHaveAttribute("data-mode", "dark");
  await page.keyboard.press("Escape");
  await settled(page);
  await page.screenshot({ path: test.info().outputPath("desk-rose-dark.png") });

  // Chosen on another computer, and brought by git: it shows by itself, and the next choice builds on it.
  await expect.poll(mark).toMatchObject({ palette: "rose", mode: "dark" });
  const file = path.join(home, "my.ux.json");
  const all = JSON.parse(readFileSync(file, "utf8"));
  const look = { ...all.look, palette: "cobalt", mode: "light" };
  writeFileSync(file, JSON.stringify({ ...all, look }));
  await expect(html).toHaveAttribute("data-palette", "cobalt");
  await expect(html).toHaveAttribute("data-mode", "light");
  await pick("Dark");
  await expect.poll(mark).toMatchObject({ palette: "cobalt", mode: "dark" });
  await pick("Rose — Warmth");

  // Kept with the home: found again when MY.UX opens next.
  await pick("Same as the computer");
  await expect.poll(mark).toMatchObject({ palette: "rose", mode: "system" });
  await app.close();
  ({ app, page } = await launch(user));
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveAttribute("data-palette", "rose");
  await expect(page.locator("html")).toHaveAttribute("data-mode", "dark");
  await app.close();
});

test("a picture behind: chosen, kept in look/, shown, its colour taken by Auto, softened, removed", async () => {
  const home = path.join(root, "home");
  const { app, page } = await launch(path.join(root, "user"));
  await page.emulateMedia({ colorScheme: "dark" });
  await makeHome(app, page, home);
  const mark = () => JSON.parse(readFileSync(path.join(home, "my.ux.json"), "utf8")).look;
  const menu = page.getByRole("dialog", { name: "The look" });
  const frame = page.locator(".shell-frame");
  const html = page.locator("html");

  // A picture of its own, in orange — made by the program itself, as a PNG somewhere outside the home.
  const chosen = path.join(root, "Sunset over the hills.png");
  await app.evaluate(({ nativeImage, dialog }, file) => {
    const fs = process.getBuiltinModule("node:fs");
    const [w, h] = [400, 200];
    const pixels = Buffer.alloc(w * h * 4);
    for (let i = 0; i < w * h; i++) pixels.set([20, 110 + ((i % w) % 60), 235, 255], i * 4);
    fs.writeFileSync(file, nativeImage.createFromBitmap(pixels, { width: w, height: h }).toPNG());
    dialog.showOpenDialog = (async () => ({
      canceled: false,
      filePaths: [file],
    })) as unknown as typeof dialog.showOpenDialog;
  }, chosen);

  // Chosen through the file window: kept in look/, scaled, as a JPEG; shown behind the frame.
  await page.getByRole("button", { name: "Look", exact: true }).click();
  await menu.getByRole("button", { name: "Choose a picture…" }).click();
  await expect(frame).toHaveAttribute("data-pictured", "look/Sunset over the hills.jpg");
  expect(readFileSync(path.join(home, "look", "Sunset over the hills.jpg")).subarray(0, 2)).toEqual(
    Buffer.from([0xff, 0xd8]),
  );
  await expect.poll(mark).toMatchObject({ picture: "look/Sunset over the hills.jpg" });

  // Auto takes the picture's colour: an orange, nothing of Iris.
  const iris = await page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue("--mx-accent").trim(),
  );
  await menu.getByTitle("Auto, from your picture", { exact: true }).click();
  await expect(html).toHaveAttribute("data-palette", "auto");
  await expect(menu).toContainText("From the picture");
  const auto = await page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue("--mx-accent").trim(),
  );
  expect(auto).not.toBe(iris);
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => Number.parseInt(auto.slice(i, i + 2), 16));
  expect(r).toBeGreaterThan(b);
  expect(r).toBeGreaterThan(g);

  // Soft and Quiet move the picture and its veil; kept in my.ux.json.
  await menu.getByLabel("Soft").fill("0.6");
  await expect.poll(mark).toMatchObject({ soft: 0.6 });
  await expect(page.locator(".shell-picture")).toHaveCSS("filter", "blur(14.4px)");
  await page.keyboard.press("Escape");
  await settled(page);
  await page.screenshot({ path: test.info().outputPath(`deck-pictured-${process.platform}.png`) });

  // What is no picture is refused, and said; the one there stays.
  const words = path.join(root, "words.jpg");
  writeFileSync(words, "words, and no picture");
  await app.evaluate(({ dialog }, file) => {
    dialog.showOpenDialog = (async () => ({
      canceled: false,
      filePaths: [file],
    })) as unknown as typeof dialog.showOpenDialog;
  }, words);
  await page.getByRole("button", { name: "Look", exact: true }).click();
  await menu.getByRole("button", { name: "Choose another…" }).click();
  await expect(menu.getByRole("status")).toHaveText("MY.UX can't show that kind of picture.");
  await expect(frame).toHaveAttribute("data-pictured", "look/Sunset over the hills.jpg");

  // Removed: the frame stands on the ground again; Auto, with no picture, shows Iris.
  await menu.getByRole("button", { name: "Remove" }).click();
  await expect(frame).not.toHaveAttribute("data-pictured");
  await expect.poll(mark).toMatchObject({ picture: null, palette: "auto" });
  await expect(menu).toContainText(
    "Auto needs a picture with some colour in it. Until then you get Iris.",
  );

  // A look the computer does not write down: said, and what is kept stands again.
  await app.evaluate(({ ipcMain }) => {
    ipcMain.removeHandler("myux:choices:look");
    ipcMain.handle("myux:choices:look", () => ({ ok: false, reason: "computer" }));
  });
  await menu.getByTitle("Rose — Warmth", { exact: true }).click();
  await expect(menu.getByRole("status")).toContainText("Your computer refused.");
  await expect(html).toHaveAttribute("data-palette", "auto");
  await app.close();
});
