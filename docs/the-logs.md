# Session logs

**Every session with an AI written down, prompt by prompt — a module for the Desk.** In `src/parts/logs/`. A person adds it to their home from the modules page (`docs/the-plug.md`); until then nothing of it shows. **It has no tab:** a log is a file you open, and files are opened in the Desk. Its card names `notes`; it takes everything from `@myux/kit`, as any part does.

## What a log is

The rules a home holds in `PROMPT LOGS.md`, and nothing more (`read.ts`):

- **A log is a note in a folder named `Prompt Logs`,** in any brain. **Its series** is the folder holding that one — `Sessions/Book/Prompt Logs/…` is of the series *Book* — and its summaries lie in `Summaries` beside it. A series inside a brain's `Archive/` is archived.
- **A turn** is a heading `## Prompt N:` and a heading `### Answer N:`, with what is written under each. **A heading inside a code fence is no turn;** code in three backticks on one line is no fence. A heading that stands there twice hides nothing: what is under both is read. An empty slot is kept as a slot.
- **What it says of itself** comes from its front matter — `session`, `date`, `title`, `model` — else from its file's name, `<SERIES>.<N> - Prompt Log - DD.MM.YYYY -- <Title>.md`.
- **Finished,** in this order: the log says so — `state: finished` or `state: ongoing` in its front matter — else a summary of its session lies in the series' `Summaries`, a file beginning `<session> - Summary - `. Otherwise it is **ongoing**.

**The rules for the AI** (`rules.ts`) are written into the home when the module is added, in the person's own voice — "I" the person, "you" the AI: which log is the session's, and none made unasked; what the AI does when it is given one — what it reads first, in which order — at every prompt and at the end; the file, its name and its shape by an example. **A password, a key or a token never goes into a log,** the one exception to *word for word*. Every session reads them, so every line is weighed. A note like any other, the person's to change; one that is there already is never written over.

## In the Desk

- **A log opens as a log** — *Log* beside *Live* and *Source*, one press apart; the same file, never a copy. **Its head:** the session in its series' colour, the title, the date, the model, *Ongoing* or *Finished*.
- **The page** (`LogView.tsx`, `Sheet.tsx`): turn under turn, each numbered in the margin, the prompt with a bar, the answer under it, both as they read — headings, lists, quotes, code, tables — drawn from the markdown by the parser the Desk's editor reads with, `@lezer/markdown`, with GitHub's tables (`markdown.ts`). **Nothing in a log is taken as HTML.** The empty slots after the last turn are small hollow boxes at the foot. It opens at the last turn written; a search's finding opens it at its turn.
- **The next prompt is written on the page** (`write.ts`): a box in its own slot — the one after the last answer, or the last prompt's own while its answer is still to come; never a slot left empty further up. What is typed goes into the log's text exactly as written, every other letter as it was, and **the Desk's Save writes it**: a file changed on disk meanwhile is never written over, the choice is offered. **Ten slots more** are added when the last is written into. **What would hide other turns is not taken** — a code block left open, a line that reads as one of the log's own headings — and that is said under the box; the words stand there, also after another note was opened or the log was given its title, until MY.UX closes. A finished log, and an archived one, has no box.
- **Beside it, its turns** (`Turns.tsx`), by their prompts' first words: those on screen shaded, the last written lit, an amber dot on a prompt still waiting for its answer; a press goes there. The note's links stay under them.
- **Above the tree** of a brain that holds logs (`List.tsx`): those still being worked in, the newest day first — none that was archived — and *+ New log*. A brain without logs looks as it always did.
- **In the tree,** a log's row carries its session, its title, its state, and **its shape as a strip** (`Strip.tsx`): a mark for each slot, as tall as its answer is long, a short one for a prompt still waiting, a dot for a slot not written — every log on the same scale.
- **On the deck,** a tile — its brain deleted, it says so and leads to Modules: how many logs in how many series, the number ongoing, and those logs; a press opens one in the Desk.
- **A new name from outside is followed.** The rules have the AI give a new log its title, and with it a new file name: the open page goes along — the same session in the same folder is the same log (`sameLog`) — instead of saying the log is gone; with typing unsaved, the choice is offered at the new name.
- **Followed as it is written:** all these pieces share one look at the logs (`library.ts`); a change in the brains looks again after a moment's quiet, and only a log whose file changed is read again. On the page only the turns whose words changed are drawn again.

## New log

By the rules (`newlog.ts`, pure), on the page where the log will live (`Draft.tsx`):

- **Its first page before it is made:** its session outlined; its name in grey; the day, **the series** — the open log's, else that of the newest still being worked in; a menu, with *New series…* to name one, its folders made with it — **the model**, the series' last filled in, and the folder; **the first prompt**, with the page to itself — the answer and the other slots are there once the log is made. In the block above the tree, a dashed row: *not made yet*. **What was written stands, one draft for each brain,** kept on this computer until its log is made: after another note, another brain, another start. *Cancel* lets it go. While it is made nothing more is typed into it, and another brain opened meanwhile keeps its own. **A prompt that would break the log is not made into one** — a code block left open, a line that reads as one of the log's own headings: that is said, and the button waits.
- **A series' letters** are its newest log's. A new series has the initials of its name, and **they can be changed in the session's own sign, until its first log is made** — from then on they stand in the names of its files, and no log is renumbered. Left empty, the name gives them again. **No two series of the home have the same,** the archived among them, large or small: initials another series has grow by the first word's next letter — *GR.N* beside *G.N* — and letters typed that are taken are declined, with the series that has them, and no log is made with them. Letters and figures, with a dot or a dash between them.
- **What is worked out, never typed:** the number, one past the highest; the day; the name, the prompt's first six words, sixty letters at most, every mark taken out, until the AI gives the title; forty slots; the front matter.
- **Make the log:** written, never over a file of the same name; a refusal said in plain words. It opens as a log.
- **The start,** on the log just made: what the AI is told first, written out, and **Copy the opening line**. The line names the log in quotes, since its path holds spaces, and asks for its first prompt. **It names what is read first too** — AGENTS.md, or CLAUDE.md where that is all there is; the series' list; the log's own `read:` — so an AI is told of them whatever the home's own rules say. MY.UX holds no AI: the line is pasted where the AI is started, in the home.

## What the AI reads first

Beside the new log (`ReadsFirst.tsx`), every file its session reads before the first prompt, numbered in the order it is read, each with its words, and the sum of them:

- **Always** — the foundation, as the Desk lists it: what is there and inside the home.
- **Every session of the series** — the notes named in **`READ FIRST.md`, a note in the series' folder**, made with its first one. It is the person's own words to their AI: a sentence, then a numbered list of links. **Any shape is read** — dashes, sentences, `[[names]]` — and a note put in or taken out changes its own place only: what is set in under a note goes with it, a note named there keeps the item where it is, and the numbers after it follow. A note it names that is gone stands there, *not there*, and can be taken out.
- **Last session** — the series' newest summary, by its number, told by its session and its title; left out while there is none.
- **Only this session** — notes named in the log's front matter, at `read:`, as links.

**+ Add a note** finds one by its name — those beginning so first, logs last — and Enter takes the first; the **×** takes one out. **Nothing is written until the log is made;** *Cancel* lets it all go, and another series brings its own list. Then the log is written, and after it `READ FIRST.md`, so a log that is refused leaves the list as it was; a list that cannot be written is said on the log just made. It is **marked like all MY.UX writes by itself** — *Chosen in New log* (`docs/the-desk.md`). **They are links,** so a note renamed or moved is still found.

**Code:** `reading.ts`, pure — the list read, added to, taken from; `useReading.ts` — gathered from the home.

## How it is checked

`tests/window/logs.spec.ts`, at a window size the check sets itself — a machine's own screen decides it otherwise:

- **The module:** nothing of it in a new home; the way to it from a new brain's name; what it will write shown and following the brain's name, nothing written yet; added — its brain, its rules, its line in AGENTS.md once, `my.ux.json`; its brain opened in the Desk; taken out — AGENTS.md as it was, letter for letter, its brain and rules there; added again, rules changed by hand left as they are; its brain gone, the module offered anew, and the line that led nowhere making way for the new one.
- **A first log:** a new series named; nothing to make until all is there; another note opened and back, what was written standing; made — the file on disk by the rules, its folders; open as a log; the opening line copied, **the clipboard answered by the check, never the computer's**; **renamed on disk, as an AI titles it — the page goes along, nothing said gone**; opened again from the deck.
- **A series' letters:** a series with logs keeps its own, nothing to change; a new one has its name's, longer where an archived series has them; another's typed, large or small — declined, said whose, nothing to make; left empty, back to the name's; its own word taken, in the file's name and in the log; its next log with the same.
- **What is read first:** beside a new series' first log, what every session reads, with its words; two notes found by name for the series, one for this session, and nothing on disk yet; the log made — `READ FIRST.md` letter for letter, marked *new*, the `read:` line in the log, both named in the opening line; the series' next log — its list and its last summary there; a note taken out, the numbers moved up.
- **A log in the Desk:** opened from the block above the tree; its turns, its empty slots, its rows in the tree; the next prompt written and saved, the file on disk letter for letter; an open code block not taken, and said; an answer from outside there at once, the box on to the next slot; changed on disk with a prompt unsaved — *Changed on disk.*, the typing kept until the choice; in a window 1024 wide, its title still to be read; *Live*, the same file; its summary written — finished, no box; a search's finding; a note that is no log without *Log*.

`tests/unit/logs.test.ts` — a log read, where logs lie, their state and order, a turn's words drawn, HTML shown as text. `tests/unit/newlog.test.ts` — a series' letters, those taken and those refused, the next number, the name, the log planned whole. `tests/unit/write.test.ts` — which slot is next; a prompt put in, changed and taken out with the rest letter for letter; the growth by ten; Windows' line ends; what would break the log refused; a new log's slots and the rules' example read as MY.UX reads them, the example's names those MY.UX makes and finds; the rules bringing in no other file. `tests/unit/place.test.ts` — the drafts of new logs, one for each brain of each home; one made while another stands on the page lets go of itself alone; nothing typed into it meanwhile. `tests/unit/reading.test.ts` — a series' list made, added to, a note taken out of a list of any shape with what is set in under it and the rest letter for letter, one gone still listed, one with brackets in its name, nothing written twice; a session's own notes written and read back; the newest summary; the rules' order the one shown.

**What was typed, kept:** `tests/window/kept.spec.ts` — a new log's words standing in their brain, another brain's own beside them, after the window is loaded anew; an open code block said, and nothing to make until it is closed; the log made, the next draft empty, its model the one just used; words a log's box holds back standing under the log's new name.

## Not yet

- **More modules,** the reading rings: the next steps.
- **A home with older rules** — *PROMPT LOGS.md* as an earlier MY.UX wrote it — keeps them; that there are newer ones is not said yet.
- **Words a log's box holds back** are not kept beyond this start of MY.UX, unlike a new log's.
- **The real clipboard** is not checked by the window's check, so as never to overwrite a person's.
