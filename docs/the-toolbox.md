# The toolbox

**What an AI knows and can beside its rules: skills, plugs and plugins** — a module with a tab of its own, in `src/parts/toolbox/`. A person adds it to their home from the modules page (`docs/the-plug.md`); until then nothing of it shows.

- **A skill** is something explained once: a folder with a `SKILL.md`, whose *line* at the top says when it is for. An AI sees that line at the start of every session and reads the rest when a task fits. Every word of every line is paid for at every start.
- **A plug** is what an AI uses another program through, by the common form called MCP. Claude calls those of an account connectors.
- **A plugin** is a box that brings both, and may run something by itself.

## The page: the shelves

Chosen: **take A, the shelves** — the overview drawn anew, since at first everything stood there as a row alike and nothing showed how things hang together. *(Before it, take C, the way of a sentence, with take B's rows; its sentence and its switches stay.)*

**What a thing is, is seen by its colour and its form, and a colour means nothing else:** grey for the rules, violet for skills, green for plugs. A skill is a key, a plug a capsule, a plugin a frame round what came together. *(The two colours are the toolbox's own, in `toolbox.css`: told apart by every eye, and white writing reads on the green.)*

- **The rules on top** — the foundation (`docs/the-desk.md`), each file with its words; pressed, it opens in the Desk.
- **Two lanes under them,** skills and plugs, and across them a row for everything that lies in one place (`Shelves.tsx`): the person's own skills; what is on this computer; what is in the Claude account. The loose plugs have rows of their own; **a plugin is a frame across both lanes.**
- **A row pressed opens like a drawer:** each of its skills on a line, and on the same line what it can reach — plugs, *or* between those of which any one will do, and the programs its code calls. **The line is the link.** Those with a plug stand first, then those that were opened; eight lines, the rest a press away. What the plugin brought and none of its skills names stands under them. The other rows make way.
- **Beside the shelves what is looked at,** said in a few sentences (`Side.tsx`, `Words.tsx`): what it brought, what is set up, what it costs at every start, how often it was opened — each only where it is known. A single skill shows its line, how it goes — its longest numbered list, of three steps or more, else its headings — what it uses, and its switch (`Skill.tsx`). With nothing pressed: how many words are read before the first one is said, and what the signs mean.
- **Two wires, while nothing is pressed** (`Wires.tsx`): from a skill that stands alone to what it calls, and from a plugin's plug to the connector that leads to the same place.
- **A sentence typed on top is tried** — below.

**The state of a key and of a capsule:** a key is quiet until its skill was opened once, then bright, and hollow while it is off. A capsule is full once the plug is set up, dashed while something is missing, a sign-in or an address, and plain where nobody says.

In a narrow window what is looked at stands under the shelves. The menu at the tab leads to one skill, the plugs, or a new one.

## On the deck: the load

Chosen: **take B, the load, and from take C one's own skills as a piece** (`Tile.tsx`, `Load.tsx`).

- **All that an AI reads before the person's first word, by its weight** — in three sizes. Every file of the rules is a grey field, every shelf a violet one made of its skills, a cell for each, as large as its line has words; bright is what was ever opened, and those stand first. So one sees what takes the room, and how little of it was used. What is switched off weighs nothing and is not there; the plugs have no words of their own and are not either.
- **What stands under the pointer is said at the foot:** the skill, who brought it, its words, how often it was opened. A press leads to it in the page, a rule opens in the Desk.
- **The fields** (`fields.ts`) fill the room without a gap, each as near to a square as it goes. The room is measured, so a piece fits whatever width the deck gives it. One too small for a name has none; the foot says it.
- **One's own skills alone:** each with how it stands and its switch, the same as on the page, and the way to a new one. Switched on there, a skill takes its place in the load beside it.
- **A plugin alone,** any that brought skills: small, its words and a key for each skill; larger, its cells with their names. It is kept in the home by its name.

## How things hang together

**Only what a skill or its plugin says itself is shown as a link** (`wantsIn`, `src/main/skills/computer.ts`):

- **a plug called by its name** in a skill's text — *the Figma connector*, *Vercel MCP*, `mcp__figma__…`; the name alone is none, for *linear* is a word as well;
- **a word that stands for one:** plugins write `~~design tool`, and their `CONNECTORS.md` says in a table which plugs that may be;
- **two that lead to the same address on the net:** a plugin's plug and a connector of the account. The addresses stay in the engine.

**What is set up, and what was opened,** Claude notes for itself on this computer: `~/.claude/mcp-needs-auth-cache.json` names the plugs that wait for a sign-in, `skillUsage` in `~/.claude.json` counts how often each skill was opened. Nobody promised either; where one is missing, nothing is said of it — no skill is called unopened because no one counted. A plugin's plug that leads onto the net and is not among the waiting is *not known*.

## Where everything lies

| What | Where | MY.UX |
|---|---|---|
| the person's own skills | the home, `skills/<name>/` | shows, makes, switches; edited in the Desk |
| where Claude looks | `~/.claude/skills/` | puts one shortcut there for a skill that is on, and takes it away |
| where Codex and Gemini look | `~/.agents/skills/` | the same |
| plugins of this computer | Claude's own keeping | asked of Claude's own program, and switched by it |
| plugs of this computer | `~/.claude.json` | reads their names, and whether they lead onto the net |
| what waits for a sign-in, what was opened | `~/.claude/mcp-needs-auth-cache.json`, `~/.claude.json` | reads names and counts |
| plugins and connectors of a Claude account, the app's own skills | the account; the Claude app notes them on this computer | reads the app's notes; switched in Claude alone |

**In the engine:** `src/main/skills/` — `skill.ts`, one skill read; `mine.ts`, the person's own; `computer.ts`, what lies on the computer; answered in `src/main/bridge/skills.ts`. The names both sides know: `src/shared/skills.ts`.

## What changes outside

**A plugin taken out in Claude, a plug set up, a connector gone: it shows by itself,** and what changed is said at the top for a while — *Seeds is gone.* Nobody tells MY.UX of it, so while the toolbox is shown anywhere, its page or its piece on the deck, it asks every four seconds for **a mark of all that lies outside the home** (`skills.mark()`, `markOf`): a few small files are read, and of Claude's own large one only the plugs' names and the counts, once it was written. Only when the mark is another one does it look again; a note written anew with the same in it is no change. It looks again too when the person comes back to the window.

**A button at the top, *Refresh*, looks at once** (`Again.tsx`), and says what is new, or that nothing is.

**What is in the Claude account is as old as the Claude app's own note of it.** The app writes that note now and then, as far as was seen when one comes back to its window, not in the moment something is changed. So a plugin just taken out may stand in the toolbox until then. Nothing in MY.UX can be quicker than that note; it says when it was written, beside a plugin of the account and when there is nothing new.

## The switch

**On is a shortcut, and nothing else.** An AI looks for skills in a folder of its own, a hidden one in the person's own folder. A skill switched on has a shortcut there that leads to its folder in the home; Claude Code follows it, and sees a change to the skill at once. So there is one copy of a skill, in the home, in the open — and *off* takes the shortcut away and leaves the skill as it is. What it writes, and where, stands on the page.

- **On Windows it is a junction,** which needs no rights of its own, as a shortcut to a folder does.
- **Something else of that name in the AI's place is never touched:** the skill says that another is there, and has no switch.
- **A shortcut that leads nowhere** — the home stood elsewhere once — counts as off, and the next *on* makes it anew.
- **A switch is offered for the AIs on this computer:** Claude where there is a `~/.claude`, Codex and Gemini where there is a `.codex`, `.gemini` or `.agents`.
- **A skill an AI would never open says why:** no line; a name at the top that is not its folder's, or one the common form of skills does not allow — small letters, numbers, strokes between them, 64 at most.
- **Taken out, the module leaves all of it:** the skills, the line in `AGENTS.md`, and what is on stays on.

**A plugin of this computer** is switched by Claude's own program (`claude plugin enable`, `disable`), found where programs lie, where its installer puts it, or inside the Claude app, the newest. Without it none is shown.

**What belongs to the account** — its connectors, its plugins, the app's own skills — is shown and not switched: *switched in Claude* opens the account's page in the browser. **It is read from what the Claude app notes for itself, in a form nobody promised:** an update of the app may end that, and then those places are missing and all else stands (`accountSets`, `connectors`). Of these files, and of `~/.claude.json`, which may hold keys, only names leave the engine.

## A new one

`New.tsx`: its name — *Water the beds* becomes `water-the-beds` — and its line, with how many words that is at every start. It makes the folder and the `SKILL.md` with both and a title (`makeSkill`), never over one that is there. How it goes is written in the Desk, by the person or their AI. The front of a file, between two lines of strokes, stands there quiet, not as a heading.

## A sentence tried

**Which skill would it open?** The sentence goes to the person's own AI, with the key and the model under API (*Try a sentence*, `docs/the-ai.md`), and only when they press. It is sent what an AI sees at the start: each skill's name and line — the person's own whether on or off, so that one can be tried before it is switched on, and all that is on beside them — and never a skill's text (`src/main/ai/opens.ts`). It answers with a number, or *none*; the skill opens on the page.

**It is a trial, not the session itself:** there an AI has the rules and the talk before it as well. The sentences offered beside the field are those between quotation marks in the lines of the person's own skills.

## What the module adds

`skills/` in the home, and one line in `AGENTS.md`, so that any AI started there knows of it (`SKILLS_LINE`; `writeSkillsRoom` in `src/renderer/src/modules/adding.ts`). Both shown before they are written.

## How it is checked

- `tests/unit/skills.test.ts` — a skill read, its steps, what it names and calls; switched on and off, for each AI alone; something else in the place left alone; a home that moved; what keeps an AI from one; a new one, never over another; what lies on a made-up computer, without a key ever coming along; how things hang together: a word that stands for a plug, one called by its name, one that waits, one that leads where a connector leads, what was opened, and nothing made up where nobody counts; the mark of what lies outside, another one once something changed and the same when a note is only written anew; nothing shown where the app's notes are gone or broken; the question which one opens, and its answer read.
- `tests/window/toolbox.spec.ts` — the module read about, added and taken out; a skill made, followed as it is written outside, switched on and off on its line and in its card, opened in the Desk; a sentence tried; the shelves and their order; a plugin opened, its lines and what is said of it, switched by a made-up Claude (`tests/skills/claude.cjs`); the load on the deck, what is said at its foot, a skill switched on there and found in it, a plugin alone; a plugin taken out outside, gone by itself and said, and the button; the deck and the menu's way in.
- `tests/unit/fields.test.ts` — the fields: each as large as it weighs, none over another, the room filled.
- **No check looks at a person's own places:** `launch()` hands every window a scratch place of its own (`MYUX_PLACES`), and `tests/skills/places.ts` fills one as a computer with Claude on it.

**Not tried yet:** Claude's own program on Linux and Windows; the notes of the Claude app on Windows, looked for in the same folders of its `AppData`.
