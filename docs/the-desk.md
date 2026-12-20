# The Desk

**The brains — folders of notes — read and written.** A built-in part of the AI workbench, in `src/parts/desk/`. Its card names `notes`: it gets the brains, the notes and the watch, and nothing else. It takes everything from `@myux/kit`, as any part does.

## What it does

- **The spine:** every brain a coloured spine down the side's edge — its name, and how many notes it holds; one press opens it, and the note open stays open. **Each brain has its own colour,** found from its name on the same ladder as the palettes (`colourOfName` in `src/kit/ladder.ts`): the same on every computer, white writing reading on it, kept away from the colours that mean something. Above the brains, **the ring** shows or folds what is always read; below them, **+** makes a brain, in a small card beside it — `brains/` starts empty, and while it is, the side asks for the first brain's name itself. A name no system can hold is refused, and said. At the spine's foot, the fold.
- **The brain's column,** beside the spine: the brain's name in its colour, with **a new note** and **a new folder** — each opens a field at the top, Enter makes it, Esc lets it go; search; *Always read*; the tree.
- **The tree of the brain:** folders first, then notes, A to Z, numbers in their order. It follows the disk: a note made by an AI or by git appears by itself.
  - **Folders open and close** with a press; which are open is kept on this computer, for each brain. They start closed; the open note's folders open with it.
  - **A new note or folder** at the brain's top, from the signs beside its name; **in a folder**, from that folder's actions. A new note opens at once.
  - **Each row's actions** — right-click, or its ⋯: *New note here* and *New folder here* for a folder; *Rename*; *Move to bin*. **F2** renames the row that has the keys.
  - **Renaming** happens in place: Enter or leaving the field keeps the name, Esc lets it go.
  - **Moving:** drag a note or folder onto a folder — into it; onto a note — into that note's folder; onto the tree's empty part — to the brain's top.
  - **Every link that led to what was renamed or moved is written anew** — see *Links between notes* — and the Desk says how many: *Renamed. 1 link in 1 note written anew.*
  - **Move to bin** asks first, saying what it would leave pointing nowhere — *1 note points to it.* — or how many notes a folder holds. It goes to the system's bin, where it can be taken back.
  - **A dot** — blue — marks a note changed outside MY.UX since it was last looked at here: by an AI, git, another editor. A note made after the Desk first opened on this computer counts. A closed folder carries the dot of a note inside it. Opening the note clears it. What was looked at when is kept on this computer — it is how this computer shows things, not knowledge.
  - **While typing is unsaved,** the tree changes nothing: *Save first.*
- **Write and save** — the button, or ⌘S on a Mac and Ctrl+S elsewhere. *Not saved* or *Saved* beside it; the line the cursor is on and the note's words beside that.
- **Live or Source,** one press apart, kept on this computer:
  - **Live** — the note as it reads: headings, bold, quotes, bullets and links as what they are. Their marks — `#`, `**`, `>`, `[ ](…)`, `[[ ]]` — are hidden on every line but the one being written, where they stand; away from the editor, every line reads clean.
  - **Source** — every mark as written, in the code face, still coloured: headings large, links blue, marks faint.
  - Neither ever changes the file: an AI and git write the same notes, and an editor that rewrote their marks would leave noise in every change.
- **The toolbar over the note:** headings one to four; bold (⌘B / Ctrl+B), cursive (⌘I / Ctrl+I), struck through, code; a quote, a list, a numbered list, a rule across the page. Each writes the markdown itself, on every line or selection chosen; **a second press takes it off,** and a heading or a list replaces one already there. Then the text's size, **A−** and **A+**, 13 to 22 points;. The buttons go in groups, and a group moves to the next line whole when the note is narrow.
- **The page,** beside Live or Source, as three swatches: *Window* — as the window is, half light and half dark; *Paper* — the look's own light; *Night* — its own dark, whatever the window is in. Each names itself under the pointer.
- **Both sides fold,** for the note alone: the chevron at the spine's foot and at the links' top, or ⌘[ and ⌘] (Ctrl elsewhere). **Folded, the brain's side is its spine,** every brain still one press away — a press opens the side again on that brain; the links fold to a slim strip. ⌘K opens the brain's side if it is folded.
- **Kept on this computer:** Live or Source, the size, the page, the sides folded, *Always read* shown or folded — how this computer shows the notes, not knowledge.
- **Search,** from anywhere on the Desk — ⌘K on a Mac, Ctrl+K elsewhere: every brain, a note's name first, then the lines that hold the words, three a note at most. A finding opens its note at its line, in its brain. Esc ends it.
- **A change from outside:**
  - **nothing typed** — taken in by itself;
  - **typing unsaved** — it waits: *Changed on disk.* **Load the file**, or **Keep mine** — saved over what is now on disk;
  - **the note gone** — *Gone from disk.* **Keep mine** makes it again.
- **Another note, or another brain, while typing is unsaved:** *Save first.*
- **Its tile, the width of the deck:** its notes and the brains they are in, each with its note changed last; **what changed outside since you looked**, the one bright tile; the foundation; how many notes changed on each of the last seven days; *Open the Desk*. *No brain yet.* when there is none. **Its tab's count:** its notes.
- **In the look:** three cards straight under the bar — no heading above them, the bar already says where you are: the spine and the brain's column; the note's name, its path, the page and Live or Source on one line, the toolbar, the editor, *Save* with its keys; the note's links.

**Its own save is no change from outside:** when the disk holds what the screen holds, the Desk takes the new fingerprint and says nothing.

## The foundation

**What an AI reads before anything,** pinned above the brain, in the order it is read, marked *always read*.

- **The roots, at the home's top:** `CLAUDE.md` and `CLAUDE.local.md`, which Claude Code loads by itself, and `AGENTS.md`, which every AI reads — Claude Code too, but only where there is no CLAUDE.md. **The rules live in AGENTS.md; CLAUDE.md is one line, `@AGENTS.md`,** which brings them to Claude: one text, every AI.
- **What they bring in:** every `@path` in them, followed four deep, as Claude Code follows it — each file beneath the one that brings it in, with *brought in by …* and its words. One that is missing says *not there*; one outside the home — `~/.claude/…` — says *outside the home* and is never opened.
- **A new home gets both,** AGENTS.md beginning with how the home is laid out and how a link is written. **A home without them is offered them** — *Make AGENTS.md and CLAUDE.md* — and nothing is ever written over.
- **Opened like any note,** in the editor. **In the foundation an `@` line is a link** — dotted in the live view, followed with ⌘/Ctrl-click, listed as *import* in the links panel, counted in *Pointed to by*, and **mended when what it brings in is renamed or moved**, so a rules note never drops out of what is always read. Anywhere else, `@` is only a word.
- **Not shown yet:** `.claude/CLAUDE.md` and `.claude/rules/` — Claude Code reads both, but they lie in a hidden folder the guards refuse; 6b opens `.claude/skills/` alone.

**Code:** `Foundation.tsx`; the engine's `src/main/foundation.ts`; imports read and mended in `src/shared/links.ts`.

## Links between notes

**MY.UX writes a link as a path, and reads names too.**

- **Typing `[[`** offers every note of the home, its folder beside it. The one picked is written as a markdown link with the path from this note: `[colours](Ideas/colours.md)`, `[plan](../plan.md)`, a space as `%20`. **Why a path:** GitHub shows it as a link, and an AI reading the note can open the file it names — a name alone, an AI has to search for.
- **A name in double brackets, `[[colours]]`,** the short way many note programs write a link, is read too: the note of that name in the same folder first, then in the same brain, then anywhere. `[[colours|the colours]]` shows *the colours*.
- **Not links between notes:** the web (`https:`, `mailto:`), an anchor alone (`#top`), a picture (`![…](…)`), anything inside code.
- **⌘-click on a Mac, Ctrl-click elsewhere,** follows a link — to a note in another brain too.
- **A link that leads nowhere** shows red and dashed, and *not there* in the links panel.
- **A rename or a move mends links,** in every brain: a path is written from where each note stands now, keeping its `#anchor`, and its shown words become the new name when they were the old one; a name link gets the new name, with as many of its folders as it needs to lead there alone. A moved note's own paths are written from its new place. **Only what no longer leads where it led is written;** a link that led nowhere is left. A note changed by someone else during the move keeps their version.
- **The links panel:** *From here* — each link of the note, as it is written, with its line; *Pointed to by* — every note of the home that links here, by path or by name, with its line. Either opens the note.

One reader of links serves the engine and the window alike: `src/shared/links.ts`, given to parts through `@myux/kit`.

**Code:** `DeskPage.tsx` — the page; `Spine.tsx` — the spine and a new brain; `Foundation.tsx` — the foundation; `Tree.tsx` — the tree, its actions and dragging; `editor/Editor.tsx` — the editor, CodeMirror, with the picker and following; `editor/live.ts` — the live view; `editor/Toolbar.tsx` — the toolbar; `editor/format.ts` — the marks it puts on and takes off; `LinksPanel.tsx`; `Tile.tsx`; `words.ts` — what it says when the core refuses something; `index.tsx` — what it gives the core; `package.json` — its card.

## Not yet

- **Step 6, after 6a:** skills (6b), the reading record and the brain drawn — with the panel beside a note saying how an AI reads it (6c), the logs (6d).

## How it is checked

`tests/window/desk.spec.ts`, pressed like a hand, in six runs.

- **The Desk:** the tile says *No brain yet.*; a brain made; a name no system can hold refused and said; a note made, written, saved with ⌘S / Ctrl+S, on disk; changed from outside and taken in; changed with typing unsaved — *Load the file*; again — *Keep mine*, mine on disk; a note made from outside appears in the tree, and the tile counts it.
- **Links:** a note with a path link, a name link, bullets and bold, opened: in Live no mark shows, two links, both there, two bullets; *From here* lists both, *Pointed to by* the note linking back. Source shows every mark. `[[col` offers *colours*; Enter writes `[colours](Ideas/colours.md)`; `[[nowhere]]` is listed *not there*, and saved as written. Back in Live, the link to nowhere is red; ⌘/Ctrl-click on *the colours* opens it. ⌘K / Ctrl+K puts the keys in search; *decided* finds its line and opens it; Esc brings the tree back; *today* finds the note's name first.
- **The tree:** folders start closed and open with a press; *today* renamed *day* from its actions — the name link follows, and the Desk says so; *colours* renamed *palette* with F2 — the path and its words follow; *palette* dragged onto *plan* goes to the top — the links both ways written from where they stand; *day* dragged onto *Ideas* goes in — nothing written, since its name still leads; a folder made, a note made in it from its actions and opened; a rename with typing unsaved says *Save first.*; *Move to bin* asks, saying one note points to it, and hands it to a scratch bin — never the computer's; a note changed from outside carries the dot, its closed folder too, and opening it clears it. The actions open at the pointer.
- **The foundation:** a new home has AGENTS.md and CLAUDE.md, listed in order, *always read*; a rules note brought in from outside appears beneath AGENTS.md; AGENTS.md opened, its import listed and followed with ⌘/Ctrl-click, the rules note pointed to by it; the rules note renamed in the tree — the `@` line rewritten, the foundation following; an import to nowhere says *not there*, one to `~/.claude/` *outside the home*; both removed, *Make AGENTS.md and CLAUDE.md* makes them again.
- **The toolbar and the sides,** in a dark window: bold put on and taken off by the same button; a heading two replaced by a heading one, and taken off; a list replaced by a numbered list; ⌘I / Ctrl+I; two steps larger, 17 points; the page as paper — the palette's light card under the note; the brain's side folded with ⌘[ / Ctrl+[, the links' with its button — the note wider by more than 400 points; closed and opened again, both still folded, the size and the page as they were; ⌘K / Ctrl+K opens the brain's side with the keys in its search.
- **The spine,** in a dark window: the first brain named in the side itself, the next from the **+** beside the spine; each brain in its own colour — the one the kit finds from its name — with its count of notes; another brain opened with one press, the note staying open; *Always read* folded by the ring and shown by its own line; the side folded to its spine, and a brain pressed on it opening the side again.
- **Pictures** of the live view, the picker, a folder's actions, and the foundation, kept with the run's results.

`tests/unit/links.test.ts` — the reader of links: paths and names read, the web and code left out, where each leads, the path written, links mended after a move. `tests/unit/moves.test.ts` — renaming and moving notes and folders with their links mended, what is refused, folders made, the bin. `tests/unit/foundation.test.ts` — a foundation made and never written over; read in order, four deep, missing and outside named; the top's notes among every note; a rules note renamed, its import following. `tests/unit/notes.test.ts` — every note of the home, search, and what points where.
