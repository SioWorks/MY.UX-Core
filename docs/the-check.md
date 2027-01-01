# The check

**What it is:** the built program, opened by a script that acts like a hand — Playwright driving Electron — on scratch data only, never a person's. The program's own data goes into a folder made for the run and deleted after it.

**How to run it:**

| Command | What it runs |
|---|---|
| `npm run check` | the style (Biome), the types (TypeScript), the guards' own tests (Vitest), the build, the window |
| `npm test` | the guards' own tests alone (`docs/the-bridge.md`) |
| `npx vitest run --changed` | of those, only the ones whose code changed since the last commit |
| `npm run check:window` | the window alone, on the last build |
| `npm run check:window -- toolbox` | the window's checks of one piece, by the name of its file, after `npm run build:check` |

**When:** at a change, the small ones: the style, the types, the guards' own tests whose code changed, and the window's checks of the piece that changed — about a minute. A script that a test starts as a program of its own (`scripts/start.mjs`) is not found by `--changed`: its test is named. **The whole check once, before a push,** for all that was made since the last one. A private copy's push is not checked on macOS by GitHub, so this run is the one that covers it. A release starts from a commit that was pushed and passed, and needs no run of its own.

**Where it runs:** on this computer; on GitHub at every push, on Linux (`ubuntu-24.04`, on a pretend screen) and Windows — and on macOS where the repository is public, since GitHub's minutes are free there (`.github/workflows/check.yml`). There it is shared out over eight machines at once, nine with the Mac: on each system the small checks have one of their own, and the window's are done in parts, two on Linux and four on Windows, which is the slowest by far. A Mac is hard to get at GitHub, so one does it all. A private copy checks macOS on its own Macs, and asks GitHub's by hand before a release: `gh workflow run check.yml`. That starts the Mac alone, with the whole check, or with the window's checks named in `-f only="changed desk"`. It costs a private copy about ten times what Linux does, so it is not done at every push.

**On GitHub a check that fails tries once more** before it counts, the window's (`playwright.config.ts`) and the guards' own tests (`vitest.config.ts`), which are given longer there as well: a slower machine's timing then costs a second try, not a failed run and an email. A real fault fails twice and still fails the run. A check that passes only on its second try is reported — *flaky* among the window's, its trace kept with the run and what stood on the page written into its log; as a warning on the run among the guards' — and is fixed — every run is read, not only the failed ones. On this computer there is no second try.

**Only what failed is run again,** where the fault lay in the machine or in the check and nothing was changed: `gh run rerun <run> --failed`. **A push that changes only words** — a table of releases, a note — goes without GitHub's check: `[skip ci]` in its commit message, once `npm test` passed here, for one test reads the map of the code.

**It cannot be made here.** MY.UX's check on a Mac, slowed down to GitHub's speed, showed none of three faults that Windows and Linux had found: they come of how those systems are, more than of how slow. So Windows is checked at every push, though it costs the most.

## Out of the person's way

**A check never takes the screen of whoever works at the computer.** Two things did:

- **The windows the checks open.** `launch()` (`tests/window/launch.ts`) has Electron load `tests/window/aside.cjs` before the program's own code. When the program shows its window, it is shown without being woken, behind every other, wholly seen through and deaf to the computer's own pointer; on a Mac the copy is not in the Dock either. **The program itself is not changed for it:** it still asks to be shown, and the check still waits until it is. The check presses and types inside the page and takes its pictures there, so it needs none of that. Two of Chromium's switches keep a window behind others drawing and its clocks running. On GitHub nobody looks, and the window comes up as it does for a person, deaf only to the machine's own pointer (`tests/window/deaf.cjs`) — so both ways are checked. **`MYUX_SEEN=1 npm run check:window`** shows the windows here too, to watch one.
- **The person's own MY.UX,** where it runs with `npm run dev` from the repository's folder: a change to the engine's code starts it again. So work goes on in a copy beside it: `node scripts/beside.mjs <folder>` makes one, a git worktree with everything as it stands, not committed too; `--bring` brings over what changed there since, whole or not at all, not committed. That MY.UX then starts again once for each finished piece — **and comes back as it stood** (`src/main/itself/again.ts`, only where it was started with `npm run dev`): as large, in its place, in front if it was in front, else behind, waking nobody. The builds go into the copy's own `out/` as well.

**They come second.** The window's checks run at a lower priority (`playwright.config.ts`), so the computer is the person's first; and they wait long before they call a thing broken, since a right one costs nothing by it: with the Mac at full load by other work, five seconds had not been enough for git to answer. What the guards' own tests set up with git before they begin gets 40 seconds for the same reason. Ten weren't enough once, while another program's browser checks were running.

**Measured on a Mac, 24.12.2026,** what is in front looked at about 22 times a second through the whole run: 45 copies of MY.UX started, the person's program stayed in front from beginning to end, no copy's window was over another program's or to be seen at all. **What is left:** each copy's sign stands in the Dock for about a fifth of a second, until the first script runs. The start again was tried by hand, with the tools themselves and a scratch home, as a program of the Dock like any other: five times in a row it came back in its place, and what was in front stayed there. **Not tried:** any of it on somebody's own Windows or Linux.

**To keep a MY.UX open for one's own work while this one is worked on,** its folder holds a `WORKSHOP.md`: `docs/the-home.md`, *The workshop*.

## What it proves now

`tests/window/window.spec.ts`:

- the window opens, titled *MY.UX*, with the shell in it, and is **shown**, not only made;
- nothing goes wrong in the window while it loads — the page is loaded again once listening, so an error while loading is caught too;
- **the window has no Node:** `require` and `process` do not exist in it;
- **the window's process is sandboxed by the system** — read from Electron on macOS and Windows. Electron does not report it on Linux, where the line above is the proof;
- **the window is given the bridge and nothing more:** `window.myux` holds the requests of the list (`docs/the-bridge.md`), group by group, and no other name;
- **no dictionary is fetched at the start** (Linux and Windows): Electron would have one from Google, for a look at the spelling that MY.UX does not take;
- **"reduce motion" stops the motion:** with it asked for, a panel's arrival is `none`.

`tests/window/kept.spec.ts`: **what was typed is not lost** — a note's unsaved words, a new log's (`docs/the-desk.md`, `docs/the-logs.md`).

`tests/window/ai.spec.ts`: **the API and Correct** (`docs/the-ai.md`, `docs/the-logs.md`), with the AIs, the system's lock, the browser and the clipboard stood in for.

`tests/window/colours.spec.ts`: **the colours of files and folders** (`docs/the-desk.md`).

`tests/window/texts.spec.ts`: **a right-click on a text** (`docs/the-look.md`), and Correct in a note.

`tests/window/order.spec.ts`: **an order of one's own, the Desk as it was left, the home disconnected** (`docs/the-desk.md`, `docs/the-home.md`).

`tests/window/github.spec.ts`: **GitHub** — its room, its page, its tile; a repository fetched from a made-up GitHub on this computer (`docs/the-github.md`).

`tests/window/toolbox.spec.ts`: **the toolbox** — skills, connectors and plugins on a made-up computer, their files read, a plugin switched by a made-up Claude (`docs/the-toolbox.md`).

`tests/window/sending.spec.ts`: **commit and push** on a repository's way, to that made-up GitHub; a look inside, a file undone, the history, a commit taken back; what looks like a key held back; the words an AI writes for a commit. What stands in for the AIs, the lock and the browser is shared with the API's check (`stand-in.ts`).

`tests/unit/watch.test.ts`: **the watch** — what it tells, and that it leaves the repositories out. One of its checks runs on Linux alone, where a watch is taken for each folder.

`tests/unit/beside.test.ts`: **the copy beside** — made with what is not committed, brought over in turn, refused whole where both changed.

`tests/unit/look.test.ts`: **every ink against every ground, 4.5 : 1 at least**, and every value of the look present.

`tests/window/home.spec.ts`: the home folder and the bridge — `docs/the-home.md` and `docs/the-bridge.md` say what each proves.

`tests/window/plug.spec.ts` and `desk.spec.ts`: the plug and the Desk — `docs/the-plug.md` and `docs/the-desk.md`. **The window's checks run on a check build** (`npm run build:check`): MY.UX's own parts, and three examples in `tests/parts/` that the build people use never holds.

**Every window check starts from a shown window** (`tests/window/launch.ts`), and the system's own windows — save, open — are answered by the check. **A row of the Desk's tree is dragged by `drag()`** (`tests/window/hand.ts`), step by step and let go where the line shows.

**It can fail:** with the window given Node and the sandbox switched off, the check failed. A check that cannot fail proves nothing.

**On GitHub's Windows the window is smaller than asked for,** 1008 × 655: that machine's screen is small. **Its Mac's is low too.** A line one writes in stayed in sight at 820 points here and went under the lower edge there, so what a bar may push away is checked in a high window and a low one (`changed.spec.ts`).

**The README's pictures** (`docs/pictures/`) are taken anew for a release by a script and never by hand, in a made-up home, each in light and in dark: `MYUX_PICTURES=1 npx playwright test readme`, after `npm run build`. Not asked for, it is passed over.

## Learned

- **Electron 45 has no `webContents.getLastWebPreferences()`** any more, so the window's settings are proven by what they do, not read back.
- **Electron 45's package does not fetch its program when installed.** Its own starter would fetch it on first use, but MY.UX is started through electron-vite, which does not use that starter: without the program it stops with *Electron uninstall*. `npx --no install-electron --no` fetches it ahead — the README's second step, and a step of its own in GitHub's runs.
- **On GitHub's Linux the window is shown later than its page loads,** and a picture of a window not yet shown fails (*Unable to capture screenshot*). The check waits for the window to be shown first; the first run, without that wait, failed there.
- **Ubuntu 24.04 restricts what Chromium's sandbox needs** (unprivileged user namespaces); GitHub's run lifts that with one `sysctl` rather than switching the sandbox off. Not tried without it.
- **The first window of a run on a cold machine can take more than five seconds to be shown** (GitHub's Linux); the checks give it fifteen.
- **The build packed the smallest fonts into the page as text, and the window's safety rules refused them** — the check caught it, as errors while loading. Every font now stays a file of its own (`assetsInlineLimit: 0`).
- **A picture waits until the page has arrived** — every panel's entrance finished, the bar at rest, the endless breaths aside (`settled` in `tests/window/launch.ts`).
- **An empty element is never *visible* to Playwright** — it has no size. The shell is waited for as *attached*.
- **A check is written for the slowest machine it runs on.** Every failed run on GitHub so far was a check too tight for it — a window shown later, a cold start, a file not yet written, the `[[` picker's first moments — never the program. A check waits for what it asked for to land (`expect.poll` for a file), and picks as a hand would.
- **A note is written over with the keys, not with Playwright's `fill`:** `fill` chooses the text in the page, and the editor hears of that a moment later; on GitHub's Linux the words came first, once, and landed in the middle of the old ones.
- **With several windows open at once on a desk, the computer's own pointer may land in one** and take over from the check's: what shows only while it is pointed at is pointed at again until it says so. Out of the way the windows no longer hear it; with `MYUX_SEEN=1` they do.
- **A menu asked for low in a small window stands higher than the pointer.** GitHub's Windows is 655 points high, so a check that measures a place reckons with the window it has.
- **What Electron gives the engine can be stood in for while it runs** — `net.fetch`, the methods of `safeStorage`, `shell.openExternal`, set anew through `app.evaluate` — so a check reaches neither the net nor the keychain. It holds as long as the engine calls them on the object, `net.fetch(…)`, and keeps no copy. A second start needs them set again.
- **A program the engine starts can be led elsewhere by its own settings:** git reads its settings from where `GIT_CONFIG_GLOBAL` says, and there `insteadOf` sends github.com to this computer. So the engine's own way is checked, with no way round it built in for the check.
- **A program the engine starts can be stood in for:** `withGh` (`tests/window/launch.ts`) changes `spawn` in the running engine, so that a script of ours starts where gh would. It needs `syncBuiltinESMExports`, or the engine keeps the old one.
- **A check that ends MY.UX in the middle of something waits for its end,** then looks at the disk: `app.quit()` for a person's closing. For a power cut its whole group is killed, and the check waits for `exit`: on Linux the window's helpers outlive the one that is killed, and Playwright's `close` never comes. On Windows `app.process()` is only the shell MY.UX was started from: killed, it leaves MY.UX running, and the next start makes way for it. The check asks MY.UX for its own number and ends that.
- **Windows has a short name for a folder too,** `RUNNER~1`: Node's own `realpathSync` leaves it, `realpathSync.native` and the promise's `realpath` write it out. A check that compares places uses the same as the program.
- **The computer's own pointer reaches a window that is told to be deaf to it.** A Mac still tells a window that the pointer passes over it, though it is behind all others, seen through and set to ignore the mouse; a menu that opens under a pointer opened and closed by a hand that worked elsewhere. A check's window stands off the screen's side for that (`aside.cjs`); it is drawn and pictured there as anywhere.
- **On GitHub's Linux several windows may stand on the one pretend screen at once** — a public repository gets more cores than a private one, and so two windows where there was one. That screen's pointer lies in its middle, and each window that opens or closes tells those beneath that the pointer has left: menus closed under the check's own pointer, again and again, and 0.3.1 failed there after it had passed where one window stands alone. The windows no longer hear that pointer.
- **That pretend screen starts itself anew when its last window closes,** and a window that opens in that moment finds none: *Missing X server or $DISPLAY*. It needs both windows of a run to close at once, so it came in three of 24 runs, each time for another check, and passed at the second try. The screen is told to stay (`-noreset`).
- **A window opens narrower on GitHub's Windows,** 1008 points wide, and there the bar leaves names out. A check that looks for a word there gives the window its size first (`sized`).
- **The smallest window is lower on Windows:** of 640 × 400 the frame and the menu bar leave the page about 624 × 335. A page that just fits here is cut there; `setContentSize` shows it on any system.
- **A window given a new size tells its page a moment later.** What is scrolled into view before that is out of view again: `sized` waits until the page has the window's size.
- **What comes late moves what was scrolled to.** The changed lines of a file arrive after the rest; on GitHub's Windows they pushed a button out of the low window that the check had just scrolled into view. A check waits for what stands over a thing before it looks for the thing.
- **What is dragged is let go where it aimed, not where that went meanwhile.** Right after one note was moved the tree puts its rows in their new order, and on GitHub's Windows the next drag fell beside the folder. A check waits until the rows stand.
- **The browser says where a drag is only while the pointer moves.** A script's pointer jumps and stands still, and its last place is never told; a hand is never quite still. A check moves it by a point until the line shows.
- **What stands in for the lock is set after the window has opened,** and a page with a home has asked by then. A Mac and Windows have a lock of their own to answer with; GitHub's Linux has no keyring and says no. Such a check loads the page anew once the stand-in is there.
- **What goes wrong in a stand-in is told by the check** (`went-wrong`, `tests/github/github.ts`), or it looks like an answer of GitHub's nobody can read. The one for gh made its repository through a folder it then deleted, and that failed on Windows in Electron alone; it makes it in place now, with nothing to delete.
- **Electron takes `-r <file>`, and passes over `--require=<file>` without a word.** A check that was to move the computer's places that way started at the person's real one; only the one-copy rule ended it there. What must hold before MY.UX is read stands in the first line of a scratch program that then brings MY.UX in (`tests/window/workshop.spec.ts`).
- **`electron-vite dev --rendererOnly` starts Electron all the same.** It leaves out only the building of the engine.
- **Biome 2.6 formats Markdown as well,** padding every table to its widest row. Notes are left out of it (`biome.json`).
