# The plug, the shell and the kit

**How a part joins MY.UX, and where it is shown.** A part is a folder with a card; the core reads the card, checks it, hands the part only what the card names, and shows it — a tile on the deck, its pages from its tab in the bar. **Plug 1** is the plug this MY.UX offers.

## A part

```
a-part/
  package.json    its version, and its card: the "myux" section
  index.tsx       what it gives: definePart({ Tile, pages })
```

**The card:**

```json
"myux": { "id": "desk", "name": "Desk", "plug": 1, "needs": ["notes"], "runs": ["desktop", "web"] }
```

| Field | What it says |
|---|---|
| `id` | its name for the core: a–z, 0–9 and `-`, unique among the parts; what `my.ux.json` records |
| `name` | its name on screen |
| `plug` | the plug it was made for. Another plug: listed on the modules page with why, never loaded |
| `needs` | what it asks the core for. `notes`: the brains, the notes, the watch, and MY.UX's own files to read. `ai`: a text corrected, or the words for a commit, by the AI the person gave a key for (`docs/the-ai.md`). `github`: the repositories, fetched by the engine (`docs/the-github.md`) |
| `runs` | where it runs: `desktop`, `web` |

**What it gives** — `definePart({ Tile, pages, Badge, wide, icon, showsNotes, forNotes, module })`: a tile for the deck; its pages, the first of which opens from its tab — **a part without pages has no tab**; if it has one, a short count for its tab; `wide` when its tile takes the deck's whole width; `icon`, its sign on the bar — without one, the bar shows its first letter in a ring; `showsNotes` when it shows a note another part asks for — the Desk does; `forNotes`, what it adds where notes are shown; and `module`, when it is off until the person adds it to their home.

**A note shown in another part** — decided for the core, since every part that reads notes may want to hand one to the part that writes them. A part whose card names `notes` is given **`showNote`** while another part that is on says `showsNotes`: `showNote.where`, that part's name, for its button's words — *Open in the Desk* — and `showNote.open(path, line)`, which opens that part's first page with the note asked for. That part reads the ask with **`useNoteAsked()`** — the path, the line, and when it was asked, so two asks for the same note are told apart — and it is held only while its page is open. The first part that is on and says `showsNotes` is the one asked; it is never offered to itself. With none on, no part is given `showNote`, and its button is not there.

**What a part adds where notes are shown** — `forNotes`, decided for the core: the logs belong in the Desk, and no part imports another. A part says which notes it shows its own way (`fits(path)`) and what that way is called, and gives the pieces: **`same(was, now)`**, whether a note renamed from outside is the one that stood there, so that the open page follows it; **`View`**, the note shown that way, beside *Live* and *Source* and shown first; **`Head`**, its name over it; **`Side`**, beside it, above its links; **`Row`**, its row in the tree; **`Block`**, above a brain's tree; **`Page`** and **`PageSide`**, a page of its own in the note's place. **The Desk keeps the note** — its text, whether it is saved, what changed on disk — so there is one Save and one guard, whichever way a note is shown: a View hands its typing back (`onText`). The shell holds every piece (`plug/added.tsx`): it stands inside the part it belongs to, so `usePart()` gives that part's context, and in the frame that holds what breaks; a name that breaks shows the note's own. The Desk reads them with **`useNotesAdded()`**.

**A module** — a part people add when they want it: `module` says what it is in one line, the name its brain is offered, its rules for an AI, the line AGENTS.md is given, a short guide, what stays when it is taken out, and draws a small picture of it. It is off until it is added; `my.ux.json` names it in `"added"`. **Its rules and its line speak as the person** — "I" the person, "you" the AI — for they stand in the person's files. Taken out, its line is found by the rules it brings in, whatever its words are by then.

**A module of the other kind needs a room in the home which only the core makes** — `room: "github"` in place of a brain and its rules (`docs/the-github.md`). It names the room, no path: what is written is known to the engine alone. A module with nothing to use yet gives an empty guide, and *How it works* is not there.

**What goes where, decided:** a file you open belongs in the Desk; a tab is for what is not a file.

**A part imports nothing of the core but `@myux/kit`** — so the way parts join can change later without a part being rewritten.

## The kit

`src/kit/` — `@myux/kit`:

- **`notes.save(path, text, basedOn, why)`** — a part that writes into a file what the person did not type says why, in a few words: it is then marked until the person accepts it.
- **`usePart()`** — what the core handed the part: its card, the home's name and a key that tells it from another of the same name — for what a part keeps on this computer — `notes`, `ai` and `github` only when the card names them, `open(page)`, `leave()`, `showNote` when a part that shows notes is on, and `modules()`, the way to the modules page, while there are modules.
- **`useNoteAsked()`** — in the part that shows notes: the note another part asked it to show. **`useNotesAdded()`** — there too: what the other parts add.
- **`useNewest()`** — of several answers on their way, only the one asked for last.
- **`useCopied()`** — puts words on the clipboard, and says for a moment whether they are there.
- **`piecesBetween(first, second)`** — two texts, word by word: what stands, what changed.
- **`useModel("correct")`** — the model a use of the AI asks now, or none.
- **`useColoured()`** — the colours a person gave files and folders, for any list that names one: `<button {...coloured(path, open)}>`, and the row shows them and answers a right-click on the Desk. **`useColours()`** — what was given, and the way to give it. Both only in a part whose card names `notes`.
- **`REFUSED`**, **`AI_REFUSED`**, **`GITHUB_REFUSED`** — what each refusal of the core, of an AI, and of a repository that did not come, means in plain words: said the same way by the shell and every part.
- **`useShortcut("mod+s", run)`** — **one owner for each key press**: ⌘ on a Mac, Ctrl elsewhere; the kit listens once for all. **`shortcutLabel`** writes it for the system: *⌘S*, *Ctrl+S*.
- **The pieces** — `Button`, `Field`, `TextArea` and the rest, in `docs/the-look.md`; every part takes the look through them at once.
- **`markdown(text)`** — a markdown text drawn as the page's own elements, never as HTML, in a place of the class `mx-md`; **`markdownWords(text)`** takes a README's HTML and pictures out first.
- **Links between notes** — `linksIn`, `resolve`, `relativeLink`, `nameOf`: the one reader of links the engine uses too (`docs/the-desk.md`).

## The core's side

`src/renderer/src/plug/` and `Workbench.tsx`:

- **The parts list** — `@myux/parts`: MY.UX's own, `src/parts/index.ts`; in a check build (`npm run build:check`), those and the examples in `tests/parts/`.
- **Every card read and checked** (`cards.ts`): whole, its id well formed and unique, its plug this one, its needs and places known — or the part is listed with why, and not loaded.
- **A part that breaks is held in its frame** (`PartFrame.tsx`): *Desk stopped:* and what broke, and *Switch it off*. Everything else runs on.

## The shell

- **The top bar:** a tab for the deck, one for every part that is on and has pages — its count beside it, if it gives one — and one for the modules page, with how many are on; the time; the API (`docs/the-ai.md`); the look. A count that breaks shows nothing.
- **The deck:** a tile for every part that is on, each in a panel labelled with the part's name.
- **The modules page** (`Modules.tsx`): one list — *Built in*, *For the Desk*, *With its own tab*, and what does not fit, with why — and beside it the one chosen: at first a module not added yet, or the one that led there. **There is no second list anywhere:** what MY.UX holds and what it offers stand together.
  - **A part built in:** what it is, its version, what it needs, where it runs, and its switch. **What is switched off is written into `my.ux.json`** (`"off": [...]`), so it travels with the home; a part not named there is on. The switch moves at once; what the engine wrote then stands.
  - **A module:** what it is, a picture, *How it works* in steps, and **what it adds to the home, shown before anything is written**: a brain, whose name the person chooses; its rules, a note at that brain's top; one line in AGENTS.md that brings the rules to an AI. **+ Add to home** writes exactly that (`adding.ts`) — a brain that holds the rules already is taken as it is, and says *there already*; where there is only CLAUDE.md the line goes there; where there is no foundation it is made first. Then *Open in the Desk* leads to its brain. **What it wrote is marked** — the rules as *new*, the line where it stands — until the person accepts it (`docs/the-desk.md`).
  - **Take it out** takes the line out of AGENTS.md and the module from `"added"`. **No note is touched:** the brain and all in it stay. When its brain is deleted in the Desk, the module is offered anew, and the line that led to it makes way for the next.
  - **A module with a room:** the same page, its room shown piece by piece with where each lies. **+ Add to home** has the engine make what is missing; *Open* leads to its tab. A piece gone since is said, *not there*, and *Add what is missing* makes it again. The line in `AGENTS.md` is marked as any other; the rest are no notes. All of it stands on the page before the press, and stays when the module is taken out.
- **The way there from the Desk:** under a new brain's name, *Or add one from Modules*.

**Not yet:** the command bar; parts' settings and commands; engine halves; parts outside MY.UX.

## How it is checked

`tests/window/plug.spec.ts`, on a check build with three examples — one that fits and needs nothing, one whose tile throws, one made for plug 0:

- the Desk's and the example's tiles shown; the broken one held — *Breaks stopped: broken on purpose*; the one for plug 0 never loaded;
- the example's page opened from its tab, and **given no notes**, since its card names none;
- the broken part switched off from its frame: gone, and `my.ux.json` reads `"off": ["breaks"]`;
- the modules page: the one for plug 0 listed with why; a switch turned off, written down, its tab gone;
- **started again, the choices stand.**

A module read about, added and taken out: `tests/window/logs.spec.ts` (`docs/the-logs.md`); one with a room, `tests/window/github.spec.ts` (`docs/the-github.md`). `tests/unit/lines.test.ts` — the line put into a file once, before its first section, never into a code block, and taken out without a trace, with a heading it leaves empty, Windows' line ends too; a file asked for no more, its line whole or only its import.

## Learned

- **The switch moves before the engine has written `my.ux.json`;** a check reads the file once it is written (`expect.poll`), never at once.
