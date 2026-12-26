# The home folder

**One folder holds everything a person makes in MY.UX, in the open** — take A of three, *one house*: nothing hidden, nothing scattered. Backing up is copying one folder.

```
Your home/
  AGENTS.md     my rules for any AI working here — the foundation (docs/the-desk.md)
  CLAUDE.md     one line, @AGENTS.md: Claude Code reads CLAUDE.md by itself
  brains/       folders of notes — a brain each; a brain may be a git repository of its own
  parts/        each part's own data, in a folder of that part
  look/         the pictures chosen to lie behind the frame (docs/the-look.md)
  github/       the repositories from GitHub, each with a git of its own — with the module GitHub (docs/the-github.md)
  my.ux.json    marks the folder as a home, and holds the person's choices:
                { "format": 1, "off": [the parts switched off], "added": [the modules added], "look": { "palette": "iris", "mode": "system", "picture": null, "soft": 0.25, "quiet": 0.45 }, "ai": { "correct": "claude-haiku-5-5" }, "colours": { "brains/Garden/Plan.md": { "background": "blue", "text": "red" } } }
```

**`my.ux.json` is written one change at a time,** in the order the changes were asked, each swapped in whole: ten quick choices on the look keep the last one, on every system. *(A window check on Windows found the earlier one landing last.)*

**This computer remembers where the home is** — `computer.json` in the program's own place (Electron's `userData`) — **what MY.UX wrote by itself and nobody has accepted yet,** `written.json` beside it, **MY.UX's own files as they were last seen,** `own-seen.json`; **the keys for AIs, locked by the system,** `keys.json` (`docs/the-ai.md`); and, in the window's own store, **how this computer shows things and what was typed and not saved** (`docs/the-desk.md`, `docs/the-logs.md`). Everything else is in the home. **Code:** `src/main/home.ts`; the window's side, `src/renderer/src/FirstRun.tsx` and `Shell.tsx`.

## The first run

It asks one thing: where your work lives.

- **Make a new home** — the system's own save window: the person chooses the place and types the name, *MY.UX* in Documents suggested. MY.UX makes the folder, `brains/`, `parts/`, `my.ux.json`, and the foundation: `AGENTS.md` and `CLAUDE.md`. **A folder that holds other things is never written into**: it is refused, and said so.
- **Open a home** — a folder that holds `my.ux.json`. One without it is refused (*not a home*); one made by a newer MY.UX too (*newer*), so an old program never damages what a new one wrote.

**When the home is gone** — moved, deleted, a drive unplugged — the first run comes back and says where it was. **A home copied without its empty folders** — git keeps none — gets `brains/` and `parts/` back when it is opened.

**One home at a time.** Opening another one switches to it. The window's title names the home: *MY.UX — Mine*.

**Not yet:** git — a home works without it, and may be a repository of its own already. Where it is, the module GitHub writes one line into its `.gitignore`, so that `github/` stays out.

## How it is checked

`tests/window/home.spec.ts`: the first run pressed like a hand, the system's windows answered by the check (`tests/window/launch.ts`) — a home made, its three pieces on disk, the computer's note of it; started again and found; moved, copied without its folders, said missing with its old place, opened again and furnished; a folder that is not a home refused; a folder full of someone's things refused and left untouched.
