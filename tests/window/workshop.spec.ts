import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { expect, type Page, test } from "@playwright/test";
import { answerOpen, makeHome, sized, start } from "./launch";

// THE WORKSHOP: a MY.UX that is worked on, open beside the one that is used, both on one home.
// Both are started as a person does, without being told their place. So that nothing of that person's
// is touched, each starts from a scratch folder whose first line moves the computer's place for
// programs into the scratch folder too, before a line of MY.UX is read.

test("the workshop beside MY.UX: both open on one home, each with a place of its own, and told apart", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "my-ux-check-"));
  const places = path.join(root, "places");
  mkdirSync(places);
  /** A folder with MY.UX in it: the built program, led to from there. */
  const folderOf = (name: string) => {
    const folder = path.join(root, name);
    mkdirSync(folder);
    const card = { name: "my-ux", productName: "MY.UX", version: "0.0.0", main: "start.mjs" };
    writeFileSync(path.join(folder, "package.json"), JSON.stringify(card));
    writeFileSync(
      path.join(folder, "places.mjs"),
      `import { app } from "electron";
app.setPath("appData", ${JSON.stringify(places)});
app.setPath("userData", ${JSON.stringify(path.join(places, "MY.UX"))});
`,
    );
    const program = pathToFileURL(path.resolve("out/main/index.js")).href;
    writeFileSync(
      path.join(folder, "start.mjs"),
      `import "./places.mjs";\nimport ${JSON.stringify(program)};\n`,
    );
    return folder;
  };
  const open = (folder: string) => start([folder], {});
  const used = folderOf("used");
  const worked = folderOf("worked");
  writeFileSync(path.join(worked, "WORKSHOP.md"), "# WORKSHOP.md\n");
  const home = path.join(root, "Mine");
  const computer = (place: string) => path.join(places, place, "computer.json");
  const word = (page: Page) => page.getByText("Workshop", { exact: true });
  /** The mark filled with the palette's colours, or drawn as a line. */
  const filled = (page: Page) =>
    page
      .locator(".shell-logo")
      .evaluate((mark) => getComputedStyle(mark).backgroundImage !== "none");

  const one = await open(used);
  try {
    expect(await one.app.evaluate(({ app }) => app.getPath("userData"))).toBe(
      path.join(places, "MY.UX"),
    );
    await makeHome(one.app, one.page, home);
    expect(await one.page.title()).toBe("MY.UX — Mine");
    await sized(one.app, 1280, 820);
    await expect(word(one.page)).toBeHidden();
    expect(await filled(one.page)).toBe(true);

    // the second does not make way for the first, and knows nothing of what the first keeps
    const two = await open(worked);
    try {
      expect(await two.app.evaluate(({ app }) => app.getPath("userData"))).toBe(
        path.join(places, "MY.UX Workshop"),
      );
      // said by its name and by its mark; without places in the bar there is room for the name in the smallest window too
      await sized(two.app, 1280, 820);
      await expect(word(two.page)).toBeVisible();
      expect(await filled(two.page)).toBe(false);
      await sized(two.app, 640, 400);
      await expect(word(two.page)).toBeVisible();
      expect(await filled(two.page)).toBe(false);
      expect(await two.page.title()).toBe("MY.UX Workshop");
      await answerOpen(two.app, home);
      await two.page.getByRole("button", { name: "Open a home" }).click();
      await expect(two.page.locator('#shell[data-home="ready"]')).toBeAttached();
      expect(await two.page.title()).toBe("MY.UX Workshop — Mine");
      // and with them, for its name is what gives way last
      await expect(word(two.page)).toBeVisible();
      expect(await filled(two.page)).toBe(false);
      await two.page.screenshot({ path: test.info().outputPath("workshop.png") });

      for (const place of ["MY.UX", "MY.UX Workshop"])
        expect(JSON.parse(readFileSync(computer(place), "utf8"))).toEqual({ home });
      // what the window itself keeps lies there too
      expect(existsSync(path.join(places, "MY.UX Workshop", "Local Storage"))).toBe(true);
      // the first is still there
      await expect(one.page.locator('#shell[data-home="ready"]')).toBeAttached();
    } finally {
      await two.app.close();
    }
  } finally {
    await one.app.close();
    rmSync(root, { recursive: true, force: true });
  }
});
