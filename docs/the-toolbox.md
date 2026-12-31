# The toolbox

**What an AI goes by, knows and can: rules, skills, connectors and plugins** — a module with a tab of its own, in `src/parts/toolbox/`. A person adds it to their home from the modules page (`docs/the-plug.md`); until then nothing of it shows.

- **A rule** is read whole at every start: the foundation (`docs/the-desk.md`).
- **A skill** is something explained once: a folder with a `SKILL.md`, whose *line* at the top says when it is for. An AI sees that line at the start of every session and reads the rest when a task fits. Every word of every line is paid for at every start, but for one that its front keeps for the person to call by its name (`disable-model-invocation`): no AI is shown that.
- **A connector** is what an AI uses another program through, by the common form called MCP. It is one whether it is set up in a Claude account, on this computer, or brought by a plugin.
- **A plugin** is a box that brings several: skills, connectors, **commands** the person calls by their names, **helpers** an AI hands work to — and it may **run programs by itself**.

## The page: the layers

From the whole to the part, each a step to the right, and at the end one reads.

1. **The kinds** (`Kinds` in `Layers.tsx`): rules, skills, connectors, plugins — how many there are of each, and what they cost or whether they are set up.
2. **What there is of one** (`List`), by where it comes from: the person's own first, then what was taken from GitHub, then what the Claude app and each plugin brought. The person's own have their switch in the row, and *+ Add a skill* stands over them. A plugin's skills and connectors stand under their kind as well as in the plugin.
3. **What is in one of those** (`Inside`). A skill: its text, what lies beside it, what its text names, which connectors it could use, which programs it calls. A connector: what it can do, that which changes something first. A plugin: what it runs by itself, on top and in the colour of what wants a look; its connectors, commands, helpers and skills; its README and licence. A rule has no such layer, nor has a connector that nobody noted anything of.
4. **The words** (`Reader.tsx`) — below.

**What came from one place lies in a folder** (`Folder` in `Rows.tsx`): the skills of the Claude app and of each plugin, the connectors by where they are set up, every part of a plugin, the files beside a skill as they lie on the disk, what a connector can do by whether it changes something. The person's own skills lie in none: they stand open on top.

- **Closed at first** are the skills others brought, and any folder with more than twelve things in it; so one sees at once what there is. How each was left is kept on this computer, for this home.
- **What is looked at opens the folder it lies in,** wherever it was asked for: the deck, the menu, a sentence. Closed over it, the folder stands for it, and the colour runs on from there.
- A long folder's name stays in sight while its rows pass under it.

**What a thing is, is seen by its colour and its form, and a colour means nothing else:** grey for the rules, violet for skills, green for connectors, blue for plugins; amber is what wants a look. A skill is a key, a connector a capsule, a plugin a box. *(The four colours are the toolbox's own, in `toolbox.css`.)*

**The colour of what is pressed runs on into the next layer** (`Pours.tsx`): measured from where the row and the layer stand, drawn in the gap between them, anew when anything there moves. A row that was scrolled away keeps to the edge it left by, and its colour goes. **The arrows go the same way:** up and down in a layer, right into a folder or the next layer, left back. A switch keeps its place when it is pressed, and from it they go on from its row.

With nothing chosen but a kind: how many words are read before the first one is said, and what the signs mean. They are counted for Claude — the rules, the lines of the skills, and the lines of a plugin's commands and helpers — and for Codex and Gemini where they alone are on this computer; only what that AI is given counts, and nothing that is off. **A sentence typed on top is tried** — below. The menu at the tab leads to one skill, the connectors, the plugins, or a new one.

**Where there is less room** the kinds stand in a row on top; narrower still, what is read stands under what it is chosen from, and the page scrolls.

**The state of a key and of a capsule:** a key is quiet until its skill was opened once, then bright, and hollow while it is off. A capsule is full once the connector is set up, dashed while something is missing, a sign-in or an address, and plain where nobody says.

## Reading

**Every file of a skill or a plugin can be read, and none of it changed here.** The person's own opens in the Desk, where it is written.

- **A note reads as it reads, or as it is written** (*Read*, *Source*): in the second stands also what a text holds for programs, or hides in a comment. Its line stands over it. Anything else that is text stands as it is written. **Nothing in a file is run, and no link in it followed.**
- **Under a skill's text** what it costs at every start and when it opens, how often it was opened, where its shortcut lies, and its switch.
- **What a plugin runs by itself** stands moment by moment — when a session starts, after a skill was opened — each with its file to read, or, where it is no file of the plugin's, the words that are run.
- **What a connector can do** comes with whether it changes something, where the connector says so.
- **A file that a skill only names** is read where the home holds one note of that name, and one alone.

**In the engine** (`src/main/skills/reading.ts`): the window names a file and is told its text. Of a plugin only what `skills.look()` named before is read (`filesOf`), so a file that turns up later, a card, or whatever else lies in its folder is refused; nothing outside the folder is, whichever way a shortcut leads. Up to 5 MB, and 200,000 letters of it are shown; how many more there are is said. **Where a plugin lies stays in the engine.**

**What is in a plugin** (`brought.ts`) is read from its card, `plugin.json`, and from the folders that are usual: `commands/`, `agents/`, `hooks/hooks.json`, `monitors/monitors.json`. A card that names commands or helpers itself is followed, and the usual folder is not looked at then.

## From GitHub

**What is taken from GitHub lies where its kind is**, in a folder with a pin. So the four kinds stay clear, and a skill is looked for in one place alone.

**One button for every way in: *+ Add a skill*,** on the page, in the menu and on the deck; *+ Add a plugin* among the plugins. It opens a window in the second layer (`Add` in `Finding.tsx`): the link on top, for most who come know which one they want; under it the search by a word; last, one of one's own (`New.tsx`). A link that is pasted is looked at at once, one that is typed on Enter or *Look*.

**Four steps, and nothing is in the home before the third.**

1. **Found** (`finding.ts`, `Finding.tsx`) — by a link, to a repository or to a folder in it. Or by a word, in the list of plugins Claude keeps on this computer (`~/.claude/plugins/plugin-directory-cache…json`): the nearest name first, among equals one that was reviewed. Nobody is asked for it. The list is Claude's own note in a form nobody promised; where it is gone, there is no field to search in, and links still lead there.
2. **Looked at** (`fetched.ts`, `Before` in `Finding.tsx`) — git fetches one state of the repository, nothing before it, and of a large one only the folder that is meant and what lies over it, into a scratch folder of the computer; git's own store goes as soon as the files are there. Of one from the list that was reviewed it is **the very state that was reviewed,** not a later one. Of one that nobody reviewed it is the newest: the list names a state there too, and it can be months old. It is read like any plugin, every file of it, and nothing in it is run. The page says who reviewed it, what its licence allows (one that a skill brings itself counts too; where no file holds one, the card's word does: `licenceFor`), what it costs, which programs lie beside its skills, what it would run by itself, what a connector of it would start on this computer (`calls`: a line that was cut ends with three dots, and letters nobody sees are taken out of it), whether a text has a program run as soon as an AI opens it (`atOnceIn`: a line such as `` !`git log` ``, looked for as Claude's own program does, or hooks at its front), whether one hides something — a comment, letters without a width — and whether Claude has one of the same name, or the same single skill, on already. In amber is what wants a look. A repository with several plugins names them, to choose one; one that is a single skill, or keeps its skills in no usual place, is taken for what it is. The look goes on while other pages are open, and stands there when one comes back. Where nothing else is found, those a project keeps for itself are meant, in `.claude/skills` or `.agents/skills`; a link may lead right there. Whether something else has its name in Claude's place already is said too (`isBlocked`).
3. **Taken** (`takeParts`, `borrowed.ts`) — the parts that were chosen, each skill whole, and the files their texts lean on; of a connector that starts a program of the plugin, the folder that program lies in; the licence, and what the plugin says of itself. **Whole or not at all:** what is too large is refused, and so are two parts of one name, for one folder would mix them. Hidden files stay out. **What runs by itself is left out, always** (`onlyChosen`): hooks, watchers, a plugin's own settings, its styles and workflows, and `bin/`, whose programs would stand before others of the same name. What a text leans on comes along, but no skill, command or helper that nobody chose. It is looked for in what was copied, in capitals or small, not in what a text calls it. A skill or a connector that calls a program from there has to do without it. Made aside and moved into its place in one step.
4. **Held** — it stays as it was taken, and nothing in it changes by itself. Whether there is something newer is asked, told, and left to the person (*What's new*, below).

**It lies in the home, in `borrowed/`,** a folder for each, plain files that go along with the home's own git and stay when the repository is gone. Each is a plugin of its own, with a card MY.UX writes, `.claude-plugin/plugin.json`, where Claude wants it: so an AI knows its skills by the plugin's name and two of the same name do not meet. `parts/toolbox/borrowed.json` says of each where it is from, which folder there, which state, and the day.

- **On is one shortcut** to its folder, `~/.claude/skills/<name>`; Claude takes a folder there with such a card for a plugin, and its program names it among its own: in the toolbox it stands once, as borrowed (`besidesBorrowed`). Taken for the first time it is on for Claude, and the page said so before. Codex and Gemini know no plugins, as far as is known: they are given a shortcut for each skill; taken again, they get shortcuts to the skills that are there now, and the ones to skills that are gone go.
- **A part switched off** moves into the folder's own `off/`, where no AI looks, and back as it was. A connector goes from one `.mcp.json` to the other.
- **Taken anew,** with other parts or in a newer state, the one before goes into the computer's bin, and what was switched off stays off. One of the same name from elsewhere is refused, and so is a list of a later form.
- **Out of the home** it goes when asked for twice: its shortcuts, its folder into the bin, its line.

**What stays, and is said before:** a text that has a program run when it is opened is taken as it is. Claude asks its own permissions there.

**What could do harm:** a shortcut in a repository comes as the text it is, never as what it points at; no hook, filter or watcher of a repository runs; a state asked for by a link is a name and no word to git; at most 30 MB and 2,000 files come into the home; and no text can be written so that looking through it stops MY.UX.

## What waits, and what one thinks of it

**Judging a skill is work for an AI, and MY.UX asks none for it.** What a program can say, it says: the licence, the cost, what runs, what hides. Whether a skill is any good for this person is asked of their own AI, in a session of its own, with the subscription they have; no key of theirs is used. The two meet in plain notes of the home, so it works with any AI that can write a file there, also while MY.UX is closed.

- **The brain `brains/Toolbox`** holds a note for each skill or plugin, called as MY.UX calls it: `borrowed/tidy-notes` is `Tidy notes.md` (`careNote`). It stands beside the skill as *My note*. What stands in it under `## What my AI found`, the newest `###` of it, is shown over what MY.UX knows (`Says`, `care.tsx`).
- **`WANTED.md` in it is the list of those that are wanted** (`wantedIn`, `src/shared/borrowed.ts`; `wantedOf`, `care.ts` in the engine): a link to GitHub in a line, and why; a line that is ticked or struck through is done with. What is not held yet stands in the toolbox under *Waiting for me*. MY.UX reads the note and never writes in it: once one is held, it waits no more. An AI that is told of a skill in a chat writes there, and takes nothing itself; the person does, through the same door as always.
- ***Ask my AI*** copies the line to begin with, for one that waits, one that is held, or what is new in one. It is offered where the skill `care-for-my-skills` is in the home, which tells an AI how it goes about it.

**The count at the tab** is what waits: those on the list, and those in which something is new (`waits.tsx`). For it only the home is read.

## What is new

**GitHub is asked when the page is opened, at most every ten minutes, and by *Refresh* at once** (`askNews`, `src/main/bridge/skills.ts`): of each that is held, where its newest state stands. That is the last one that was reviewed, where Claude's list says so of it; else the last there is. A state older than the one that is held is no news. If the repository of one is gone, the others are still asked. Where nothing was new is noted in the program's own place, `news.json` (`keepNothingNew`), so that a start does not fetch those states again.

**Told is only what touches the parts that were taken** (`news.ts`). The newer state is fetched into the scratch folder, just those parts are put together there as they would lie in `borrowed/`, and the two folders are held against each other. Another readme or a new version alone tells nothing. If one is gone, that is said after all the others were asked.

- **Read before it is taken** (`News.tsx`): on top what was not so before and could do harm — another licence, a new program, one that runs as soon as a text is opened, a text that hides something, a connector that leads elsewhere, a part that is gone. Then each file, line by line: what was added, changed, taken out. How a connector is set up is never shown, only what it would start.
- ***Take*** brings those parts in the newer state. ***Stay*** notes that state in the list (`stay`), and it is not told of again; the next one is. Both name the version, *Take 1.2.0* and *Stay with 1.0.0*. Where the maker changed something and left the number, it would tell nobody which is the newer: then none is said (`version` of `News` is null), and they are *Take the new one* and *Keep what I have*.

## One's own out of another's

- **Loose skills** (`loose.ts`) — a skill that lies in an AI's own folder itself, put there by an AI, an installer or a hand, stands under *Not in my home*, called by its folder, for two copies of one bear the same name inside. *Bring it into my home* copies it whole into `skills/`, except for git's own store, because with that in it the home's git would keep nothing of the skill; it puts the one that lay there into the computer's bin, and a shortcut in its place, also where another AI was led to it. Where the bin refuses, all is as it was. A shortcut there that leads to a skill somewhere else is not shown yet.
- **Make it mine** says what it does and asks first, for there is no way back but by hand. Then it copies a borrowed skill into `skills/`, as `my-<name>` in small letters, with that name at its front and nothing else in its text changed, and the licence it came under, and switches the borrowed one off. That one stays as it was taken: so what is new in it is still told, and stands at one's own under *Started as*. Which began as which stands in `borrowed.json`, under `mine`. A skill that leans on files of its plugin outside its own folder does not find them any more.

## On the deck: the load

**The load, and one's own skills as a piece** (`Tile.tsx`, `Load.tsx`).

- **All that an AI reads before the person's first word, by its weight** — in three sizes. Every file of the rules is a grey field, and all that came together a violet one made of its skills, a cell for each, as large as its line has words, and after them one for each command and helper of a plugin; bright is what was ever opened, and those stand first. Its sum is the page's. So one sees what takes the room, and how little of it was used. What is switched off weighs nothing and is not there; the connectors have no words of their own and are not either.
- **What stands under the pointer is said at the foot:** the skill, who brought it, its words, how often it was opened. A press leads to it in the page, a command or a helper to its plugin, a rule opens in the Desk.
- **The fields** (`fields.ts`) fill the room without a gap, each as near to a square as it goes. The room is measured, so a piece fits whatever width the deck gives it. One too small for a name has none; the foot says it.
- **One's own skills alone:** each with how it stands and its switch, the same as on the page, and the way to a new one. Switched on there, a skill takes its place in the load beside it.
- **A plugin alone,** any that brought skills: small, its words and a key for each skill; larger, its cells with their names. It is kept in the home by its name.

## How things hang together

**Only what a skill or its plugin says itself is shown as a link** (`wantsIn`, `src/main/skills/computer.ts`):

- **a connector called by its name** in a skill's text — *the Figma connector*, *Vercel MCP*, `mcp__figma__…`; the name alone is none, for *linear* is a word as well;
- **a word that stands for one:** plugins write `~~design tool`, and their `CONNECTORS.md` says in a table which connectors that may be;
- **two that lead to the same address on the net:** a plugin's connector and one of the account. The addresses stay in the engine.

**What is set up, and what was opened,** Claude notes for itself on this computer: `~/.claude/mcp-needs-auth-cache.json` names the connectors that wait for a sign-in, `skillUsage` in `~/.claude.json` counts how often each skill was opened. Nobody promised either; where one is missing, nothing is said of it — no skill is called unopened because no one counted. A plugin's connector that leads onto the net and is not among the waiting is *unknown*.

## Where everything lies

| What | Where | MY.UX |
|---|---|---|
| the person's own skills | the home, `skills/<name>/` | shows, makes, switches; edited in the Desk |
| what was taken from others | the home, `borrowed/<name>/`, its list in `parts/toolbox/borrowed.json` | takes, switches, bins; shown only to read |
| what an AI thinks of them, and those that are wanted | the home, `brains/Toolbox/` | reads, never writes |
| the plugins one can find | `~/.claude/plugins/plugin-directory-cache…json` | searches it |
| what is looked at | a scratch folder of the computer | fetched by git, gone with the next one and with MY.UX |
| where Claude looks | `~/.claude/skills/` | puts one shortcut there for a skill, or for what was borrowed, that is on, and takes it away |
| where Codex and Gemini look | `~/.agents/skills/` | the same |
| plugins of this computer | Claude's own keeping | asked of Claude's own program, and switched by it; read |
| connectors of this computer | `~/.claude.json` | reads their names, and whether they lead onto the net |
| what waits for a sign-in, what was opened | `~/.claude/mcp-needs-auth-cache.json`, `~/.claude.json` | reads names and counts |
| plugins and connectors of a Claude account, the app's own skills | the account; the Claude app notes them on this computer | reads the app's notes, and the files they lead to; switched in Claude alone |

**In the engine:** `src/main/skills/` — `skill.ts`, one skill read; `mine.ts`, the person's own; `computer.ts`, what lies on the computer; `brought.ts`, what a plugin brings beside skills; `reading.ts`, a file read; `finding.ts`, `fetched.ts`, `borrowed.ts` and `news.ts`, what comes from GitHub; `care.ts`, the list of those that are wanted; `loose.ts`, what becomes one's own; answered in `src/main/bridge/skills.ts`. The names both sides know: `src/shared/skills.ts`, `src/shared/borrowed.ts`.

## What changes outside

**A plugin taken out in Claude, a connector set up or gone: it shows by itself,** and what changed is said at the top for a while — *Seeds is gone.* Nobody tells MY.UX of it, so while the toolbox is shown anywhere, its page or its piece on the deck, it asks every four seconds for **a mark of all that lies outside the home** (`skills.mark()`, `markOf`): a few small files are read, and of Claude's own large one only the connectors' names and the counts, once it was written. Only when the mark is another one does it look again; a note written anew with the same in it is no change. The engine holds what it found for as long as the mark is the same, for a look at all of it starts Claude's own program. It looks again too when the person comes back to the window.

**A button at the top, *Refresh*, looks at once** (`Again.tsx`), and says what is new, or that nothing is.

**What is in the Claude account is as old as the Claude app's own note of it.** The app writes that note now and then, as far as was seen when one comes back to its window, not in the moment something is changed. So a plugin just taken out may stand in the toolbox until then. Nothing in MY.UX can be quicker than that note; it says when it was written, beside a plugin of the account and when there is nothing new.

## The switch

**On is a shortcut, and nothing else.** An AI looks for skills in a folder of its own, a hidden one in the person's own folder. A skill switched on has a shortcut there that leads to its folder in the home; Claude Code follows it, and sees a change to the skill at once. So there is one copy of a skill, in the home, in the open — and *off* takes the shortcut away and leaves the skill as it is. What it writes, and where, stands on the page.

- **On Windows it is a junction,** which needs no rights of its own, as a shortcut to a folder does.
- **Something else of that name in the AI's place is never touched:** the skill says that another is there, and has no switch.
- **A shortcut that leads nowhere** — the home stood elsewhere once — counts as off, and the next *on* makes it anew.
- **A switch is offered for the AIs on this computer:** Claude where there is a `~/.claude`, Codex and Gemini where there is a `.codex`, `.gemini` or `.agents` — of what was borrowed only while a skill of it is in use, for they are given nothing else of it.
- **A skill an AI would never open says why:** no line; a name at the top that is not its folder's, or one the common form of skills does not allow — small letters, numbers, strokes between them, 64 at most.
- **Taken out, the module leaves all of it:** the skills, what was borrowed, the line in `AGENTS.md`, and what is on stays on.

**A plugin of this computer** is switched by Claude's own program (`claude plugin enable`, `disable`), found where programs lie, where its installer puts it, or inside the Claude app, the newest. Without it none is shown.

**What belongs to the account** — its connectors, its plugins, the app's own skills — is shown and not switched: *switched in Claude* opens the account's page in the browser. **It is read from what the Claude app notes for itself, in a form nobody promised:** an update of the app may end that, and then those places are missing and all else stands (`accountSets`, `accountConnectors`). Of these notes, and of `~/.claude.json`, which may hold keys, only names leave the engine, and what a connector can do; never an address, never a key.

## A new one

`New.tsx`: its name — *Water the beds* becomes `water-the-beds` — and its line, with how many words that is at every start. It makes the folder and the `SKILL.md` with both and a title (`makeSkill`), never over one that is there. How it goes is written in the Desk, by the person or their AI. The front of a file, between two lines of strokes, stands there quiet, not as a heading.

## A sentence tried

**Which skill would it open?** The sentence goes to the person's own AI, with the key and the model under API (*Try a sentence*, `docs/the-ai.md`), and only when they press. It is sent what an AI sees at the start: each skill's name and line — the person's own whether on or off, so that one can be tried before it is switched on, and all that is on beside them — and never a skill's text (`src/main/ai/opens.ts`). It answers with a number, or *none*; the skill opens on the page. Whoever went on to something else meanwhile stays there, a new skill half written above all: then the answer is said beside the sentence.

**It is a trial, not the session itself:** there an AI has the rules and the talk before it as well. The sentences offered beside the field are those between quotation marks in the lines of the person's own skills.

## What the module adds

`skills/` in the home, and one line in `AGENTS.md`, so that any AI started there knows of it (`SKILLS_LINE`; `writeSkillsRoom` in `src/renderer/src/modules/adding.ts`). Both shown before they are written.

## How it is checked

- `tests/unit/skills.test.ts` — a skill read, what it names and calls; switched on and off, for each AI alone; something else in the place left alone; a home that moved; what keeps an AI from one; a new one, never over another; what lies on a made-up computer, without a key ever coming along; how things hang together: a word that stands for a connector, one called by its name, one that waits, one that leads where a connector leads, what was opened, and nothing made up where nobody counts; what a plugin brings and what it runs, from its card or its usual folders, nothing outside it; a file read once it was named, and refused where it was not, where a shortcut leads out, where it is no text; the mark of what lies outside, another one once something changed and the same when a note is only written anew; nothing shown where the app's notes are gone or broken; the question which one opens, and its answer read.
- `tests/window/toolbox.spec.ts` — the module read about, added and taken out; a skill made, followed as it is written outside, switched on and off on its line and in its card, opened in the Desk; a sentence tried, and its answer come late; the layers from a kind down to the words, with a hand and with the arrows; folders opened, closed over what is looked at, and found as they were left; a plugin with all it brings and runs, its files read, switched by a made-up Claude (`tests/skills/claude.cjs`); what a connector can do; in three small windows no layer over another; the load on the deck, what is said at its foot, a skill switched on there and found in it, a plugin alone; a plugin taken out outside, gone by itself and said, and the button; the deck and the menu's way in.
- `tests/unit/borrowed.test.ts` — from GitHub, with git itself against a made-up one (`tests/github/github.ts`): the list searched, a link read; one plugin among several, a single skill, skills in no usual place; only the folder that is meant fetched; its licence, what it hides; only what was chosen taken, with what it leans on, nothing that runs by itself or that nobody chose, however a text names it; what runs with a text that is opened; again, and the one before in the bin; another's of that name refused; the shortcuts for each AI; a part off and on; taken out; a shortcut in a repository that leads nowhere; one that is a skill and brings more, those in a hidden folder; what a connector starts, its program brought along; what runs with a text or hides in one, wherever in it; a skill of many files, and what is refused instead of cut.
- `tests/window/borrowed.spec.ts` — the same with a hand: found, looked at in the state that was reviewed while the repository went on, one that nobody reviewed in its newest, read, taken, held, switched, taken anew, taken out; by a link, pasted, and left while it is on its way; one that starts a program here; a switch by the keyboard; without Claude's list.
- `tests/unit/newer.test.ts` — with git itself: what is new only where it touches what was taken; changed, new and gone, a part that is off among it, what could do harm by itself, each file as it was and is; taken, with what was off still off; one the person stays with; the list read, and what waits on it; a loose skill brought home for both AIs, never over one's own, and as it was where the bin refuses; one made one's own; one that was cloned, without git's own store.
- `tests/unit/toolbox-asked.test.ts` — the requests themselves, Electron stood in for: what is new found though one repository is gone, and nothing fetched twice; how often Claude's own program is started; a list with a link nobody can read; what stands in the way of a shortcut.
- `tests/window/newer.spec.ts` — the whole way with a hand: one an AI put on the list while MY.UX was open, with what it found, and the line copied; taken; what is new read line by line, left, and the next one taken; the count at every step; a loose skill brought home, one made one's own, both asked first.
- `tests/unit/toolbox.test.ts` — the page without a window: the words before the first one, for which AI, and the same on the deck; its sentences for one and for many; a connector that starts a program here; a place in the page by its word; nothing of what is new where another is added.
- `tests/unit/fields.test.ts` — the fields: each as large as it weighs, none over another, the room filled.
- **No check looks at a person's own places:** `launch()` hands every window a scratch place of its own (`MYUX_PLACES`), and `tests/skills/places.ts` fills one as a computer with Claude on it.

**Tried by hand** on 29. and 30.12.2026, on a Mac, with GitHub itself: three skills of a plugin of seven, looked at in 1.4 seconds; Claude's own program named the borrowed folder with those three. A skill held in a state of three months before, and what was new in it read line by line.

A session of Claude opened a borrowed skill, and read the note on it first, led there by a line in the home's `AGENTS.md`.

**Not tried yet:** a borrowed skill given to Codex or Gemini, and whether Claude takes a junction for such a folder on Windows; Claude's own program on Linux and Windows; the notes of the Claude app on Windows, looked for in the same folders of its `AppData`.
