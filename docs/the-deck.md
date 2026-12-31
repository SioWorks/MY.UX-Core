# The deck

**Where MY.UX opens: the pieces of the parts that are on, put together by the person like building blocks.** In `src/renderer/src/deck/`; what is kept of it, `src/shared/deck.ts`. On an ordinary day the deck is quiet, no tool comes up under the pointer; it is changed after a press on **Arrange**.

## A piece

- **On a ground of four fields side by side** — two where there is less room, then one. **Small is one field, medium two side by side, large two by two.** The pieces follow one another in their order and fill the ground without holes, so that the same deck fits every window.
- **What a part offers.** Every part has one piece, its tile. A part that says `usePieces` has more: first the whole of it, then each thing in it that may stand alone — the Desk, every brain; the logs, every series; GitHub, every repository. Its tile is told what (`of`) and how large (`size`). **Each piece stands there once.**
- **A part that names `sizes`** is made for them, and its piece carries no heading: it begins with what it shows. One without has two fields, is as tall as what is in it, and is labelled with its name.
- **A tile measures itself by its piece,** never by the window: `@container piece (width < …)`.
- **A tile is drawn again for what it shows,** and when the day or light and dark change; not for a piece carried past it, nor for a menu of the bar. What it reads beside that while it is drawn, it has to follow itself.

## Arranged

**Arrange,** at the right over the deck, and **the bar's own frame comes down as a tray** — the place of the deck's menu, held open as long as it takes (`Tray.tsx`, `docs/the-bar.md`). The greeting makes way for it.

- **In the tray lies every piece that is not on the deck,** itself, drawn small. **Carried out** it goes where the hand lays it, the others making way; **pressed,** it stands behind them.
- **On the deck** a piece steps back behind its tools: its sizes and an **×** at its corner. It is carried by its whole ground, and what is in it is not pressed. Near the upper and the lower edge the deck scrolls along.
- **Laid back into the tray, or ×,** it is off the deck. **No note is touched, and the part stays on.**
- **In the hand** a piece is a copy that comes after the pointer and leans the way it goes; where it would lie a dashed place is kept free. A new place is tried about eight times a second at most, and the last one also when the hand is still by then, or has let go before. **Esc puts it back** where it was.
- **With the keys:** Enter in the tray puts a piece on the deck; on a piece, Alt and an arrow moves it one place, Delete takes it off.
- **Done,** Esc, or going anywhere else ends it. Another menu of the bar opens only when it is pressed.

**Everything that changes place glides there** from where it is seen (`useGlide.ts`), and with motion reduced simply is there.

## What is kept

In the home's `my.ux.json`, at every change, so it travels with the home:

`"deck": [{ "part": "desk", "size": "l" }, { "part": "desk", "of": "Garden", "size": "s" }, { "part": "logs", "off": true }]`

- **In the order they stand.** A part not named stands at the end: a module just added is there at once. **One taken off is named as such,** so it does not come back by itself.
- **What is away is not forgotten:** a module switched off, a brain that is not in the home now, keep their piece and its size, and it is there again with them. A brain deleted has no piece on the deck.

**Code:** `useDeck.ts` — what stands, what waits, and each change; `useHand.ts` — the piece in the hand; `spots.ts` — where it belongs; `useArranging.tsx` — the deck and the tray, which stand in two places, put together; `Deck.tsx`, `Tray.tsx`, `Piece.tsx`, `deck.css`.

## Not yet

- **More than one design for a piece.** The Desk's is the dial, the logs' the talk, GitHub's the lines, the toolbox's the load.

## How it is checked

`tests/window/deck.spec.ts`, pressed and dragged like a hand: a brain carried out of the tray before another piece, its place kept free meanwhile, and written down when it is let go; one pressed, and carried to the front by a hand quicker than places are tried; Esc with a piece in the hand; one laid into the tray, one taken off at its corner; a brain alone with its own numbers; the same at the next start, and a brain deleted elsewhere taking its piece along. The same with the keys. Another place under the pointer opens nothing, pressed it does, and arranging is over. The three sizes, measured, and nothing past the edge in three widths; in a low window the greeting whole over the pieces, which scroll. **The window it is arranged in is low,** so that the deck scrolls under the hand here as it does on GitHub's machines. `tests/unit/hand.test.ts` — let go of slowly and quickly, a piece stands where the hand was. `tests/unit/deck.test.ts` — what is read, what stands, what waits, what is written, with parts and brains that come and go; the place a hand finds.
