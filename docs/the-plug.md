# The plug, the shell and the kit

**How a part joins MY.UX, and where it is shown.** A part is a folder with a card; the core reads the card, checks it, hands the part only what the card names, and shows it — a tile on the dashboard, its pages from the rail. **Plug 1** is the plug this MY.UX offers.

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
| `plug` | the plug it was made for. Another plug: listed on the parts page with why, never loaded |
| `needs` | what it asks the core for. Now only `notes`: the brains, the notes, the watch |
| `runs` | where it runs: `desktop`, `web` |

**What it gives** — `definePart({ Tile, pages, Badge, wide, icon })`: a tile for the deck; its pages, the first of which opens from its tab; if it has one, a short count for its tab; `wide` when its tile takes the deck's whole width; and `icon`, its sign on the bar — without one, the bar shows its first letter in a ring.

**A part imports nothing of the core but `@myux/kit`** — so the way parts join can change later without a part being rewritten.

## The kit

`src/kit/` — `@myux/kit`:

- **`usePart()`** — what the core handed the part: its card, the home's name, `notes` only when the card names it, `open(page)`, `leave()`.
- **`useShortcut("mod+s", run)`** — **one owner for each key press**: ⌘ on a Mac, Ctrl elsewhere; the kit listens once for all. **`shortcutLabel`** writes it for the system: *⌘S*, *Ctrl+S*.
- **The pieces** — `Button`, `Field`, `TextArea` and the rest, in `docs/the-look.md`; every part takes the look through them at once.
- **Links between notes** — `linksIn`, `resolve`, `relativeLink`, `nameOf`: the one reader of links the engine uses too (`docs/the-desk.md`).

## The core's side

`src/renderer/src/plug/` and `Workbench.tsx`:

- **The parts list** — `@myux/parts`: MY.UX's own, `src/parts/index.ts`; in a check build (`npm run build:check`), those and the examples in `tests/parts/`.
- **Every card read and checked** (`cards.ts`): whole, its id well formed and unique, its plug this one, its needs and places known — or the part is listed with why, and not loaded.
- **A part that breaks is held in its frame** (`PartFrame.tsx`): *Desk stopped:* and what broke, and *Switch it off*. Everything else runs on.

## The shell

- **The top bar:** a tab for the deck, one for every part that is on — its count beside it, if it gives one — and one for the parts page; the time. A count that breaks shows nothing.
- **The deck:** a tile for every part that is on, each in a panel labelled with the part's name.
- **The parts page:** every part, its version, what it needs, where it runs, and its switch. **What is switched off is written into `my.ux.json`** (`"off": [...]`), so it travels with the home; a part not named there is on. The switch moves at once; what the engine wrote then stands.

**Not yet:** the command bar; parts' settings and commands; engine halves; parts outside MY.UX.

## How it is checked

`tests/window/plug.spec.ts`, on a check build with three examples — one that fits and needs nothing, one whose tile throws, one made for plug 0:

- the Desk's and the example's tiles shown; the broken one held — *Breaks stopped: broken on purpose*; the one for plug 0 never loaded;
- the example's page opened from the rail, and **given no notes**, since its card names none;
- the broken part switched off from its frame: gone, and `my.ux.json` reads `"off": ["breaks"]`;
- the parts page: the one for plug 0 listed with why; a switch turned off, written down, the rail without it;
- **started again, the choices stand.**

## Learned

- **The switch moves before the engine has written `my.ux.json`;** a check reads the file once it is written (`expect.poll`), never at once.
