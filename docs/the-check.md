# The check

**What it is:** the built program, opened by a script that acts like a hand — Playwright driving Electron — on scratch data only, never a person's. The program's own data goes into a folder made for the run and deleted after it.

**How to run it:**

| Command | What it runs |
|---|---|
| `npm run check` | the style (Biome), the types (TypeScript), the guards' own tests (Vitest), the build, the window |
| `npm test` | the guards' own tests alone (`docs/the-bridge.md`) |
| `npm run check:window` | the window alone, on the last build |

**Where it runs:** on this computer; on GitHub at every push, on Linux (`ubuntu-24.04`, on a pretend screen) and Windows — and on macOS where the repository is public, since GitHub's minutes are free there (`.github/workflows/check.yml`). A private copy checks macOS on its own Macs.

**On GitHub a window check that fails tries once more** before it counts (`playwright.config.ts`): a slower machine's timing then costs a second try, not a failed run and an email. A real fault fails twice and still fails the run. A check that passes only on its second try is reported *flaky*, its trace kept with the run, and is fixed — every run is read, not only the failed ones. On this computer there is no second try.

## What it proves now

`tests/window/window.spec.ts`, step 1:

- the window opens, titled *MY.UX*, with the shell in it, and is **shown**, not only made;
- nothing goes wrong in the window while it loads — the page is loaded again once listening, so an error while loading is caught too;
- **the window has no Node:** `require` and `process` do not exist in it;
- **the window's process is sandboxed by the system** — read from Electron on macOS and Windows. Electron does not report it on Linux, where the line above is the proof;
- **the window is given the bridge and nothing more:** `window.myux` holds the requests of the list (`docs/the-bridge.md`), and no other name;
- **"reduce motion" stops the motion:** with it asked for, a panel's arrival is `none`.

`tests/window/kept.spec.ts`: **what was typed is not lost** — a note's unsaved words, a new log's (`docs/the-desk.md`, `docs/the-logs.md`).

`tests/unit/look.test.ts`: **every ink against every ground, 4.5 : 1 at least**, and every value of the look present.

`tests/window/home.spec.ts`, step 2: the home folder and the bridge — `docs/the-home.md` and `docs/the-bridge.md` say what each proves.

`tests/window/plug.spec.ts` and `desk.spec.ts`, step 3: the plug and the Desk — `docs/the-plug.md` and `docs/the-desk.md`. **The window's checks run on a check build** (`npm run build:check`): MY.UX's own parts, and three examples in `tests/parts/` that the build people use never holds.

**Every window check starts from a shown window** (`tests/window/launch.ts`), and the system's own windows — save, open — are answered by the check.

**It can fail:** with the window given Node and the sandbox switched off, the check failed (macOS, step 1). A check that cannot fail proves nothing.

**Proven in step 1:** macOS on our Mac; Linux in 34 seconds and Windows in 57 on GitHub (run 50490252704). The window's picture on Windows' machine is 1008 × 655, smaller than asked for: its screen is small.

## Learned

- **Electron 45 has no `webContents.getLastWebPreferences()`** any more, so the window's settings are proven by what they do, not read back.
- **Electron 45's package does not fetch its program when installed.** Its own starter would fetch it on first use, but MY.UX is started through electron-vite, which does not use that starter: without the program it stops with *Electron uninstall*. `npx --no install-electron --no` fetches it ahead — the README's second step, and a step of its own in GitHub's runs.
- **On GitHub's Linux the window is shown later than its page loads,** and a picture of a window not yet shown fails (*Unable to capture screenshot*). The check waits for the window to be shown first; the first run, without that wait, failed there.
- **Ubuntu 24.04 restricts what Chromium's sandbox needs** (unprivileged user namespaces); GitHub's run lifts that with one `sysctl` rather than switching the sandbox off. Not tried without it.
- **The first window of a run on a cold machine can take more than five seconds to be shown** (GitHub's Linux); the checks give it fifteen.
- **The build packed the smallest fonts into the page as text, and the window's safety rules refused them** — the check caught it, as errors while loading. Every font now stays a file of its own (`assetsInlineLimit: 0`).
- **A picture waits until the page has arrived** — every panel's entrance finished, the endless breaths aside (`settled` in `tests/window/launch.ts`).
- **An empty element is never *visible* to Playwright** — it has no size. The shell is waited for as *attached*.
- **A check is written for the slowest machine it runs on.** Every failed run on GitHub so far was a check too tight for it — a window shown later, a cold start, a file not yet written, the `[[` picker's first moments — never the program. A check waits for what it asked for to land (`expect.poll` for a file), and picks as a hand would.
- **Biome 2.6 formats Markdown as well,** padding every table to its widest row. Notes are left out of it (`biome.json`).
