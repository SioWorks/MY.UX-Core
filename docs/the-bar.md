# The bar

**One frame across the top of the window**: the person's own picture, MY.UX's name, the places, the time, the API, the look, the home. A menu is not a card beside it: the frame itself comes down where the pointer rests, and glides on to the next place.

## What stands in it

- **Your picture,** at its beginning, larger than the bar. Pressed, its menu offers *Choose a picture…*, those chosen before, and MY.UX's own mark, which stands there until another is chosen. **The ring round it is the day:** it fills from midnight to midnight.
- **The name, MY.UX's own place:** its version, and *Check for updates* (`docs/the-update.md`).
- **The arrow that folds the bar.** Folded, the picture and the name stay; the rest is out of the keys' reach too (`inert`). **Under the pointer it opens for as long as the pointer is there;** the arrow keeps it open. Whether it is folded is kept on this computer.
- **The places:** the deck, every part that is on and has pages, the modules. Under the one you are in the frame dips, and its edge glows.
- **The time, the API** (`docs/the-ai.md`), **the look** (`docs/the-look.md`), **the home** (`docs/the-home.md`). The clock is looked at every 15 seconds (`src/renderer/src/bar/clock.ts`), and what shows it is drawn anew only when it says something else: the bar once a minute, the greeting when it is another one.

## The menus

- **They open under the pointer** once it rests on a place, 110 ms, and go 260 ms after it has left place and menu. **A press on a place opens the place,** as ever, and its menu stays shut until the pointer has been away. A press on the picture, the API, the look or the home opens its menu and holds it; a press inside any menu holds it too, so nothing typed there is lost to a hand that slips.
- **While the deck is arranged, its menu is the tray** (`docs/the-deck.md`): the frame comes down over its whole width and stays, whatever the pointer does; another menu opens when it is pressed.
- **By the keys:** down opens the menu of the place the keys are on and goes into it; Esc closes it and gives the keys back.
- **What they hold is real, and each row leads to where it is done.** *Deck*: every module that is on, and how it stands in its own words. *Desk*: the brains in their colours, the notes changed outside, the logs still being worked in, a new note, a new log. *GitHub*: five of the repositories, what waits in each, and how many more there are. *Toolbox*: what waits there, the person's own skills, the connectors, the plugins, and a new one. *Modules*: what is on, and what there is to add. *MY.UX*: its version, and a newer one. The parts draw their own (`docs/the-plug.md`: `Menu`, `Now`).
- **A count beside a place says what waits for the person there,** and is not there while nothing does: notes changed outside, at the Desk; repositories in which something waits, at GitHub; skills and plugins that are wanted, or in which something is new, at the toolbox.

## Your picture

Chosen through the computer's own file window (`look.chooseProfile`). **The square in its middle** is kept, 512 points wide, in the home's `look/profile/`, under its own name; another of the same name gets a number — a PNG stays one, for what is clear in it; anything else becomes a JPEG. `my.ux.json` names the one shown, `"profile"`, **a key of its own and none of the look's:** a MY.UX that does not know it leaves it where it stands. The mark chosen again, the key goes, and the picture stays in its folder to be chosen again. A picture that is refused, or a choice that could not be written down, is said in the menu, and the one kept stands again.

**A photo stands the right way up.** A phone writes a photo as its lens saw it, and beside it how it is to be turned; Electron's reader of pictures passes over that. `src/main/home/upright.ts` reads it and turns the picture, this one and the one behind.

## How it is drawn

- **One outline, in numbers** (`src/renderer/src/bar/outline.ts`): the frame, round at its ends, and what pours out of it — the dip, 92 by 12, or a menu — as one line. A menu stands under its place, and always inside the bar, clear of the picture and of the round end.
- **Four numbers on springs** (`bar/usePour.ts`): where the pour stands, how wide, how far down, and where the frame ends. The outline is drawn anew at every step while one of them moves, and not at all while they rest. The menu's own content is laid out once and uncovered by a cut that follows the outline. The bar says `data-moving` while it moves.
- **The pointer** (`bar/pointer.ts`): only a hand's own movement counts. While a button is held — a file being dragged past — nothing opens.
- **Less room, whatever takes it** — a narrower window, one more place: the bar measures what stands in it and takes out as little as it must, in this order: the names of the API and the look; the home's; the time; the places' but the one you are in; all of them; and at last MY.UX's own. A name out of sight is still what its button is called.
- **With less motion** everything is simply there.

**Code:** `src/renderer/src/bar/TopBar.tsx` — the bar; `src/renderer/src/workbench/Bar.tsx` — what stands in it; in `src/renderer/src/menus/`: `PlaceMenus.tsx` — the menus of the deck and the modules; `NameMenu.tsx`, `YouMenu.tsx`, `ApiMenu.tsx`, `LookMenu.tsx`, `HomeMenu.tsx` — the others; `src/main/home/look.ts` — the pictures kept.

## How it is checked

`tests/window/bar.spec.ts`: the pointer rests on the Desk and its menu is there, beginning where the bar ends; in the menu it stays, on to *Modules* there is one at a time, gone when the pointer has gone; a brain, another, a new note and a module asked for from a menu, each reached, on the modules page itself too; the count follows a note changed outside, the deck's menu says it, the Desk's names it, and looked at it is counted no more; a place pressed, its menu shut until the pointer was away; the keys in and back; a held menu that stays. Folded, opened by the pointer, folded again, found folded at the next start, kept open. A phone's photo chosen: upright, 512 square, in `look/profile/`, named in `my.ux.json`; the look changed and the picture still named; found again; the mark, and the picture once more; what is no picture refused; a path elsewhere refused. With less motion, at rest at once.

`tests/unit/clock.test.ts` — through a whole day, what is drawn and how often. `tests/unit/outline.test.ts` — a menu inside the bar at every width; one closed line; the springs come to rest however seldom they are drawn. `tests/unit/upright.test.ts` — all eight turns, in either order of bytes; a photo broken off anywhere. `tests/window/ai.spec.ts` — at four widths the bar's pieces stand beside each other and the menu inside the window.

**How smooth it is was measured** on a Mac, 27.12.2026: over 860 drawings, menus opening, gliding on and closing, the bar folding — one every 16.7 ms, none late.

## Learned

- **A menu that opens under the pointer opens at the wrong moment, too:** right after a press on its place, when the page under a resting pointer changes, while a file is dragged past. What counts is the hand's movement (`pointermove`), never what the browser says of the element under the pointer (`pointerenter`), which it also says when only the page moved.
- **While one page gives way to the next the browser does not say what the pointer is on:** for a quarter of a second it names the document alone. Someone who presses a brain in a menu and goes straight back to the bar found no menu there; the place is found by where it stands then.
- **What was looked at is no change on disk.** A count that only follows the disk went on counting a note that had been read; the Desk now says when something was looked at (`SEEN`, `src/parts/desk/seen.ts`).
