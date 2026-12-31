# The look

**What MY.UX looks like, and the rules it keeps.** Every colour comes from a palette, a file in `palettes/`; every other value is in one file the kit owns, `src/kit/look.css`; every part takes its look from the kit's pieces (`src/kit/pieces.tsx`) and never styles them itself — so a change to the look reaches every part at once.

**In one line:** a soft ground with one large rounded frame on it; cards with big round corners, cards inside cards; one frame on top that holds the places and comes down into their menus (`docs/the-bar.md`); the look's menu in it — light or dark, the palette, a picture behind; a large greeting on the deck, and no heading on a part's page — the bar already says where you are; space used with care, the work starting right under the bar; figures large in the same plain face; one bright tile, in the palette's colour, for what matters now; colour only where it means something. **Light and dark,** following the computer unless the person chooses.

## Light, dark, and the palettes

**The look's menu,** in the bar, holds the choice, in the open: light, dark, or as the computer is set; **Auto** and the five palettes, each shown in its own colour; and the picture behind. The choice is kept in `my.ux.json` as `"look": { "palette", "mode", "picture", "soft", "quiet" }` and travels with the home (`docs/the-home.md`). Left to the computer, MY.UX turns as the computer turns. A palette or a mode chosen washes over the window in a circle from where it was pressed.

**A picture behind,** your own: *Choose a picture…* opens the file window; the picture is kept in the home's `look/`, as a JPEG no wider than 2880 points, so it travels with the home. It lies behind the frame, which turns to frosted glass over it. **Soft** blurs it, **Quiet** lays the ground's colour over it, both kept with the look. *Remove* takes it away; the file stays in `look/`.

**While a slider is pulled one look at a time is written,** and after it the newest there is, not every step (`src/renderer/src/workbench/newestOnly.ts`). **A picture that is refused is said in the menu, and why;** a look that could not be written down too, and the one kept stands again.

**A brain's own colour,** on the Desk's spine, comes from the same ladder: its name gives a hue, turned away from the meanings, and the palette made from that hue gives the fill white writing reads on (`colourOfName`, measured in `tests/unit/ladder.test.ts`). The same name has the same colour on every computer.

**Auto** takes its colour from the picture: the most vivid hue in it, read once when it is shown (`hueOfPicture`), becomes a palette made on the spot on the same ladder of roles as the five (`src/kit/ladder.ts`) — every pairing measured to 4.5 : 1 for every hue (`tests/unit/ladder.test.ts`). A hue that would read as a meaning — green for good, amber for now, red for needs — is turned 20° away from it, so the meanings stay their own. The two colours it took are shown under it. With no picture, or one with no colour in it, Auto says so and shows Iris.

**The five palettes,** one file each in `palettes/`, each with a light and a dark version:

| | Palette | It stands for | Why it looks as it does |
|---|---|---|---|
| 1 | **Iris** — violet | imagination | violet signals imagination and quality; the colour of thinking alongside an AI. The first a home gets |
| 2 | **Cobalt** — blue | trust | the hue research ties to competence, and the brand colour people trust most; for long, focused work |
| 3 | **Glacier** — cyan towards teal | clarity | cool, fresh, balanced; its saturation kept low so it stays quiet beside long text |
| 4 | **Rose** — cool pink | warmth | warmth and care without the alarm of red; kept a cool pink so it never reads as a warning |
| 5 | **Graphite** — black and greys | focus | black is the second most trusted brand colour; nothing competes with the work, only the meanings are in colour |

**How they fit together:**
- **One ladder for all.** Every palette gives the same roles at the same steps of lightness, measured in OKLCH, a colour space where equal steps look equal. Switching palettes changes the character, never the order of what is seen first.
- **The meanings never change colour.** Green is done, amber is waiting, red needs you — the same in every palette, so a signal is learnt once. The palettes' own colours keep away from those three hues; that is why there is no green, orange or red palette.
- **Sixty, thirty, ten.** Most of a screen is the tinted neutrals, a third the cards, the palette's colour a tenth: the bright tile, the logo, the current place, links.
- **Neutrals carry the palette.** The greys lean slightly towards the palette's hue — warmer in Rose, cooler in Glacier; Graphite's are pure.
- **Dark is built, not inverted** ([Material](https://m2.material.io/design/color/dark-theme)): the ground is never pure black and text never pure white; higher surfaces are lighter, not shadowed; colours are softened to stay readable; no bright colour fills a large surface.

**Everything written reads.** In every palette, light and dark: every ink on every ground, every meaning on its own soft tint, the buttons' writing, and the writing on the bright tile reach **4.5 : 1** — ordinary text's contrast (WCAG AA). `tests/unit/look.test.ts` measures all of it, from the files themselves. **Over a picture** the line under the greeting stands right on the glass, in the strongest ink: with *Quiet* as it comes it reads over any picture. With *Quiet* pulled down to nothing it may not, over a picture as light as the look is dark.

**Eight colours beside the palettes,** in `palettes/eight.json`: those a person gives a file or a folder (`docs/the-desk.md`). The same in every palette, eight hues round the wheel on the ladder's steps, each in light and in dark: **a background**, soft; **a text**; and **the full colour**, for the file that is open. Laid with the look as `--mx-<colour>-background`, `-text`, `-full`, and `-pill`, the text's tone on a lit row. They mean nothing by themselves: green here is not *done*.

**To change a palette,** change its file in `palettes/`; the program follows, and the test says whether every pairing still reads. **A new palette** is a new file with the same roles, added to the list in `src/kit/palettes.ts`.

**The roles** — what each colour is for, and only that:

| Role | For |
|---|---|
| `ground` | behind everything |
| `frame` | the large rounded frame |
| `card` | a card |
| `nest` | inside a card: tiles, fields, rows |
| `raised` | menus and what is lifted |
| `line`, `lineStrong` | edges; a field's edge in use |
| `ink` | titles, figures — what is read first |
| `text`, `dim`, `faint` | reading text; second and third words |
| `pill`, `pillInk` | the main button, the place you are in |
| `soft` | the other buttons, counts |
| `accent`, `accent2`, `accentInk` | the palette's colour as a fill — the bright tile, the logo — its deeper end, and what is written on it |
| `accentText` | the palette's colour as writing: links, the AI |
| `good`, `now`, `needs` | done; waiting; needs you |

In the look they are `--mx-<role>` (`lineStrong` is `--mx-line-strong`), laid on `<html>` by `applyLook` (`src/kit/palettes.ts`), which also marks it `data-mode` and `data-palette`.

**Sources:** Material Design's [dark theme](https://m2.material.io/design/color/dark-theme); Labrecque and Milne, [*Exciting red and competent blue*](https://link.springer.com/content/pdf/10.1007/s11747-010-0245-y.pdf), Journal of the Academy of Marketing Science; Adobe's [survey of brand colours](https://adobe.com/express/learn/blog/color-psychology-of-branding) — a vendor's survey, weaker than an experiment; on building palettes in OKLCH, [Evil Martians](https://evilmartians.com/chronicles/exploring-the-oklch-ecosystem-and-its-tools) and [Canonical](https://ubuntu.com/blog/generating-color-palettes-for-design-systems-inspired-by-apca). Popular claims without a source were left out.

## The faces — carried inside the program

| Face | For | Package |
|---|---|---|
| Inter | everything read: text, titles, figures | `@fontsource-variable/inter` |
| JetBrains Mono | paths, keys, the source of a note | `@fontsource-variable/jetbrains-mono` |

Both under the SIL Open Font Licence. **MY.UX needs no internet to look right.** Every font stays a file of its own in the build (`assetsInlineLimit: 0`): the window's safety rules refuse a font packed into the page as text.

## A right-click on a text

**Copy, Paste and Correct, in every text of MY.UX** (`src/renderer/src/TextMenu.tsx`), made once, so that a part has it without asking.

- **What it works on: what is chosen.** Where nothing is, or the pointer is elsewhere, **the paragraph under the pointer** — a line of the text — which lies in light, so that it is seen before it is pressed. The menu opens under it. An empty line holds nothing to copy or correct.
- **Where one writes** — a note, a prompt, the words for a commit or a version — all three. **A field of one line,** a name or the search: Copy and Paste, for a name has nothing to correct. **The field of a key: Paste alone,** so that a key never comes out of it. **Where one only reads** — an earlier prompt, an answer, a README, MY.UX's own files: Copy.
- **Left alone:** what somebody else answers — a file's row and its colours (`docs/the-desk.md`) — and what is pressed: a button, a tab, a menu.
- **The field keeps its keys** while the menu is open: a name being typed is not left by asking. Up and down choose, Enter does it, Esc closes; any other key closes it and goes on to the field.
- **Copied, the light turns green for a moment. Pasted, the words stand where the pointer was,** or over what was chosen, and one step of undo takes them back. **Correct** is that of `docs/the-ai.md`: in a field as in a prompt (`src/kit/Writing.tsx`), in a note as the Desk draws it (`docs/the-desk.md`).
- **A Mac chooses the word under the pointer by itself at a right-click.** What was chosen before the press is kept, and stands again. **Chosen with the keys, and asked for with the keyboard's own key for a menu,** it is what is chosen now.

**Checked:** `tests/window/texts.spec.ts` — the paragraph lit and copied, chosen words, words chosen with the keys, an empty line, pasted and undone, with the keys, closed four ways; a part of a prompt; an earlier prompt and an answer; a name still being typed after a paste; a key never copied; a file's row and a button left alone. `tests/unit/texts.test.ts` — which paragraph is meant; corrected part by part.

## The pieces

`Panel` — a card: a label, a title, a hint at its corner; `glow` fills it with the palette's colour, for the one thing that matters now · `Label` — `live` with a breathing dot · `Title` · `Button` — round; `main` for the one main action of a screen · `Field`, `Select`, `TextArea` — on the nest's ground · `Segments` — a few ways to see one thing in a capsule, the one pressed filled; `note` says beside a name what is to be known before it is pressed · `Pill` — a short state on its own soft tint, coloured by a `Tone`: good, ai, now, needs, info · `Count` — a short count, as on a tab · `Figure` — a large number · `Entry` — a row that leads somewhere, as in a place's menu: its sign, its words, how it stands at its end · `Heading` — a label over such rows, and at its end the button for one more.

## Corners, space

`--mx-radius-frame` 32 px for the frame · `--mx-radius` 24 px for a card · `--mx-radius-inner` 16 px inside a card · `--mx-radius-small` 12 px for fields and rows · `--mx-round` for capsules and buttons. Spaces from 4 to 32 px. **In light, a card lifts with a soft shadow; in dark, with a lighter surface.**

**Where there is less room the bar gives way in steps:** `docs/the-bar.md`.

## Motion — three speeds

| Value | | For |
|---|---|---|
| `--mx-fast` | 120 ms | an answer to the hand: hover, press |
| `--mx-move` | 340 ms, on a spring's curve | a move between states; cards arriving, one after another |
| `--mx-breath` | 8 s | the ambient breath: the live dot |

**What moves:** the bar's frame comes down into a menu and glides on to the next place, its rows rising one after another (`docs/the-bar.md`); a right-click's menu pops open from where it was pressed; a count that changes ticks; a palette or mode chosen washes over the window from the pointer.

**A correction is the one motion made for itself — the drop** (`docs/the-logs.md`): the wrong words come loose and fall, the right ones drop into their place. Longer than the three speeds, since it is there to be watched, and ended by any key.

**Things only move and fade** — what the graphics card does for free. The one outline drawn anew while it moves is the bar's, and only then. **A move between places keeps its place:** the shell carries the change across (the browser's view transitions). **"Reduce motion",** on every system, stops all of it: checked in the real window.

## How it is checked

`tests/unit/look.test.ts` — the five palettes, the same roles in each, the meanings the same in each, every pairing at 4.5 : 1, the line over a picture, the sign of the module chosen, the edge round a list the keys are on, and `look.css` naming no colour of its own. `tests/window/look.spec.ts` — a new home follows the computer, light and dark; every palette chosen in the dropdown, light and dark, its colour laid on the page and a picture taken; the choice in `my.ux.json`; found again when MY.UX opens next. **A picture behind:** made by the check and chosen through the file window, which the check answers; kept in `look/` as a JPEG, shown behind the frame; Auto takes an orange from it, nothing of Iris; *Soft* blurs it and is kept; what is no picture refused and said; *Remove* takes it away, and Auto says it needs a picture. `tests/unit/colours.test.ts` — the eight: every text on every background, white on the full colour, and both with the writing and the surfaces of all five palettes and of Auto's from every hue, at 4.5 : 1. `tests/unit/ladder.test.ts` — a palette made from every hue, every 15°, reads at 4.5 : 1 in every pairing, and a hue too near a meaning is turned away.
