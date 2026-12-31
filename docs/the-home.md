# The home folder

**One folder holds everything a person makes in MY.UX, in the open**: nothing hidden, nothing scattered. Backing up is copying one folder.

```
Your home/
  AGENTS.md     my rules for any AI working here — the foundation (docs/the-desk.md)
  CLAUDE.md     one line, @AGENTS.md: Claude Code reads CLAUDE.md by itself
  brains/       folders of notes — a brain each; a brain may be a git repository of its own
  parts/        each part's own data, in a folder of that part
  look/         the pictures chosen to lie behind the frame (docs/the-look.md); in profile/ the person's own (docs/the-bar.md)
  github/       the repositories from GitHub, each with a git of its own — with the module GitHub (docs/the-github.md)
  skills/       the person's own skills, a folder for each — with the module Toolbox (docs/the-toolbox.md)
  borrowed/     skills and plugins of others, from GitHub, held as they were taken — made with the first one (docs/the-toolbox.md)
  my.ux.json    marks the folder as a home, and holds the person's choices:
                { "format": 1, "off": [the parts switched off], "added": [the modules added], "look": { "palette": "iris", "mode": "system", "picture": null, "soft": 0.25, "quiet": 0.45 }, "profile": "look/profile/Me.jpg", "ai": { "correct": "claude-haiku-5-5" }, "colours": { "brains/Garden/Plan.md": { "background": "blue", "text": "red" } }, "order": { "brains/Garden": ["Plan.md", "Beds", "Tools"] }, "deck": [{ "part": "desk", "size": "l" }, { "part": "desk", "of": "Garden", "size": "s" }] }
```

**`my.ux.json` is written one change at a time,** in the order the changes were asked, each swapped in whole: ten quick choices on the look keep the last one, on every system. *(A window check on Windows found the earlier one landing last.)* **Written by somebody else, it is taken in by itself:** what was chosen on another computer shows as soon as git has brought it, and the next choice builds on that. While the person is choosing, it waits.

**When it cannot be read** — cut short, or with a conflict of git's in it — it is never taken for a home that is gone, and never written over. If MY.UX is open at that moment, notes are still read and saved, and only the choices wait. If it is started then, its first page says so and where the file is, and the home opens by itself once the file can be read.

**This computer remembers where the home is** — `computer.json` in the program's own place (Electron's `userData`) — **what MY.UX wrote by itself and nobody has accepted yet,** `written.json` beside it, **MY.UX's own files as they were last seen,** `own-seen.json`; **each note as it was last seen,** a copy of it in `last-seen/` (`docs/the-desk.md`); **in which skills of others nothing was new,** `news.json` (`docs/the-toolbox.md`); **the keys for AIs, locked by the system,** `keys.json` (`docs/the-ai.md`); **how the window stood when MY.UX last closed,** `again.json` (`docs/the-check.md`); and, in the window's own store, **how this computer shows things and what was typed and not saved** (`docs/the-desk.md`, `docs/the-logs.md`). Everything else is in the home. **Code:** `src/main/home/home.ts`; the window's side, `src/renderer/src/FirstRun.tsx` and `Shell.tsx`.

## The workshop, beside the MY.UX that is used

**A folder of MY.UX's code that holds a `WORKSHOP.md` is a workshop** (`src/main/itself/workshop.ts`): a MY.UX that is worked on, open at the same time as the one that is used. The file is the sign; what it says is for people. Started from there, MY.UX

- **keeps what belongs to this computer in a place of its own,** `MY.UX Workshop` beside `MY.UX`. The one copy allowed at a time goes by that place, so each counts for itself; without it the second start makes way for the first. An empty `MY.UX` may stand there too: Electron makes it at every start, before a line of ours is read;
- **is served at port 4761** with `npm run dev`, not 4760 (`electron.vite.config.ts`);
- **says so:** *Workshop* in its bar and in the window's title, its mark drawn as a line, a *W* on its sign in a Mac's Dock.

**Both may be open on the same home.** Notes are safe, as with any other program that writes them; of two choices changed in the same instant one is lost (`my.ux.json` is written whole). A start that is told its place, `--user-data-dir`, as every check's is, is no workshop, so the checks and the README's pictures are the same from both.

## The first run

It asks one thing: where your work lives.

- **Make a new home** — the system's own save window: the person chooses the place and types the name, *MY.UX* in Documents suggested. MY.UX makes the folder, `brains/`, `parts/`, `my.ux.json`, and the foundation: `AGENTS.md` and `CLAUDE.md`. **A folder that holds other things is never written into**: it is refused, and said so.
- **Open a home** — a folder that holds `my.ux.json`. One without it is refused (*not a home*); one made by a newer MY.UX too (*newer*), so an old program never damages what a new one wrote. One whose file cannot be read is refused too (*unreadable*).

**What the computer refuses is said** — a full disk, no right to write there — and what was begun of a new home is taken away again, so the next try finds the folder empty.

**When the home is gone** — moved, deleted, a drive unplugged — the first run comes back and says where it was. **A home copied without its empty folders** — git keeps none — gets `brains/` and `parts/` back when it is opened.

**One home at a time.** The window's title names it: *MY.UX — Mine*.

**The home's name, at the bar's end, has a menu** (`src/renderer/src/menus/HomeMenu.tsx`): where the home lies — from `~` on, where that stands for something (`src/main/disk/shown.ts`) — and **Disconnect this home**. It asks once, and *Keep* has the keys. **Disconnected, MY.UX stands at its first run again,** as for someone new: a new home made, or one opened. This computer forgets where the home is and nothing else: the folder and every file stay; words typed and not saved, and how the Desk was left, are there again when that home is opened; a key for an AI belongs to the computer and has its own × under *API*. What is on its way into the home is ended as when MY.UX is closed, and the window is loaded anew, so nothing of one home is left in it for the next.

**Not yet:** git — a home works without it, and may be a repository of its own already. Where it is, the module GitHub writes one line into its `.gitignore`, so that `github/` stays out.

## How it is checked

`tests/window/order.spec.ts`: the home disconnected — asked first, *Keep* pressed and nothing changed; then the first run, the title without a home, every file as it was, no question about notes answered; opened again, with the unsaved words. `tests/unit/shown.test.ts`: where a home lies, as it is shown.

`tests/window/workshop.spec.ts`: the workshop and MY.UX started as a person starts them, both open on one home, each with its own place, told apart. The computer's place for programs is a scratch folder there, set before a line of MY.UX is read.

`tests/unit/home.test.ts`: `my.ux.json` with a conflict, cut short, with the mark some editors put first; a home the computer refuses, and the folder empty after it.

`tests/window/look.spec.ts`: a look chosen on another computer, taken in, and the next choice built on it.

`tests/window/home.spec.ts`: a home whose `my.ux.json` holds a conflict, said, and open again once it is mended. The first run pressed like a hand, the system's windows answered by the check (`tests/window/launch.ts`) — a home made, its three pieces on disk, the computer's note of it; started again and found; moved, copied without its folders, said missing with its old place, opened again and furnished; a folder that is not a home refused; a folder full of someone's things refused and left untouched.
