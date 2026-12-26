# AGENTS.md — MY.UX

**Read this first, every session in this repository** — whoever builds: a person, or the AI working with them. It says what MY.UX is, how it is built, and the laws every change keeps. `README.md` is for the people who use it. `CLAUDE.md` is one line that brings this file to Claude Code; every rule stands here, once, for every AI.

## What MY.UX is

**A workbench for working with AI.** Your brains — folders of notes, and the rules an AI reads first — your skills and your logs, in one folder you own, shown so that you see what an AI reads.

A small **core** holds **parts**. **The AI workbench is built in:** the Desk and the foundation (`CLAUDE.md`, `AGENTS.md`) now; session logs, a module people add when they want it; skills and the brain drawn — what is read first, what points where — as it grows. **Other parts** — the day, trading — come in repositories of their own, switched on when wanted.

**Your folder is the truth.** Everything a person makes lives in their own folder, as plain files they can read, back up and take anywhere. MY.UX shows it, edits it and connects it, and keeps nothing it cannot rebuild: delete MY.UX, install it again, point it at the folder, and everything is back. An account, if one ever comes, adds to that folder and never replaces it.

For macOS, Linux and Windows, from the first step.

## Where it stands

**The look, made again:** soft round cards and capsules, light and dark, five palettes of colour, kept with the home; the places in a glass bar on top with a gliding curve; the look's dropdown — Auto takes its colour from a picture of your own behind the frame; menus that pop and counts that tick. **The Desk's spine:** every brain a coloured spine, one press apart, a new brain below; folded, the spine stays; a brain deleted into the system's bin, asked first with what goes along. **Files and folders in colours of the person's own,** by a right-click: eight for the background, eight for the text, shown wherever the Desk names the file. **Always read** in a frame of its own above the brain, numbered in the order an AI reads it. **MY.UX's own files** — its README and these rules — behind its sign at the spine's foot, to read; what an update changed marked until seen. **Its toolbar** — headings, marks, lists, the size — the page as window, paper or night, and **its two sides fold** for the note alone. **Compact:** no heading over a part's page; the work starts right under the bar. **The API,** at the top: the person's own keys for Claude, ChatGPT and Gemini, locked on this computer, and which model each use asks. Two uses: the words for a commit, and **Correct**, over the prompt being written — spelling and grammar, the wrong words falling out and the right ones dropping in — with **Copy** beside it, over every prompt. **Step 6d begun — session logs, a module for the Desk:** a log opened in the Desk shows as a log — turn under turn, the prompt in its frame, the answer under its line; beside it the session as a dial, its words in and out, and its turns — beside *Live* and *Source*; the next prompt written on the page into its slot, ten slots more when they run out; those still being worked in and *New log* above the tree; followed as an AI writes. **What the AI reads first** stands beside a new log, file by file with its words: what every session reads, the series' own list — `READ FIRST.md`, chosen there — its last summary, and what only this session needs. **The modules page** in place of the parts page: one list of what MY.UX holds and offers, each with what it is, what it adds and a guide; **+ Add to home** writes only what it showed. **Step 7 — GitHub,** a module with a tab of its own: a repository chosen from what the person has on GitHub, or its link pasted, and it comes into the home's `github/`, whole or not at all, fetched by the computer's own git; its way drawn from GitHub to the home, and a list that travels with the home and fetches the repositories again elsewhere. On each way what waits, to be committed, to be pushed, new on GitHub; a repository opened shows its last changes, what an AI starting there reads — and what Claude would pass over — and its README. From GitHub, through its own program gh, whether the checks passed, the version that is live and the releases; a fork ends at its original, with what is new there; a repository with the person's star stands on the page without files. **Commit and push, on the way:** what waits is pressed, the files ticked, the sentence written or asked of an AI; a push says where it goes and which site follows, takes along what was shown and is never forced; before both a look for keys and passwords. **A look inside:** what changed in a file, line by line, before it is committed; a file undone, the last commit taken back, and the history. **Signed in from the page,** through gh, which keeps it; and a new repository, for a folder that is here too, private unless said otherwise. **Why a check failed:** each check with its steps, the lines that say why, copied for an AI in one press, and run again. **What others propose:** a request looked at line by line, taken in exactly as it was looked at, or turned down; and what is new in an original, brought into one's own copy. **A version published,** its words written by an AI when asked. **What waits, from all repositories, on top,** and the person's year. A repository taken out again; signed out. **Step 6a:** the foundation — AGENTS.md and CLAUDE.md, made with a new home and offered to one without, pinned above the Desk's tree in the order an AI reads them, their `@` imports followed, listed and mended like links. **Step 5:** the Desk grown: CodeMirror's editor, the live view and its source, links written as paths through a `[[` picker and followed, the links panel both ways, search across every brain; the tree — folders opened and closed, notes and folders made, renamed and moved by dragging with every link to them mended, the system's bin, a dot on a note changed outside. Before it, step 4: MY.UX in its look, the command deck — the kit's values and pieces, the shell, the deck, the parts page, the first run. Proven on macOS, Linux and Windows at every push.

## Working on it

| Command | What it does |
|---|---|
| `npm install` | installs the tools, at the versions in `package-lock.json` |
| `npx --no install-electron --no` | fetches Electron's own program, once after `npm install`: Electron does not fetch it when installed, and MY.UX does not start without it |
| `npm run dev` | starts MY.UX while working: the window updates as it is edited; the engine restarts itself when its code changes |
| `npm test` | the guards' own tests, quick, no window |
| `npm run build:check` | builds MY.UX with the example parts its check uses (`tests/parts/`); `npm run build` builds it without |
| `npm run check` | everything GitHub checks: the style, the types, the guards' tests, both builds, the window — whose windows stay out of the way |
| `npm run format` | puts the code into its one style |
| `node scripts/beside.mjs <folder>` | a copy to work in beside the running one; with `--bring`, what changed there is brought over |

The tools, their versions and why each was chosen: `docs/the-tools.md`. A note for each piece, as it is built: `docs/`.

## Six principles

1. **Small, and slow to change.** Every part leans on the core, so every line in it is a promise. Whatever can be a part, is one.
2. **The person's folder is the truth** (above).
3. **One way to do each thing.** One bridge, one way to read and save a file, one place for keys, one look, one place for the words on screen, one owner for each key press. A part never invents its own.
4. **A part may fail; the house stands.** A broken part shows that it broke and is switched off; everything else runs on.
5. **Three systems from the first day.** Every push is checked on macOS, Linux and Windows.
6. **Nothing stays hidden; everything is visible.** What MY.UX keeps, it keeps in the open — in folders and files the person can see, and on screen. It makes no hidden file or folder of its own that outlasts a save. Where a tool insists on a hidden place — git's `.git`, Claude Code's `.claude` — MY.UX shows what matters in it, and keeps its own things visible.

## The core — eight pieces

| Piece | What it does | State |
|---|---|---|
| **The shell** | the window and its frame; the top bar, with a tab for the deck, for every part that is on and has pages — its count beside it — and for the modules page; the deck, a tile for every part that is on; the modules page, where parts are switched and modules added; the command bar — ⌘K on macOS, Ctrl+K elsewhere — reaching everything every part offers | the first run, the top bar, the deck, the modules page, in the look (`docs/the-plug.md`, `docs/the-look.md`); the command bar not built |
| **The bridge** | the one list of requests the window may make. The window has no rights of its own (context isolation, sandbox, no Node); everything that touches the computer crosses here. A desktop engine stands behind it first, a web engine later, and the window does not change | the home, the brains, notes, the watch, the choices, MY.UX's own files, the AI, the repositories (`docs/the-bridge.md`) |
| **The home folder** | one folder in the open, chosen on the first run: `brains/` (folders of notes, each of which may be a git repository), `parts/` (each part's data in a folder of that part), `github/` (with the module GitHub: the repositories, each with a git of its own), `my.ux.json` (the person's choices). What belongs to one computer only — where the home is — stays in the program's own place | built (`docs/the-home.md`) |
| **Notes, safely** | reads, saves and watches the home folder for every part, under the laws below | built (`docs/the-bridge.md`) |
| **The plug** | how a part joins: its folder and its card — the `myux` section of its `package.json`: id, name, the plug it fits, what it needs, where it runs. A part adds a tile and its pages; later its settings and commands. It is given only what its card names. It has screens and, only if it needs one, an engine half that adds its own requests to the bridge | plug 1: the card, the tile, the pages, the switch, a part that breaks held, a note shown in the part that shows notes, what a part adds there, modules (`docs/the-plug.md`); engine halves not built |
| **The kit** | `@myux/kit`, everything a part takes from the core: what it was handed (`usePart`); **the look**, one set of values — colours named for what they mean, the faces carried inside the program, spacing, the three speeds of motion — and the pieces built from it: panel, label, title, button, field, select, text area, pill, count, figure; keys chosen once for each system, one owner each; each part's words in one place, so another language can come. The frame is common; inside its own pages a part is free | the part's side of the plug, the keys, the look and its pieces (`docs/the-look.md`); words in one place not built |
| **The key safe** | keys in each system's own safe — macOS's keychain, Windows' own protection, the Linux desktop's keyring. Where Linux has no keyring, a key is refused, never kept under a weak lock | built, for the keys to AIs (`docs/the-ai.md`) |
| **The check** | a script opens the real window and presses it like a hand, on scratch folders only, on macOS, Linux and Windows at every push. Each part brings its own checks; the core runs them all | the window's check (`docs/the-check.md`) |

**Not in the core, on purpose:** notes on screen (the Desk, a built-in part); sync; accounts; updates and the shelf of parts; more than one window. The card carries its version from the start, so updates can come later without a rebuild.

## Parts

- **The AI workbench is built in,** in `src/parts/`, each part in a folder of its own with its own note in `docs/` — the Desk (`docs/the-desk.md`), the logs (`docs/the-logs.md`) and GitHub (`docs/the-github.md`) now; skills and the brain drawn to come. They are listed in `src/parts/index.ts`.
- **A part is built only through the plug,** never around it — built-in parts too. **A part imports nothing of the core but `@myux/kit`.**
- **Other parts, one repository each** — the day, trading. How they join the core — fetched in by git, as packages, or loaded while running — is decided with the first of them; fetched in is recommended. A part's code is written the same way under all three.
- **Core or part is decided when the need appears.** When a part needs something the core does not offer, stop and decide: the core, because every part needs it, or the part, because only it does. Write the decision here.
  - **A note shown in another part — the core.** The deck's logs needed to open one in the Desk; skills and the brain drawn will need the same. A part says it shows notes (`showsNotes`); a part that reads notes is handed `showNote` while one is on (`docs/the-plug.md`).
  - **A part's own view of certain notes — the core** (`forNotes`). A log is a note: it opens in the Desk, shown by the part that knows what it is, while the Desk keeps its text and its saving. **A file you open belongs in the Desk; a tab is for what is not a file.**
  - **Asking an AI — the core** (`docs/the-ai.md`). Correct needed it, and what comes after it will. One place for the keys, one where a model is chosen for each use, one that sends — and only what the person pressed for. A part names `ai` on its card and asks for a thing done, *correct this*; it never sees a key.
  - **GitHub and git — the core** (`docs/the-github.md`). What a person adds lies in their home, never in MY.UX: `github/` for the repositories, the list of them in `parts/github/`. The engine alone makes that room, and is the one place that asks git, and GitHub through gh; a part starts no program. MY.UX shows and fetches a repository, and never runs its code.
  - **Modules — the core.** What people add when they want it stands in the one list of what MY.UX holds, off until it is added; what it writes into a home is shown first, and taking it out touches no note.
- **A person's own things are never in a repository of code.** They live in the home folder.

## Laws

Every change keeps these. A change that cannot is discussed first.

- **Every path is resolved and checked to be inside the home folder** before anything is read or written.
- **Only text is opened or saved as a note:** a `.md` file of UTF-8, with no zero byte, at most 5 MB.
- **A save names the version it read** — a fingerprint of the note's bytes, never a time. A save the disk has moved past — another editor, git, an AI writing the same file — is refused, never written over. **A save is whole or nothing:** written beside the note, then swapped in — on Windows tried again while the file is held for a moment (`src/main/swap.ts`).
- **Nothing is written quietly.** What MY.UX or a part writes into a file without the person typing it names its reason (`why` in `notes.save`) and is marked, in the lists and in the file, until the person accepts it (`docs/the-desk.md`).
- **What MY.UX writes for an AI speaks as the person:** "I" is the person, "you" the AI — AGENTS.md, a module's rules, the opening line. They are the person's own files from the first day and can stand as they are. Every rule in them is what MY.UX itself does; the checks hold the two together.
- **The folder is watched, not the file:** an editor that saves by renaming a new file over the old one leaves a watch on the file looking at nothing.
- **Nothing that works on one system only:** paths through the system's path tools, never a written `/`; names safe on Windows (none of `: ? * " < > |`, none of its reserved names, no two differing only in capitals; a path inside the home at most 200 characters, for its 260-character limit); one kind of line ending in the repository (`.gitattributes`), both kinds read; shortcuts chosen for each system.
- **No secrets in the repository.** Keys go in the key safe. `.githooks/pre-commit` refuses a commit that holds one; a new clone turns it on once: `git config core.hooksPath .githooks`.
- **Nothing personal in this repository.** It is public: no one's notes, names, paths or keys.
- **A check never touches a real folder.** Checks make scratch folders and work only in them.
- **A check never takes the person's screen.** Its windows stay behind everything, not to be seen, and the person's own stays in front (`tests/window/aside.cjs`). Whatever script opens MY.UX, for a check or for a picture, opens it through `launch()` (`docs/the-check.md`).
- **No placeholder text in what is built.** What does not exist is left out; a missing value is a dash; a real state (*not built*) stays.

## How the work is done

- **One step at a time,** in the order below. Plan before building; show a design before building it.
- **Every piece gets a note in `docs/` when it is built** — what it does, what its pieces are called, how it is checked, what was learned. A change to the piece changes its note in the same commit. A note holds what the piece is now.
- **Nothing invented, nothing claimed untested.** A value that does not exist is not shown; a thing not checked is not called working.
- **Targeted edits.** Change what needs changing; rebuild nothing unasked.
- **Work beside the running copy, not in it.** The MY.UX a person works in runs from the repository's own folder, and starts again, in front of everything, at every change to the engine's code. Build and check in a copy beside it — `node scripts/beside.mjs <folder>` — and bring a finished piece over once, with `--bring` (`docs/the-check.md`).
- **Commit messages say what changed and why**, in plain words.

## The order of building

| Step | What | State |
|---|---|---|
| 0 | this file, the README, the licence | done |
| 1 | **the ground:** an empty window on macOS, Linux and Windows; the check running on all three; in development the engine restarts itself on every change. Electron, React and TypeScript, built with electron-vite | done |
| 2 | **the bridge and the home folder:** a folder chosen on the first run; read, save, watch, the guards | done |
| 3 | **the plug and the shell,** with the Desk's smallest version built in | done |
| 4 | **the look:** designs drawn and chosen first — first the command deck; then, chosen again: **soft round cards and capsules, light and dark, five palettes** — Iris, Cobalt, Glacier, Rose, Graphite, one file each in `palettes/`, on one ladder of roles, every pairing measured at 4.5 : 1 — the choice in a dropdown at the top right, with Auto from a picture behind, kept in `my.ux.json`; the places in a glass bar on top (`docs/the-look.md`) | done |
| 5 | **the Desk grows** — **5a:** the real editor, the live view and its source, links written as paths, search; **5b:** the tree — folders, renaming and moving with every link mended, the bin, the dot on a note changed outside | done |
| 6 | **the AI workbench** — chosen: *Brain* and *Skills*, each a part with its tile and a tab; the foundation pinned above the Desk's tree; beside a note in the Desk, how an AI reads it. The brain drawn as **the reading rings**, one ring for each moment a note is read (always, at the start, when pointed to, when a task needs it), nearer the middle meaning sooner; **one session replayed as a route**. Recommended for the record: Claude Code's own hooks, written into the home's `.claude/settings.json` only on the person's yes — **6a:** the foundation; **6b:** skills; **6c:** the record, the rings, the route; **6d:** session logs, in the Desk — chosen again: no tab of their own, a module added from one list with its guide — and what the AI reads first, chosen beside a new log; then the reading rings; the logs come before skills. Skills, being files too, are to be weighed the same way in 6b | 6a done; 6d begun: session logs in the Desk, New log, what is read first, the modules page |
| 7 | **GitHub** — a module with a tab of its own; begun as one with *Projects*, and split from it; chosen: take B, the journey, a repository as a way from the home to GitHub and out into the world — **7a:** its room in the home; **7b:** a repository fetched from its link; **7c:** the page; **7d:** what GitHub knows of each; **7e:** the person's own to choose from, forked and followed, commit and push, take A, on the way; **7f:** look inside a file, undo, history; **7g:** sign in, a new repository; **7h:** checks; **7i:** requests, and what is new in an original; **7j:** releases; **7k:** what waits, and the person's year (`docs/the-github.md`) | done |
| 8 | **0.3.0:** all of it made ready for people — the README, the words, a try on a fresh computer of each system — and released | made ready |
| 9 | **What is there, made better:** its speed and its design, before anything new is begun. Then skills and the brain drawn (6b, 6c), and **Projects**, what a person works on, on GitHub or not, as a module of its own | |
