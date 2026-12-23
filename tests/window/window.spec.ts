import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { _electron as electron, expect, test } from "@playwright/test";

// THE CHECK, step 1: the built program opens its window, the window holds the
// shell, and the window has no rights of its own. The program's own data goes
// into a scratch folder made for this run, never a person's.

test("the window opens, empty and without rights", async () => {
  const scratch = mkdtempSync(join(tmpdir(), "my-ux-check-"));
  const app = await electron.launch({ args: [".", `--user-data-dir=${scratch}`] });
  try {
    const page = await app.firstWindow();
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    page.on("pageerror", (error) => errors.push(error.message));
    // Loaded again with the listeners on, so an error while loading is caught too.
    await page.reload();

    await expect(page.locator("#shell")).toBeAttached();
    expect(await page.title()).toBe("MY.UX");

    // The window is shown, not only made: it starts hidden and shows itself
    // once its first frame is drawn.
    await expect
      .poll(
        () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.isVisible()),
        {
          message: "the window is shown",
          timeout: 10_000,
        },
      )
      .toBe(true);

    // No Node in the window.
    const reach = await page.evaluate(() => {
      const world = globalThis as Record<string, unknown>;
      return { require: typeof world.require, process: typeof world.process };
    });
    expect(reach).toEqual({ require: "undefined", process: "undefined" });

    // The bridge is the one thing the window is given: the list of requests.
    expect(await page.evaluate(() => Object.keys(window.myux).sort())).toEqual([
      "brains",
      "choices",
      "home",
      "look",
      "notes",
      "onChange",
      "own",
    ]);

    // The window's process is sandboxed by the system. Electron reports this on
    // macOS and Windows only; on Linux the line above is the proof.
    if (process.platform !== "linux") {
      const sandboxed = await app.evaluate(({ app }) =>
        app
          .getAppMetrics()
          .filter((metric) => metric.type === "Tab")
          .map((metric) => metric.sandboxed),
      );
      expect(sandboxed.length).toBeGreaterThan(0);
      expect(sandboxed.every((s) => s === true)).toBe(true);
    }

    await page.screenshot({ path: test.info().outputPath(`window-${process.platform}.png`) });

    // "Reduce motion", as every system offers it: nothing on the page moves.
    const moving = () =>
      page.evaluate(
        () => getComputedStyle(document.querySelector(".mx-panel") as Element).animationName,
      );
    expect(await moving()).toBe("mx-enter");
    await page.emulateMedia({ reducedMotion: "reduce" });
    expect(await moving()).toBe("none");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    expect(errors).toEqual([]);
  } finally {
    await app.close();
    rmSync(scratch, { recursive: true, force: true });
  }
});
