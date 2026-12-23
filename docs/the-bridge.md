# The bridge, and notes, safely

**The bridge is the one list of requests the window may make** (`src/shared/bridge.ts`). The window is given that list and nothing else — `window.myux`, put there by the preload (`src/preload/index.ts`). The engine answers it (`src/main/bridge.ts`); a web version later answers the same list, and the window does not change.

| Request | What it does |
|---|---|
| `home.current()` | where this computer's home stands: none, missing, or ready |
| `home.make()`, `home.open()` | the first run's two buttons (`docs/the-home.md`) |
| `brains.list()` | the brains of the home, A to Z |
| `brains.make(name)` | a new, empty brain — never over one that exists, or one differing only in capitals |
| `brains.holds(name)` | what goes along when a brain is deleted: its notes, its other files, whether it holds a git history, how many notes elsewhere point into it |
| `brains.trash(name)` | a brain, its whole folder, into the system's bin — a real folder right under `brains/`, never `brains/` itself, never a shortcut |
| `notes.list(brain)` | every note and folder in one brain; a note with when it last changed — for showing, never for saving |
| `notes.read(path)` | a note's text, and the fingerprint it was read at |
| `notes.save(path, text, basedOn, why)` | saves a note over the fingerprint it was read at; `null` for a new note. **`why` — a few words — is given when it is not the person who writes,** and marks what is written until it is accepted (`docs/the-desk.md`) |
| `notes.written()` | every file with such marks that is there: each place, with what stood there before and why |
| `notes.accept(paths)` | takes the marks off these files; the files are not touched |
| `notes.all()` | every note of the home: those at its top — the foundation among them — then every brain's; for links, the `[[` picker and search |
| `notes.search(query)` | every brain searched: notes whose name holds the words first, then the lines that do, three a note, sixty at most; two letters at least |
| `notes.pointedFrom(path)` | every note that links to this one, by path or by name, with the line |
| `notes.makeFolder(path)` | an empty folder inside a brain |
| `notes.move(from, to)` | moves or renames a note or folder inside the brains, and mends every link that led to it; says where it stands now, how many links were written, in which notes |
| `notes.trash(path)` | a note or folder into the system's bin |
| `choices.read()`, `choices.switchPart(id, on)` | the parts switched off, kept in `my.ux.json` with everything else it holds (`docs/the-plug.md`) |
| `choices.addModule(id, added)` | a module named in `my.ux.json` as added to this home, or no more; what it writes into the home goes through `notes.save` |
| `choices.setLook(look)` | the look — a palette's name or *auto*; light, dark or as the computer; the picture behind, how soft, how quiet — kept in `my.ux.json` (`docs/the-look.md`) |
| `look.choosePicture()` | the file window, for a picture; the one chosen kept in the home's `look/` as a JPEG no wider than 2880 points; its path, or nothing when the window is closed. A file that is no picture is refused: *not-a-picture* |
| `look.picture(path)` | a picture in `look/`, as the window may show it (a `data:` address — the window loads nothing from disk itself) |
| `notes.foundation()` | the foundation in the order it is read: CLAUDE.md, CLAUDE.local.md, AGENTS.md, and every file they bring in with `@`, four deep — each with what brings it in, its words, whether it is there, and whether it lies outside the home |
| `notes.makeFoundation(why)` | AGENTS.md and CLAUDE.md, where neither is there; a CLAUDE.local.md stays as it is |
| `own.read()` | MY.UX's own README.md, AGENTS.md and CLAUDE.md, with its version, and what changed in each since it was last seen (`docs/the-desk.md`) |
| `own.seen(names)` | these of the three were seen as they stand now; nothing is written to them |
| `onChange(listener)` | every change in the brains, and to a note at the home's top, from anyone: MY.UX, an AI, git |

**Inside a brain only:** a folder is made, and a note or folder moved or binned, below `brains/<brain>/` — never `brains/` or a brain itself, which only `brains.trash` takes. A folder is never moved into itself, and no path inside the home may grow past 200 characters by a move.

**Paths are always inside the home, written with `/`** on every system: `brains/Work/today.md`. **Answers are results, not errors:** `{ ok: true, value }`, or `{ ok: false, reason }` with one of the reasons the list names — the window says each in words (`src/kit/words.ts`). **The computer's own no is one of them:** a file in use, a full disk, no right to write there.

## The guards

`src/main/guard.ts`, used by `src/main/notes.ts`. **The engine trusts nothing the window sends.**

- **Only MY.UX's own window may ask** — the main page of one of its windows, nothing embedded — and what it hands over is checked for its kind before anything else.
- **Inside the home only.** Each name of a path is checked; `..`, `.`, empty steps, a `/` at the start, and `\` are refused. **Shortcuts (symlinks) are followed:** where one leads out of the home, it is refused. A shortcut to another note of the home stays one: what it leads to is written. Hidden names (`.git`) are neither listed nor written.
- **Names every system can hold:** none of `< > : " / \ | ? *` or control characters; no name ending in a dot or a space; none of Windows' reserved names (`CON`, `PRN`, `AUX`, `NUL`, `COM1`–`9`, `LPT1`–`9`), with or without an ending; at most 255 characters. **A path inside the home is at most 200 characters**, leaving room for the home's own place under Windows' 260.
- **A new note never shares its name with a neighbour that differs only in capitals,** or only in how its letters are composed — macOS and Windows take those for one.
- **Text only:** UTF-8, no zero byte, **at most 5 MB**. The invisible mark some Windows programs put before the first letter is kept. A note is a `.md` file.
- **A save names the fingerprint it read** — SHA-256 of the note's bytes, not a time, since git and copying change times. **A note that changed since is refused, never written over:** it is looked at again right before each try to swap the new text in. Saves are done one after another, so of two based on the same fingerprint the second is refused.
- **A save is whole or nothing:** written beside the note under a hidden name, then swapped in (`src/main/swap.ts`, which `my.ux.json`, the picture behind and this computer's record use too). **On Windows a file just written may be held a moment** — by a virus scanner, the search indexer, a reader — and the swap or a move refused; it is tried again, a little later each time, for about two and a half seconds. **What this computer keeps for MY.UX** is read the same way (`src/main/kept.ts`): there and not to be read, it is never taken for empty and written over. *(GitHub's Windows check lost a picture's save to it once.)*

## The watch

`src/main/watch.ts`. **The whole home is watched, not single files** — an editor that saves by renaming a new file over the old one leaves a watch on a file looking at nothing. A change in the brains is told to every window once it has settled (120 ms), with whether the thing still exists. Hidden names — the saves' own swaps among them — are not told.

## How it is checked

- **The guards' own tests** (`tests/unit/`, Vitest; `npm test`): names, paths in every system's forms, shortcuts leading out, text, fingerprints, clashing names; listing, reading, saving, refusing. On Windows the shortcut test is skipped: making a shortcut there needs rights a plain account lacks.
- **Through the window** (`tests/window/home.spec.ts`): the brains and a brain's notes listed; a note read, saved, changed from outside — the change arriving in the window — and the old save refused with nothing written; a way out, and something that is not a path, refused; a new note made.
- **The window holds nothing but the list:** `tests/window/window.spec.ts` reads `window.myux`'s names, each of them.
