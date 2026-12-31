# AGENTS.md — MY.UX

**Read this first, every session in this repository** — whoever builds: a person, or the AI working with them. It says what MY.UX is, how it is built, and the laws every change keeps. `README.md` is for the people who use it. `CLAUDE.md` is one line that brings this file to Claude Code; every rule stands here, once, for every AI.

## What MY.UX is

**A workbench for working with AI.** Your brains — folders of notes, and the rules an AI reads first — your skills and your logs, in one folder you own, shown so that you see what an AI reads.

A small **core** holds **parts**. **The AI workbench is built in:** the Desk and the foundation (`CLAUDE.md`, `AGENTS.md`) now; session logs, GitHub and the toolbox, modules people add when they want them; the brain drawn — what is read first, what points where — as it grows. **Other parts** — the day, trading — come in repositories of their own, switched on when wanted.

**Everything lives in your folder.** What a person makes is in plain files that they can read, back up and take anywhere. MY.UX shows them, edits them and connects them, and it keeps nothing it can't rebuild. Delete MY.UX, install it again, open the same folder, and everything is back. If an account ever comes, it adds to that folder and never replaces it.

For macOS, Linux and Windows, from the first step.

## Where it stands

`CHANGES.md` says what each version brought. These pieces are built, and each has a note in `docs/` that says how it works, how it's checked and what was learned. `docs/README.md` lists them all.

| Piece | What it is for the person | Its note |
|---|---|---|
| **The bar** | the frame at the top: their picture, a tab for each place with its menu, the time, the API, the look, the home. A count says what's waiting | `docs/the-bar.md` |
| **The deck** | the page MY.UX opens with. Every part has pieces there, in three sizes, and the person arranges them | `docs/the-deck.md` |
| **The Desk** | the brains and their notes: the tree, the editor, links as paths, search, colours, an order of their own, and what somebody else changed in a note | `docs/the-desk.md` |
| **The foundation** | AGENTS.md and CLAUDE.md, made with a new home and shown above the notes in the order an AI reads them | `docs/the-desk.md` |
| **Session logs,** a module in the Desk | sessions with an AI, prompt by prompt, and what the AI reads before the first one | `docs/the-logs.md` |
| **GitHub,** a module | repositories on their way from the home to GitHub and out into the world: fetch, look inside, commit, push, checks, pull requests, versions | `docs/the-github.md` |
| **The toolbox,** a module | the rules, skills, connectors and plugins an AI has, to read and to switch. Skills and plugins from GitHub, read before they are taken | `docs/the-toolbox.md` |
| **The person's own AI** | their own keys, and the few things an AI is asked for: *Correct*, *Write it for me*, *Which one opens?* | `docs/the-ai.md` |
| **The look** | light and dark, five palettes, or a colour from a picture of their own | `docs/the-look.md` |
| **Check for updates** | what a new version brings, taken with a click, and the way back if something goes wrong | `docs/the-update.md` |

## What comes next

This is the order. There are no dates.

1. **Making what is there faster and better to look at.** Nothing new is begun before that.
2. **The brain drawn:** what an AI reads and when, as rings, with what it reads first in the middle. One session can be replayed as a route through the notes.
3. **Projects,** a module for what a person works on, on GitHub or not.

## Working on it

| Command | What it does |
|---|---|
| `npm install` | installs the tools, at the versions in `package-lock.json` |
| `npx --no install-electron --no` | fetches Electron's own program, once after `npm install`: Electron does not fetch it when installed, and MY.UX does not start without it |
| `npm run dev` | starts MY.UX, for people and while working: the window updates as it is edited; the engine restarts itself when its code changes; *Update now* is carried out by its starter (`docs/the-update.md`) |
| `npm test` | the guards' own tests, quick, no window |
| `npm run build:check` | builds MY.UX with the example parts its check uses (`tests/parts/`); `npm run build` builds it without |
| `npm run check` | everything GitHub checks: the style, the types, the guards' tests, both builds, the window — whose windows stay out of the way |
| `npm run format` | puts the code into its one style |
| `node scripts/beside.mjs <folder>` | a copy to work in beside the running one; with `--bring`, what changed there is brought over |

**What lies where in the code: `docs/the-code.md`.** The tools, their versions and why each was chosen: `docs/the-tools.md`. A note for each piece, as it is built: `docs/`.

## Six principles

1. **It stays small and changes slowly.** Every part leans on the core, so every line in it has to keep working. Whatever can be a part is one.
2. **Everything lives in the person's folder** (above).
3. **One way to do each thing.** There is one bridge, one way to read and save a file, one place for keys, one look, one place for the words on screen, and one owner for each key press. A part never invents its own.
4. **If one part breaks, the rest keeps running.** A broken part shows that it broke, and the person can switch it off.
5. **macOS, Linux and Windows from day one.** Every push is checked on all three.
6. **Nothing stays hidden, everything is visible.** MY.UX keeps its things in folders and files the person can see, and on screen. It makes no hidden file or folder of its own that outlasts a save. Some tools insist on a hidden place, like git's `.git` and Claude Code's `.claude`. MY.UX shows what matters in there and keeps its own things visible.

## The core — eight pieces

| Piece | What it does | State |
|---|---|---|
| **The shell** | the window and its frame; the top bar, one frame: the person's picture, a tab for the deck, for every part that is on and has pages — its count beside it, its menu under the pointer — and for the modules page; the deck, a tile for every part that is on; the modules page, where parts are switched and modules added; the command bar — ⌘K on macOS, Ctrl+K elsewhere — reaching everything every part offers | the first run, the top bar, the deck, the modules page, in the look (`docs/the-bar.md`, `docs/the-plug.md`, `docs/the-look.md`); the command bar not built |
| **The bridge** | the one list of requests the window may make. The window has no rights of its own (context isolation, sandbox, no Node); everything that touches the computer crosses here. A desktop engine stands behind it first, a web engine later, and the window does not change | the home, the brains, notes, the watch, the choices, MY.UX's own files, a newer version of it, the AI, the repositories, the skills (`docs/the-bridge.md`) |
| **The home folder** | one folder in the open, chosen on the first run: `brains/` (folders of notes, each of which may be a git repository), `parts/` (each part's data in a folder of that part), `github/` (with the module GitHub: the repositories, each with a git of its own), `skills/` and `borrowed/` (with the toolbox: the person's own skills, and what they took from others), `look/` (their pictures), `my.ux.json` (the person's choices). What belongs to one computer only — where the home is — stays in the program's own place | built (`docs/the-home.md`) |
| **Notes, safely** | reads, saves and watches the home folder for every part, under the laws below | built (`docs/the-bridge.md`) |
| **The plug** | how a part joins: its folder and its card — the `myux` section of its `package.json`: id, name, the plug it fits, what it needs, where it runs. A part adds a tile and its pages; later its settings and commands. It is given only what its card names. It has screens and, only if it needs one, an engine half that adds its own requests to the bridge | plug 1: the card, the tile, the pages, the switch, a part that breaks held, a note shown in the part that shows notes, what a part adds there, modules (`docs/the-plug.md`); engine halves not built |
| **The kit** | `@myux/kit`, everything a part takes from the core: what it was handed (`usePart`); **the look**, one set of values — colours named for what they mean, the faces carried inside the program, spacing, the three speeds of motion — and the pieces built from it: panel, label, title, button, field, select, text area, pill, count, figure; keys chosen once for each system, one owner each; each part's words in one place, so another language can come. The frame is common; inside its own pages a part is free | the part's side of the plug, the keys, the look and its pieces (`docs/the-look.md`); words in one place not built |
| **The key safe** | keys in each system's own safe — macOS's keychain, Windows' own protection, the Linux desktop's keyring. Where Linux has no keyring, a key is refused, never kept under a weak lock | built, for the keys to AIs (`docs/the-ai.md`) |
| **The check** | a script opens the real window and presses it like a hand, on scratch folders only, on macOS, Linux and Windows at every push. Each part brings its own checks; the core runs them all | the window's check (`docs/the-check.md`) |

**Not in the core, on purpose:** notes on screen (the Desk, a built-in part); sync; accounts; the shelf of parts, and updates of parts that are not built in; more than one window. The card carries its version from the start, so these can come later without a rebuild.

## Parts

- **The AI workbench is built in,** in `src/parts/`, each part in a folder of its own with its own note in `docs/` — the Desk (`docs/the-desk.md`), the logs (`docs/the-logs.md`), GitHub (`docs/the-github.md`) and the toolbox (`docs/the-toolbox.md`) now; the brain drawn to come. They are listed in `src/parts/index.ts`.
- **A part is built only through the plug,** never around it — built-in parts too. **A part imports nothing of the core but `@myux/kit`.**
- **Other parts, one repository each** — the day, trading. How they join the core — fetched in by git, as packages, or loaded while running — is decided with the first of them; fetched in is recommended. A part's code is written the same way under all three.
- **Core or part is decided when the need appears.** When a part needs something the core does not offer, stop and decide: the core, because every part needs it, or the part, because only it does. Write the decision here.
  - **A note shown in another part — the core.** The deck's logs needed to open one in the Desk; skills and the brain drawn will need the same. A part says it shows notes (`showsNotes`); a part that reads notes is handed `showNote` while one is on (`docs/the-plug.md`).
  - **A part's own view of certain notes — the core** (`forNotes`). A log is a note: it opens in the Desk, shown by the part that knows what it is, while the Desk keeps its text and its saving. **A file you open belongs in the Desk; a tab is for what is not a file.**
  - **Asking an AI — the core** (`docs/the-ai.md`). Correct needed it, and what comes after it will. One place for the keys, one where a model is chosen for each use, one that sends — and only what the person pressed for. A part names `ai` on its card and asks for a thing done, *correct this*; it never sees a key.
  - **A place's menu, and a way further than a page — the core** (`docs/the-bar.md`, `docs/the-plug.md`). Every part with a tab has something to say before it is opened. A part draws its rows (`Menu`), says how it stands (`Now`), and names a place in its own page in its own words; the core opens the menu, holds it, and passes the place on.
  - **The deck's pieces, their place and their sizes — the core** (`docs/the-deck.md`). Every part has a tile, and the person decides where it stands and how much room it has. The core lays the ground, holds the tray and keeps the choice; a part says which pieces it has and which sizes they are made for, and draws itself in each.
  - **A right-click on a text — the core** (`docs/the-look.md`). Every part shows text. One menu, one way to copy, paste and correct; a part only says how a text of its own making is read and written, and most need not.
  - **GitHub and git — the core** (`docs/the-github.md`). What a person adds lies in their home, never in MY.UX: `github/` for the repositories, the list of them in `parts/github/`. The engine alone makes that room, and is the one place that asks git, and GitHub through gh; a part starts no program. MY.UX shows and fetches a repository, and never runs its code.
  - **Where an AI keeps its skills, and what it has on this computer — the core** (`docs/the-toolbox.md`). It lies outside the home, so the engine alone looks there, in one place (`src/main/skills/`), and hands a part no key and no path. **What came from others is read there and written nowhere:** a part names a file it was told of, and is given its text. What a person takes from GitHub comes into the home, `borrowed/`, the parts they chose and nothing that runs by itself, and is never run by MY.UX. One's own skill is a file and opens in the Desk; the tab is for what is no file, and for what is not one's own.
  - **Modules — the core.** What people add when they want it stands in the one list of what MY.UX holds, off until it is added; what it writes into a home is shown first, and taking it out takes back its own line at most and touches no other note.
- **A person's own things are never in a repository of code.** They live in the home folder.

## Laws

Every change keeps these. A change that cannot is discussed first.

- **Every path is resolved and checked to be inside the home folder** before anything is read or written.
- **Outside the home MY.UX writes two things,** each on a press, and said there. One is the shortcut that switches one of the person's skills, or one they took from others, on, in the folder where that AI looks. It takes away only what leads to that skill, and never touches anything else that stands there, but for one thing, asked first: a skill that lies loose there and is brought home goes into the computer's bin, and the shortcut takes its place. The other is whose commits these are, where git does not know it: the person's name and the neutral address GitHub gives them, in git's own settings on this computer, and never over what stands there. What belongs to this computer alone lies in the program's own place (`docs/the-home.md`), and what is only looked at in a scratch folder that goes again. What another program keeps for itself is read by names alone, and switched by that program; of a skill or a plugin the texts are read too, only those that were named before, and shown as text.
- **Only text is opened or saved as a note:** a `.md` file of UTF-8, with no zero byte, at most 5 MB.
- **A save names the version it read** — a fingerprint of the note's bytes, never a time. A save the disk has moved past — another editor, git, an AI writing the same file — is refused, never written over. **A save is whole or nothing:** written beside the note, then swapped in — on Windows tried again while the file is held for a moment (`src/main/disk/swap.ts`).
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

- **One step at a time,** in the order of *What comes next*. Plan before building; show a design before building it.
- **Every piece gets a note in `docs/` when it is built** — what it does, what its pieces are called, how it is checked, what was learned. A change to the piece changes its note in the same commit. A note holds what the piece is now.
- **Nothing invented, nothing claimed untested.** A value that does not exist is not shown; a thing not checked is not called working.
- **Small checks while working, the whole check before a push.** At a change: the style, the types, and only those checks that reach what changed. `npm run check` runs once, before what was made is pushed; GitHub then checks Linux and Windows, and macOS where the repository is public (`docs/the-check.md`).
- **Targeted edits.** Change what needs changing; rebuild nothing unasked.
- **Work beside the running copy, not in it.** The MY.UX a person works in runs from the repository's own folder, and starts again, in front of everything, at every change to the engine's code. Build and check in a copy beside it — `node scripts/beside.mjs <folder>` — and bring a finished piece over once, with `--bring` (`docs/the-check.md`). A folder with a `WORKSHOP.md` may be open beside the MY.UX that is used (`docs/the-home.md`).
- **Commit messages say what changed and why**, in plain words.
