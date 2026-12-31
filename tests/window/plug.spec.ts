import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { launch, makeHome, settled } from "./launch";

// THE CHECK, step 3: the plug. A check build carries MY.UX's own parts and
// three examples — one that fits, one that breaks, one made for another plug.

let root: string;
test.beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "my-ux-plug-"));
});
test.afterEach(() => rmSync(root, { recursive: true, force: true }));

test("parts are found, shown, opened, switched off — and a part that breaks is held", async () => {
  const home = path.join(root, "home");
  const userData = path.join(root, "user");
  let { app, page } = await launch(userData);
  await makeHome(app, page, home);

  const dashboard = page.getByRole("region", { name: "Deck" });
  await expect(dashboard.getByRole("article", { name: "Desk" })).toBeVisible();
  await expect(dashboard.getByRole("article", { name: "Example" })).toContainText(
    "The example's tile.",
  );
  // The part that breaks is held in its frame; the others stand.
  const breaks = dashboard.getByRole("article", { name: "Breaks" });
  await expect(breaks.getByRole("alert")).toContainText("Breaks stopped: broken on purpose");
  // The part made for another plug is never loaded.
  await expect(dashboard.getByRole("article", { name: "Old" })).toHaveCount(0);
  await settled(page);
  await page.screenshot({ path: test.info().outputPath(`dashboard-${process.platform}.png`) });

  // A part's page opens from the rail; a part that needs nothing is given no notes.
  const rail = page.getByRole("navigation", { name: "MY.UX" });
  await rail.getByRole("button", { name: "Example" }).click();
  const shown = page.getByText("Example's page. Notes given: no.");
  await expect(shown).toBeVisible();
  // a menu that comes and goes over it is nothing to it: it is not drawn again; light or dark is
  const drawn = () => shown.getAttribute("data-drawn");
  const before = await drawn();
  await page.getByRole("button", { name: "Look", exact: true }).click();
  const look = page.getByRole("dialog", { name: "The look" });
  await expect(look).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(look).toHaveCount(0);
  expect(await drawn()).toBe(before);
  const other =
    (await page.locator("html").getAttribute("data-mode")) === "dark" ? "light" : "dark";
  await page.emulateMedia({ colorScheme: other });
  await expect.poll(drawn).not.toBe(before);
  await page.emulateMedia({ colorScheme: null });

  // Switched off from its frame: gone at once, and written into my.ux.json once the engine has.
  await rail.getByRole("button", { name: "Deck" }).click();
  await breaks.getByRole("button", { name: "Switch it off" }).click();
  await expect(dashboard.getByRole("article", { name: "Breaks" })).toHaveCount(0);
  const mark = () => JSON.parse(readFileSync(path.join(home, "my.ux.json"), "utf8"));
  await expect.poll(mark).toEqual({ format: 1, off: ["breaks"] });

  // The modules page: every part, its switch; the one that does not fit, and why.
  await rail.getByRole("button", { name: /^Modules/ }).click();
  const list = page.getByRole("region", { name: "Modules" });
  await expect(list).toContainText("Old doesn't fit: it fits plug 0; this MY.UX offers plug 1");
  const partOf = async (name: string) => {
    await list.getByRole("button", { name }).click();
    return page.getByRole("checkbox", { name });
  };
  await expect(await partOf("Desk")).toBeChecked();
  await expect(await partOf("Breaks")).not.toBeChecked();
  await (await partOf("Example")).uncheck();
  await settled(page);
  await page.screenshot({ path: test.info().outputPath(`modules-${process.platform}.png`) });
  await expect.poll(mark).toEqual({ format: 1, off: ["breaks", "example"] });
  await expect(rail.getByRole("button", { name: "Example" })).toHaveCount(0);
  await app.close();

  // The choices travel with the home: started again, they stand.
  ({ app, page } = await launch(userData));
  await expect(page.getByRole("region", { name: "Deck" })).toBeVisible();
  await expect(page.getByRole("article", { name: "Example" })).toHaveCount(0);
  await expect(page.getByRole("article", { name: "Desk" })).toBeVisible();
  await app.close();
});
