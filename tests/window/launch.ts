import path from "node:path";
import {
  type ElectronApplication,
  _electron as electron,
  expect,
  type Page,
} from "@playwright/test";

// How the window's checks start MY.UX: the built program, with the program's
// own data in a scratch folder made for the run — never a person's — and, on a
// computer somebody works at, out of their way (`aside.cjs`). On GitHub nobody
// looks, and the window comes up as it does for a person, deaf only to the
// machine's own pointer (`deaf.cjs`); `MYUX_SEEN=1` shows it here too.

/** Loaded before the program's own code. */
const before = (file: string) => ["-r", path.join(import.meta.dirname, file)];
const ASIDE = process.env.CI
  ? before("deaf.cjs")
  : process.env.MYUX_SEEN
    ? []
    : [
        ...before("aside.cjs"),
        // a window behind others is drawn all the same, and its clocks run on
        "--disable-backgrounding-occluded-windows",
        "--disable-renderer-backgrounding",
      ];

export function launch(
  userData: string,
  /** Laid over the surroundings it starts in: the settings of a made-up GitHub. */
  settings: Record<string, string> = {},
): Promise<{ app: ElectronApplication; page: Page }> {
  // where an AI keeps its skills, and the Claude app its records: a scratch place, never a person's
  const places = { MYUX_PLACES: path.join(userData, "places") };
  return start([".", `--user-data-dir=${userData}`], { ...places, ...settings });
}

/** Starts it with these words to Electron. Only a check that sees to a scratch place itself uses this; every other, `launch`. */
export async function start(
  args: string[],
  settings: Record<string, string>,
): Promise<{ app: ElectronApplication; page: Page }> {
  const app = await electron.launch({
    args: [...ASIDE, ...args],
    env: { ...(process.env as Record<string, string>), ...settings },
  });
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

/** Waits until everything arriving on the page has arrived — the endless breaths aside — and the bar has come to rest, so a picture shows it whole. */
export async function settled(page: Page): Promise<void> {
  await expect(page.locator(".shell-top[data-moving]")).toHaveCount(0);
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getTiming().iterations !== Number.POSITIVE_INFINITY)
        .map((a) => a.finished.catch(() => undefined)),
    ),
  );
}

/** The window at a size the check names: a machine's own screen decides it otherwise — Windows' on GitHub is small. */
export async function sized(
  app: ElectronApplication,
  width: number,
  height: number,
): Promise<void> {
  await app.evaluate(
    ({ BrowserWindow }, size) => BrowserWindow.getAllWindows()[0]?.setSize(size.width, size.height),
    { width, height },
  );
  // its page hears of it a moment later: whatever is scrolled to before that is gone again
  const page = await app.firstWindow();
  await expect
    .poll(async () => {
      const [wide, high] = await app.evaluate(
        ({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.getContentSize() ?? [],
      );
      const inside = await page.evaluate(() => [innerWidth, innerHeight]);
      return inside[0] === wide && inside[1] === high;
    })
    .toBe(true);
  // what is measured to fit — the bar, its menu — has its new place with the next frame
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  );
}

/** Has the engine start a stand-in, by Node, where it would start this program. */
async function withProgram(
  app: ElectronApplication,
  name: string,
  script: string,
  told: Record<string, string>,
): Promise<void> {
  await app.evaluate(
    (_electron, { name, script, told, node }) => {
      const programs = process.getBuiltinModule("node:child_process");
      const start = programs.spawn;
      const its = new RegExp(`[\\\\/]${name}(?:\\.exe)?$`);
      programs.spawn = ((program: string, args: string[], options: { env: NodeJS.ProcessEnv }) =>
        its.test(program)
          ? start(node, [script, ...args], {
              ...options,
              env: { ...options.env, ELECTRON_RUN_AS_NODE: "1", ...told },
            })
          : start(program, args, options)) as unknown as typeof start;
      process.getBuiltinModule("node:module").syncBuiltinESMExports();
    },
    {
      name,
      script: path.join(import.meta.dirname, "..", script),
      told,
      node: await app.evaluate(() => process.execPath),
    },
  );
}

/** For gh: `answers` is the folder of what it says (`tests/github/gh.cjs`). */
export const withGh = (app: ElectronApplication, answers: string) =>
  withProgram(app, "gh", path.join("github", "gh.cjs"), { MADE_UP_ANSWERS: answers });

/** For Claude's own program: `folder` holds the plugins it names (`tests/skills/claude.cjs`). */
export const withClaude = (app: ElectronApplication, folder: string) =>
  withProgram(app, "claude", path.join("skills", "claude.cjs"), { MADE_UP_CLAUDE: folder });

/** A day as a log's name bears it: DD.MM.YYYY. Written out here: the program's own reader brings the whole kit along, which only a build can load. */
export function dotted(day: Date): string {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${two(day.getDate())}.${two(day.getMonth() + 1)}.${day.getFullYear()}`;
}
