import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { launch, start } from "./launch";

// THE CHECK, step 1: the built program opens its window, the window holds the
// shell, and the window has no rights of its own. The program's own data goes
// into a scratch folder made for this run, never a person's.

/** Every request the window may make, by its group: what `src/shared/bridge.ts` lists. A new one is a line here as well. */
const REQUESTS = {
  ai: ["addKey", "correct", "describe", "keysPage", "opens", "release", "removeKey", "state"],
  brains: ["holds", "list", "make", "trash"],
  choices: [
    "addModule",
    "follow",
    "onChange",
    "read",
    "setColour",
    "setDeck",
    "setLook",
    "setModel",
    "setOrder",
    "setProfile",
    "switchPart",
  ],
  clipboard: ["read"],
  github: [
    "about",
    "all",
    "ask",
    "changes",
    "checks",
    "commit",
    "create",
    "fetch",
    "follow",
    "forget",
    "fromOriginal",
    "ghPage",
    "gitPage",
    "history",
    "inCommit",
    "inside",
    "lines",
    "loose",
    "makeRoom",
    "nameMe",
    "newest",
    "news",
    "offers",
    "onChange",
    "outgoing",
    "proposals",
    "proposedLines",
    "publish",
    "push",
    "releases",
    "room",
    "runAgain",
    "showCheck",
    "showFolder",
    "showPage",
    "showProposal",
    "showRelease",
    "signIn",
    "signInPage",
    "signOut",
    "signedIn",
    "stand",
    "stop",
    "stopSignIn",
    "takeBack",
    "takeIn",
    "takeOut",
    "turnDown",
    "undo",
    "who",
    "whyFailed",
    "year",
  ],
  home: ["current", "disconnect", "make", "open"],
  look: ["choosePicture", "chooseProfile", "picture", "profiles"],
  notes: [
    "accept",
    "all",
    "differs",
    "foundation",
    "list",
    "look",
    "makeFolder",
    "makeFoundation",
    "measure",
    "move",
    "pointedFrom",
    "read",
    "save",
    "search",
    "trash",
    "written",
  ],
  own: ["read", "seen", "workshop"],
  skills: [
    "account",
    "both",
    "box",
    "bring",
    "can",
    "find",
    "look",
    "lookAt",
    "make",
    "makeRoom",
    "mark",
    "news",
    "onGitHub",
    "own",
    "part",
    "plugin",
    "read",
    "room",
    "stay",
    "switch",
    "take",
    "throwOut",
    "waits",
  ],
  update: ["here", "look", "now", "page"],
};

test("the window opens, empty and without rights", async () => {
  const scratch = mkdtempSync(join(tmpdir(), "my-ux-check-"));
  const { app, page } = await launch(scratch);
  try {
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    page.on("pageerror", (error) => errors.push(error.message));
    // Loaded again with the listeners on, so an error while loading is caught too.
    await page.reload();

    await expect(page.locator("#shell")).toBeAttached();
    expect(await page.title()).toBe("MY.UX");

    // No Node in the window.
    const reach = await page.evaluate(() => {
      const world = globalThis as Record<string, unknown>;
      return { require: typeof world.require, process: typeof world.process };
    });
    expect(reach).toEqual({ require: "undefined", process: "undefined" });

    // The bridge is the one thing the window is given: the list of requests, and none beside them.
    const given = await page.evaluate(() =>
      Object.fromEntries(
        Object.entries(window.myux).map(([group, its]) => [
          group,
          typeof its === "function" ? "a request" : Object.keys(its).sort(),
        ]),
      ),
    );
    expect(given).toEqual({ ...REQUESTS, onChange: "a request" });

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
      page
        .locator(".mx-panel")
        .first()
        .evaluate((panel) => getComputedStyle(panel).animationName);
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

test("no dictionary is fetched at the start", async () => {
  test.skip(process.platform === "darwin", "a Mac spells by itself and fetches none");
  const scratch = mkdtempSync(join(tmpdir(), "my-ux-check-"));
  const { app, page } = await start(
    ["-r", join(import.meta.dirname, "dictionary.cjs"), ".", `--user-data-dir=${scratch}`],
    { MYUX_PLACES: join(scratch, "places") },
  );
  try {
    await expect(page.locator("#shell")).toBeAttached();
    // Chromium looks for its dictionary while the window opens, and fetches the one it does not find
    const [languages, fetched] = await app.evaluate(({ session }) => [
      session.defaultSession.getSpellCheckerLanguages(),
      (globalThis as unknown as { dictionaries: string[] }).dictionaries,
    ]);
    expect(fetched).toEqual([]);
    expect(languages).toEqual([]);
  } finally {
    await app.close();
    rmSync(scratch, { recursive: true, force: true });
  }
});
