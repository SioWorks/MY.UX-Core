import {
  type ElectronApplication,
  _electron as electron,
  expect,
  type Page,
} from "@playwright/test";

// How the window's checks start MY.UX: the built program, with the program's
// own data in a scratch folder made for the run — never a person's.

export async function launch(userData: string): Promise<{ app: ElectronApplication; page: Page }> {
  const app = await electron.launch({ args: [".", `--user-data-dir=${userData}`] });
  const page = await app.firstWindow();
  // Every check starts from a window that is shown: on Linux it is shown later
  // than its page loads, and a window not yet shown cannot be pictured. The
  // first window of a run on a cold machine can take more than five seconds.
  await expect
    .poll(
      () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.isVisible()),
      { timeout: 15_000 },
    )
    .toBe(true);
  return { app, page };
}

/** The system's save window, answered by the check: it "chooses" `filePath`. */
export async function answerSave(app: ElectronApplication, filePath: string): Promise<void> {
  await app.evaluate(({ dialog }, chosen) => {
    dialog.showSaveDialog = (async () => ({
      canceled: false,
      filePath: chosen,
    })) as unknown as typeof dialog.showSaveDialog;
  }, filePath);
}

/** The system's open window, answered by the check: it "chooses" `folder`. */
export async function answerOpen(app: ElectronApplication, folder: string): Promise<void> {
  await app.evaluate(({ dialog }, chosen) => {
    dialog.showOpenDialog = (async () => ({
      canceled: false,
      filePaths: [chosen],
    })) as unknown as typeof dialog.showOpenDialog;
  }, folder);
}

/** Makes a home at `folder` through the first run, pressed like a hand. */
export async function makeHome(
  app: ElectronApplication,
  page: Page,
  folder: string,
): Promise<void> {
  await answerSave(app, folder);
  await page.getByRole("button", { name: "Make a new home" }).click();
  await expect(page.locator('#shell[data-home="ready"]')).toBeAttached();
}

/** Waits until everything arriving on the page has arrived — the endless breaths aside — so a picture shows it whole. */
export async function settled(page: Page): Promise<void> {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getTiming().iterations !== Number.POSITIVE_INFINITY)
        .map((a) => a.finished.catch(() => undefined)),
    ),
  );
}
