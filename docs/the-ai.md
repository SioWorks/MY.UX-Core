# The AI, and the keys

**MY.UX asks an AI for small things, with the person's own key, and only when they press.** One piece of the core does the asking, so there is one place where a key lies, one place where a model is chosen, and one place that sends. Three things use it: **Correct**, in every text one writes (`docs/the-logs.md`, `docs/the-look.md`), **Write it for me**, at a commit and at a version (`docs/the-github.md`), and **Try a sentence**, in the toolbox (`docs/the-toolbox.md`).

## The API, at the top

Between the clock and the look (`src/renderer/src/menus/ApiMenu.tsx`):

- **Keys** — one for each AI: Claude, ChatGPT, Gemini. *Add a key* opens a field that hides what is typed, and *Get a key from …* opens the maker's own page in the browser. A key there is shown by its beginning and its last four letters, never whole, with how it did when last used: *Works*, *No credit*, *Not accepted*. The **×** removes it from this computer. Where something is to be known before a key is given, it stands there: with a free key, Google may use what is sent.
- **What they're used for** — each use with the model it asks. The models of every AI there is a key for can be chosen; with none chosen, or the chosen one's key gone, it is the first model of the first AI with a key — the cheapest, so a key is all it takes.
- **The dot** on the button: green while a key works, red while none does, none without a key.

## Where a key lies

**On this computer, locked by the system, and nowhere else** (`src/main/ai/safe.ts`): `keys.json` in the program's own place, each key encrypted by Electron's `safeStorage`, whose own key macOS's keychain, Windows' protection of the account, or the Linux desktop's keyring holds. **Never in the home:** a home is copied, synced and kept in git; a new computer is given its keys again. **Where Linux has no keyring a key is refused,** before it is sent anywhere — `safeStorage` would keep it under a password every copy of Electron knows. **The window never gets a key back:** it hands one in and is told how it begins and ends. The keychain is asked only when a key is added or used, never at the start, since macOS may put the question to the person.

**A key is tried before it is kept** (`src/main/ai/ai.ts`): one tiny real question to its AI's first model — a fraction of a cent. Taken, it is kept; taken but without credit, it is kept and says so; not taken, or its AI not reached, it is not kept, and why is said with what was typed still there. **A key that plainly belongs to another AI is sent to no one.**

**Which model does what travels with the home,** in `my.ux.json`: `"ai": { "correct": "<the model's id>" }`, written once one is chosen. One this MY.UX does not know is left standing in the file, and not used.

## Asking

`src/main/ai/ask.ts` — each AI its own way, one answer back:

| | Where | The key in | The answer's form |
|---|---|---|---|
| Claude | `api.anthropic.com/v1/messages`, version `2026-10-21` | `x-api-key` | `output_config.format` |
| ChatGPT | `api.openai.com/v1/chat/completions` | `authorization` | `response_format` |
| Gemini | `generativelanguage.googleapis.com/v1beta/…:generateContent` | `x-goog-api-key` | `responseJsonSchema` |

- **The answer comes in a form** — JSON by a schema — so words around it cannot be taken for it.
- **As little thinking as a model allows:** none for Haiku 5.5 and GPT-6 Luna, the lowest step for the others.
- **Sixty seconds, then it is let go.** Every no is told apart — the key, credit, too many at once, a model the key may not use, declined, cut off, not reached, too slow — and said in words (`AI_REFUSED`, `src/kit/words.ts`). An AI's own words are shown only when MY.UX does not know the no, short, the key taken out.
- **The engine asks, not the window,** which loads nothing from the net. **The addresses are fixed in the code;** the window can name an AI, never a place.
- **Nothing is kept** of what was asked or answered, and nothing is sent that was not pressed for.

**Another AI, another model, another use** is a line in `src/shared/ai.ts`; an AI with a shape of its own is one more way in `ask.ts`.

## Correct

`src/main/ai/correct.ts` — spelling, grammar and punctuation, in the language the text is written in; the words, the tone, the line breaks and the markdown stay. The text is sent wrapped and named as text to correct, so a prompt that asks for something is corrected, not answered. **What comes back is measured:** much longer or much shorter than what was sent is no correction, and is refused. The blank space at the text's ends stays the person's own. 20,000 characters at most.

**Over a prompt a button corrects all of it; a right-click corrects a part, in any text one writes** — a note, a prompt, the words for a commit or a version: what is chosen, or the paragraph under the pointer, and nothing else is sent (*A right-click on a text*, `docs/the-look.md`). Beside *Correct* in that menu stands the AI and its model.

## Write it for me

`src/main/ai/describe.ts` — one sentence for a commit, in the language and the manner of the commits before it. What it is about is laid out by the engine, never handed over by the window: the files the person ticked, what changes in them, the last commits' words (`docs/the-github.md`). It travels inside marks, and the AI is told that nothing in it is a wish. **What holds something like a key is not sent.** What comes back is made one line; empty, or longer than 500 characters, it is refused.

**For a version** (`RELEASE_RULES`) it is a sentence or two and a short list, from the words of the commits since the last one, and in the manner of the last two (`docs/the-github.md`); under the same use, and so by the same model.

## Try a sentence

`src/main/ai/opens.ts` — which skill a sentence would open, out of those there are. The engine lays out their names and lines itself, a number before each, and the AI answers with one of the numbers or *none*; anything else is no answer (`docs/the-toolbox.md`). Lines and sentence travel inside marks.

## For a part

A part whose card names `ai` is given it by `usePart()`: `ai.correct(text)` — the corrected text, or why not — `ai.describe(repository, files)` — the words for a commit — `ai.release(repository)` — those for a version — `ai.opens(sentence)` — the skill it opens — and `ai.setUp()`, which opens the API. **`useModel("correct")`**, `"commit"` or `"skill"`, says which model is asked now, for the words on a button; nothing while there is no key. A part never sees a key, nor chooses the address (`docs/the-plug.md`).

## How it is checked

**No check asks a real AI, and no key in them is one.**

- `tests/unit/ask.test.ts` — each AI asked by its maker's shape, its answer read out of its own form, the key in a header and never in an address; every no told apart; not reached, too slow; an unknown no's words short and without the key.
- `tests/unit/ai.test.ts` — on a scratch folder, with a stand-in for the system's lock: a key tried, kept locked, shown by its ends; not kept when it is not taken; without credit; another AI's, sent to no one; refused without a keyring; not opened by the computer; removed; a file that holds something else. The correction wrapped, its ends kept, what is no correction refused. The model used, chosen or not.
- `tests/window/ai.spec.ts` — the API in the real window, the AIs, the lock and the browser stood in for: a key added, tried, removed, the model chosen and in `my.ux.json`, both found again when MY.UX opens next; **no key in any file of the home, nor readable in the program's own place**; the bar and the menu at four widths. Correct itself: `docs/the-logs.md`, and `tests/window/texts.spec.ts` for a part of a text.

**Read, or tried by hand, on 23.12.2026:** the three makers' own pages, for the shapes, the models and the prices. Each AI answered a made-up key the way `whyNot` reads it, and Gemini accepted the whole question's shape but for the key. **Used since, by hand, on a Mac:** a real key, and real corrections. **Not tried:** the lock on Windows and Linux, which the checks stand in for. **Not confirmed on its page:** that GPT-6.2 Sol takes `low`.

## Not yet

- **What a use has cost** is not shown.
