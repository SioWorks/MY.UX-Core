# The code — what lies where

A map, for whoever opens the code: a person, or an AI working with them. **Every file says at its top what it is, in a few lines; every piece has its note in `docs/`.** This page only says where to look.

## The four rooms

| Folder | What it is |
|---|---|
| `src/main/` | **the engine**: the only code that touches the computer — files, git, the keys, the internet |
| `src/preload/` | the door between the two: it hands the window the bridge's list, and nothing else |
| `src/renderer/src/` | **the shell**: the window's frame — the first run, the bar and its menus, the deck, the modules page |
| `src/parts/` | **the parts**: the Desk, the logs, GitHub, the toolbox, a folder for each. A part takes from `@myux/kit` and from nothing else |

And two that belong to more than one: `src/shared/` — what the engine and the window both know, plain rules and types without a screen or a disk — and `src/kit/` — everything a part may use: the look's pieces, the keys, the plug (`docs/the-plug.md`, `docs/the-look.md`).

## The engine, `src/main/`

`index.ts` opens the window. The rest lies in folders, each for one subject:

| Folder | What it knows |
|---|---|
| `bridge/` | every request the window may make, answered: a file for each subject — `home.ts`, `notes.ts`, `github.ts`, `skills.ts`, `ai.ts`, `itself.ts`. `answers.ts` is what all of them go through: who asks, and how a no is told |
| `disk/` | what every file passes: the guards, a save that is whole or nothing, a folder that is still on its way |
| `home/` | the home folder, the person's choices in it, their pictures |
| `notes/` | the brains: read, saved, moved, searched, watched; the foundation; what MY.UX wrote by itself, how each note was last seen, and how long each is |
| `github/` | the repositories: fetched, committed, pushed, checked, released, and what GitHub knows of them |
| `ai/` | the person's own AIs: the keys' safe, and each question that is asked |
| `skills/` | the person's own skills, read, made and switched on; what lies on the computer for Claude, and what is in it; what is taken from GitHub, found, looked at, held, and what is new in it; what lies loose, and what becomes one's own |
| `programs/` | the programs of the person's own that are asked: git, gh, and Claude's own |
| `itself/` | MY.UX itself: a newer version, the workshop, started again while it is worked on |

**Which may lean on which:** `disk/` and `programs/` on nothing here; `notes/` and `ai/` on `disk/`; `home/` on `notes/`, for a new home is given its foundation; `github/` and `itself/` on those before them; `skills/` on `disk/`, `programs/`, `notes/` and `github/`; `bridge/` on all, and nothing on `bridge/`.

## The shell, `src/renderer/src/`

`Shell.tsx` asks whether there is a home: without one, `FirstRun.tsx`; with one, the workbench.

| Folder | What it holds |
|---|---|
| `workbench/` | `Workbench.tsx` — where one is: the deck, a part's page, the modules; `Bar.tsx` — what stands in the bar. Beside them what they know, each in a file: the choices, the look, the AIs' keys, the parts that are on, a newer version |
| `deck/` | the deck: its pieces, the tray they come out of, the hand that carries them (`docs/the-deck.md`) |
| `bar/` | the bar as it is drawn and moved: its frame, its outline, the pointer over it |
| `menus/` | what each place of the bar opens |
| `modules/` | the modules page, and what adding one writes |
| `plug/` | a part's card read, and a part that breaks held in its frame |

## The Desk, `src/parts/desk/`

The largest part. `DeskPage.tsx` puts it together; what it knows lies in files that begin with *use*: `useBrains.ts` — the brains and the tree; `useOpenNote.ts` — the note that is open, read, saved and followed on disk; `useShownAs.ts` — how it is shown on this computer. What it draws: `Spine.tsx`, `BrainHead.tsx`, `Foundation.tsx`, `Found.tsx`, `Tree.tsx`, `NoteCard.tsx`, `LinksPanel.tsx`; and on the deck `Tile.tsx` with its `Dial.tsx`. The editor has a folder of its own, `editor/`.

## The way of one request

A note is saved. Everything goes this way, and there is no other:

1. **The part** calls `notes.save(…)`, which it was handed by the kit because its card names `notes`.
2. **The bridge's list,** `src/shared/bridge.ts`, says that this request exists, and what goes in and comes back. `src/preload/index.ts` carries it across.
3. **The engine's bridge,** `src/main/bridge/notes.ts`, looks at who asks and at what was handed over.
4. **The guards,** `src/main/disk/guard.ts`, see that the path lies inside the home; `src/main/notes/notes.ts` that the file still says what the person read; `src/main/disk/swap.ts` puts the new one in its place, whole.
5. **The answer** goes back the same way: done, or why not, in one word that `src/kit/words.ts` turns into a sentence.

**A new request** is a line in each of these places: the list, the preload, the engine's file of its subject, its name in the list in `tests/window/window.spec.ts` — and its row in `docs/the-bridge.md`.

## Beside the code

`palettes/` — the colours, one file for each palette. `tests/unit/` — the rules, checked without a window; `tests/window/` — the real window, pressed like a hand; `tests/parts/` — small parts made only to be checked with; `tests/github/`, `tests/skills/` — a made-up GitHub, and a made-up computer with Claude on it (`docs/the-check.md`). `scripts/` — the starter, a copy to work in, the notices of the libraries used.

## How it is checked

`tests/unit/map.test.ts`: every file and folder a note names is there, so a note that a change left behind is found; and the engine's folders lean on each other only as this page says.
