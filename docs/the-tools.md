# The tools

What MY.UX is built with, at which version, and why. Every version is pinned exactly in `package.json`; changing one is a change of its own, checked like any other.

| Tool | Version | What it does here | Why this one |
|---|---|---|---|
| **Node.js** | 24 or newer; GitHub uses the newest LTS | runs the tools while building. The program itself carries its own Node, inside Electron | the long-term-support lines are the ones meant to be relied on |
| **npm** | comes with Node | installs the tools and pins them in `package-lock.json` | nothing more to install, on any system |
| **Electron** | 45.8.2 | the program's body: a window drawn by Chromium, an engine running Node | the same browser on every system, so the window looks and behaves the same on macOS, Linux and Windows; long-lived and widely used; a check can drive its window |
| **React** | 19.3.1 | draws the window | the most used way to build an interface, so parts made by others are most likely written in it, and most help exists for it |
| **TypeScript** | 7.1.2 | the language, its types checked before anything runs | catches mistakes before they run; version 7 is the compiler rewritten for speed |
| **electron-vite** on **Vite** | 6.0.0 on 8.4.4 | builds the engine and the window; serves the window while working; restarts the engine when its code changes | one small file configures both halves; fast; a thin layer over Vite, so leaving it later means rewriting one file |
| **@vitejs/plugin-react** | 6.3.1 | React inside Vite, with the window updating as it is edited | Vite's own |
| **CodeMirror** | 6 — state 6.7.6, view 6.44.3, commands 6.11.2, language 6.13.1, lang-markdown 6.5.3, autocomplete 6.20.4; @lezer/highlight 1.2.5, @lezer/markdown 1.8.3 | the Desk's editor: the live view, the source, the `[[` picker; the logs' page reads a turn's markdown with the same parser, drawn as the page's own elements | keeps the text exactly as written while showing it any way it likes; MIT |
| **Biome** | 2.6.11 | checks the code's style and formats it | one tool and one file for both jobs, and fast |
| **Inter, JetBrains Mono** | 5.3.2, 5.3.1 (Fontsource) | the faces: everything read; paths, keys, a note's source | open licence; installed with npm, so they are carried inside the program and need no internet |
| **Vitest** | 5.1.2 | the guards' own tests: quick, no window | Vite's own test runner, so it reads the code as the build does |
| **Playwright** | 1.66.1 | the check: opens the real program and drives its window | drives Electron now, and the same window in a browser later |
| **git** | the computer's own, not carried along; the checks need 2.32 or newer | fetches a repository from GitHub, commits in it and pushes it (`docs/the-github.md`); fetches a skill or a plugin to be looked at (`docs/the-toolbox.md`), and a newer MY.UX (`docs/the-update.md`) | a person who works with repositories has it, signed in the way they chose |
| **gh** | the computer's own, GitHub's program for the terminal; not needed, and not carried along | says what GitHub knows of a repository (`docs/the-github.md`) | it holds the person's sign-in, so MY.UX does not have to |
| **GitHub Actions** | — | runs the check on Linux and Windows at every push, and on macOS where the repository is public | where the code already is; free for public repositories |

**Not chosen yet:** how installers are made — when the first one is.
