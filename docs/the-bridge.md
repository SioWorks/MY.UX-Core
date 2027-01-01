# The bridge, and notes, safely

**The bridge is the one list of requests the window may make** (`src/shared/bridge.ts`). The window is given that list and nothing else — `window.myux`, put there by the preload (`src/preload/index.ts`). The engine answers it (`src/main/bridge/`, a file for each subject); a web version later answers the same list, and the window does not change.

| Request | What it does |
|---|---|
| `home.current()` | where this computer's home stands: none, missing, or ready |
| `home.make()`, `home.open()` | the first run's two buttons (`docs/the-home.md`) |
| `home.disconnect()` | this computer forgets where its home is; what is on its way into it — a repository, a push — is ended first, the watch with it. The folder is not touched |
| `brains.list()` | the brains of the home, A to Z |
| `brains.make(name)` | a new, empty brain — never over one that exists, or one differing only in capitals |
| `brains.holds(name)` | what goes along when a brain is deleted: its notes, its other files, whether it holds a git history, how many notes elsewhere point into it |
| `brains.trash(name)` | a brain, its whole folder, into the system's bin — a real folder right under `brains/`, never `brains/` itself, never a shortcut |
| `notes.list(brain)` | every note and folder in one brain; a note with when it last changed — for showing, never for saving |
| `notes.read(path)` | a note's text, and the fingerprint it was read at |
| `notes.look(path)` | opens a note for the person to see: the same, and its text as they last saw it — nothing, for one never met. From now on it is seen as it stands (`docs/the-desk.md`: *What changed outside*) |
| `notes.save(path, text, basedOn, why)` | saves a note over the fingerprint it was read at; `null` for a new note. **`why` — a few words — is given when it is not the person who writes,** and marks what is written until it is accepted (`docs/the-desk.md`) |
| `notes.written()` | every file with such marks that is there: each place, with what stood there before and why |
| `notes.accept(paths)` | takes the marks off these files; the files are not touched |
| `notes.all()` | every note of the home: those at its top — the foundation among them — then every brain's; for links, the `[[` picker and search. Names alone: when each changed is `notes.list`'s to say |
| `notes.measure()` | how many words every note of the home holds, and which of its links lead nowhere, each with its line. Every note is read once, then only one that changed (`docs/the-desk.md`: *On the deck*) |
| `notes.differs(paths)` | how these notes differ from how they were last seen: made since, or each place that changed, as `notes.look` tells it; forty at most. **None of them counts as seen by it** |
| `notes.search(query)` | every brain searched: notes whose name holds the words first, then the lines that do, three a note, sixty at most; two letters at least |
| `notes.pointedFrom(path)` | every note that links to this one, by path or by name, with the line |
| `notes.makeFolder(path)` | an empty folder inside a brain |
| `notes.move(from, to)` | moves or renames a note or folder inside the brains, and mends every link that led to it; says where it stands now, how many links were written, in which notes, and in which they could not be |
| `notes.trash(path)` | a note or folder into the system's bin |
| `choices.read()`, `choices.switchPart(id, on)` | the parts switched off, kept in `my.ux.json` with everything else it holds (`docs/the-plug.md`) |
| `choices.addModule(id, added)` | a module named in `my.ux.json` as added to this home, or no more; what it writes into the home goes through `notes.save` |
| `choices.setProfile(picture)` | which of the pictures in `look/profile/` is the person's own, or none, kept in `my.ux.json` |
| `choices.setLook(look)` | the look — a palette's name or *auto*; light, dark or as the computer; the picture behind, how soft, how quiet — kept in `my.ux.json` (`docs/the-look.md`) |
| `choices.setModel(use, model)` | which model a use of the AI asks, kept in `my.ux.json`; only models MY.UX knows (`docs/the-ai.md`) |
| `choices.setColour(path, given)` | the background and the text a file or folder is given, of the eight; `{}` takes them away. Only for what is there, a note or a folder inside a brain; the file is not touched. `notes.move`, `notes.trash` and `brains.trash` take the colours along by themselves |
| `choices.setOrder(folder, names)` | puts what is in a folder of the brains in this order, by name, kept in `my.ux.json`; `null` puts it A to Z again. No file is touched. `notes.move`, `notes.trash` and `brains.trash` take the order along by themselves |
| `choices.setDeck(pieces)` | the pieces on the deck, in their order: each with its part, what of it, its size, or that it was taken off; kept in `my.ux.json` (`docs/the-deck.md`) |
| `choices.follow(from, to)` | a note renamed outside MY.UX and known again: its colours and its place go along, once it is gone from the one place and there at the other |
| `choices.onChange(listener)` | `my.ux.json` was written, by whomever: MY.UX, a hand, git with what was chosen on another computer |
| `update.here()` | the version of MY.UX that is here, and what became of an update just before this start (`docs/the-update.md`) |
| `update.look()` | the newest version released, what it brings, and what stands in its way; GitHub is asked for it now |
| `update.now()` | closes MY.UX, for the starter to put the version shown in place |
| `update.page()` | MY.UX's page on GitHub, in the computer's own browser |
| `look.choosePicture()` | the file window, for a picture; the one chosen kept in the home's `look/` as a JPEG no wider than 2880 points; its path, or nothing when the window is closed. A file that is no picture is refused: *not-a-picture* |
| `look.chooseProfile()` | the same for the person's own picture: the square in its middle, 512 points wide, kept in `look/profile/` (`docs/the-bar.md`) |
| `look.profiles()` | the pictures kept there, the last chosen first |
| `look.picture(path)` | a picture in `look/`, or in its `profile/`, as the window may show it (a `data:` address — the window loads nothing from disk itself) |
| `notes.foundation()` | the foundation in the order it is read: CLAUDE.md, CLAUDE.local.md, AGENTS.md, and every file they bring in with `@`, four deep — each with what brings it in, its words, whether it is there, and whether it lies outside the home |
| `notes.makeFoundation(why)` | AGENTS.md and CLAUDE.md, where neither is there; a CLAUDE.local.md stays as it is |
| `clipboard.read()` | the words on the computer's clipboard, for *Paste* in a text's menu (`docs/the-look.md`) |
| `own.read()` | MY.UX's own README.md, AGENTS.md and CLAUDE.md, with its version, and what changed in each since it was last seen (`docs/the-desk.md`) |
| `own.seen(names)` | these of the three were seen as they stand now; nothing is written to them |
| `own.workshop()` | whether this MY.UX is the workshop, worked on beside the one that is used (`docs/the-home.md`) |
| `ai.state()` | the keys there are — how each begins and ends, how it did when last used — and where this computer would lock one. Never a key |
| `ai.addKey(ai, key)`, `ai.removeKey(ai)` | a key tried with its AI, locked and kept on this computer; taken off it |
| `ai.keysPage(ai)` | the maker's page for keys, in the browser: an address from MY.UX's own list, never one the window names |
| `ai.correct(text)` | the text corrected by the model chosen, or why not (`docs/the-ai.md`) |
| `ai.describe(repository, files)` | the words for a commit of these files: the engine lays out what they change and sends that, and nothing where it looks like a key is in it |
| `ai.release(repository)` | the words for a version of it, from the words of the commits since the last one, laid out by the engine too |
| `ai.opens(sentence)` | which skill a sentence would open, or none; the sentence is sent, and each skill's name and line, laid out by the engine (`docs/the-toolbox.md`) |
| `github.room()` | what of the repositories' room the home holds: the folder, the list, and whether the home's own git leaves the folder out — nothing, where the home is in no git (`docs/the-github.md`) |
| `github.makeRoom()` | makes what is missing of it; what is there stays as it is |
| `github.all()` | the home itself, where its git goes to GitHub; the repositories on the list, each with whether its folder is here, or it is only followed; the one on its way, and how far; the last that did not come, and why |
| `github.offers()` | what the person has on GitHub to choose from: their own, those they forked, those they gave a star; asked through gh, refused with *no-gh*, *gh-sign-in* and the like |
| `github.news()` | how many commits are new in the originals of the forks last listed there, by the fork's link |
| `github.follow(link)` | puts a repository on the list without its files; refused with *no-link*, *listed*, *home-itself*, *own-programs* |
| `github.fetch(link)` | fetches the repository a GitHub link names into the home, and answers when it is there whole, or why it is not: *no-link*, *listed*, *home-itself*, *busy*, *no-git*, *not-found*, *sign-in*, *offline*, *files*, *stopped*, *list*, *own-programs*, *git*, or a guard's own no |
| `github.stop()` | ends the one on its way, and answers when nothing of it is left; one that did not come is let go of |
| `github.forget(name)` | takes a repository off the list; refused while its folder is here |
| `github.stand(name)` | how a repository stands, or the home itself, named `.` — here and in what follows: its last commit, files to commit, commits to push, and what GitHub said last |
| `github.ask(name)` | the same, GitHub asked first where its branch stands; nothing is written into the repository |
| `github.inside(name)` | what is in it: its last commits, what an AI reads that starts there, its README |
| `github.newest(name)` | gets what is new on GitHub into it; refused, *in-the-way* or *apart*, where the person's own work is there |
| `github.changes(name)` | what waits to be committed, file by file, and whether the repository has checks of its own there |
| `github.commit(name, files, words, seen)` | commits these files under these words; held back, with where, when something new in them looks like a key, unless `seen` is the mark of just that |
| `github.lines(name, file, commit)` | what changed in a file that waits, line by line; with a commit named, what that one did to it; nothing is written by looking |
| `github.undo(name, file)` | puts a file back as the last commit has it; what stood there goes into the computer's bin |
| `github.takeBack(name, commit)` | takes the last commit back while GitHub does not have it: its files wait again, its words are handed back |
| `github.history(name, from, after)`, `github.inCommit(name, commit)` | the commits, thirty at a time, the last one first; and what one of them did |
| `github.outgoing(name)` | what a push would take along, and where to |
| `github.push(name, shown, seen)` | pushes what was shown, up to its newest commit, to the place and the branch that were shown, never by force; refused, *changed*, where the repository is on another by now; held back as a commit is |
| `github.about(name, again)` | what GitHub knows of it beside its commits: its checks, what is live, its releases, what is new in the original of a fork; asked anew when the last answer is old, or `again` |
| `github.showFolder(name)`, `github.showPage(name, of)` | shows its folder where it lies, never opened: a Mac starts a folder whose name ends in `.app`; and opens its page on GitHub or one GitHub named — *the release*, *what is live*, *the original*, *what is new in it* — with the computer's own programs; the window hands over no address |
| `github.checks(name)`, `github.whyFailed(name, check)` | the checks of the version GitHub shows first, one by one; of one that failed the lines that say why |
| `github.runAgain(name, check)`, `github.showCheck(name, check)` | has GitHub run one again; opens its page. A check is named by what `checks` called it, and only one that was told is taken |
| `github.proposals(name)`, `github.proposedLines(name, number, file)` | what an AI or a person proposes for a repository on GitHub; what one would change in a file |
| `github.takeIn(name, number, upTo)`, `github.turnDown(name, number, back?)`, `github.showProposal(name, number)` | takes one in there, up to the commit that was shown and nothing added since; turns one down, or takes that back; opens its page |
| `github.fromOriginal(name)` | has GitHub bring what is new in an original into the person's copy there |
| `github.releases(name)`, `github.publish(name, wanted)`, `github.showRelease(name, id)` | the versions, what came since the last, and the number a next one would have; publishes one of what was shown, or lays it ready as a draft; opens its page |
| `github.takeOut(name)` | puts a repository's folder into the computer's bin and takes it off the list; on GitHub nothing changes |
| `github.year()` | the person's last twelve months on GitHub, day by day |
| `github.who()` | whoever is signed in to GitHub in gh, or what is missing: the program, or anybody in it |
| `github.signIn()`, `github.signInPage()`, `github.signedIn()`, `github.stopSignIn()`, `github.signOut()` | begins, and answers with a one-time code; puts it on the clipboard and opens GitHub's page for it; answers when it is done; gives it up; signs out again, git and a terminal along with it. No password and no sign-in passes the bridge |
| `github.nameMe()` | tells git on this computer whose commits these are, as GitHub knows the person; only what it does not know |
| `github.loose()`, `github.create(wanted)` | the folders among the repositories that are on no list; a new repository on the person's GitHub, empty or for one of them, private unless `isPublic` |
| `github.gitPage()`, `github.ghPage()` | opens the page where git, and gh, are had; the addresses are fixed in the engine |
| `github.onChange(listener)` | tells the window how the repositories stand, at every step of one on its way |
| `skills.room()`, `skills.makeRoom()` | whether the home has the folder for the person's skills; makes it (`docs/the-toolbox.md`) |
| `skills.look(anew?)` | all of it as it stands: the person's own skills and for which AI each is on, what came with a plugin or the Claude app and the names of its files, the connectors by name, the AIs on this computer; what lies outside the home may be a few seconds old, unless it is wanted `anew` |
| `skills.mark()` | a mark of what lies outside the home, another one once something of it changed; nothing of what it was made from is told |
| `skills.read(from, file)` | the text of a file of the person's own skills, or of a plugin, by its number: only one that `skills.look` named, refused as *outside* otherwise; and how many letters of a very long one were left out |
| `skills.can(connector)` | what a connector of the account can do, as the Claude app noted it |
| `skills.make(name, line)` | makes a skill in the home; refused with *name*, *exists* |
| `skills.switch(folder, ai, on)` | puts the shortcut to it where that AI looks, or takes it away; refused with *exists* where something else of that name stands. Like all that switch or move something here it answers with nothing more: `skills.look` tells how it stands |
| `skills.plugin(id, on)` | has Claude's own program switch a plugin of this computer |
| `skills.find(words)` | searches the list of plugins Claude keeps on this computer: the first sixty, how many there are, and of how many |
| `skills.lookAt(wanted)` | has git fetch one state of a repository into a scratch folder and says what is in it, what its connectors would start, and whether something else has its name where Claude looks: one of the list, one by its link, one inside what is looked at, or a borrowed one. Nothing comes into the home. Its files are read by `skills.read("looked", …)` |
| `skills.take(parts)` | takes these parts of it into `borrowed/`, on for Claude; refused with *exists* where another's of that name is, with *same-name* where two of the parts bear one, with *too-large*; `null`, the same parts that are held, in the newer state that is looked at |
| `skills.news(anew?)` | asks GitHub whether what is held is still the newest, at most every ten minutes unless it is wanted anew; answers with in how many something is new, and `skills.look` tells what. Where one could not be asked for it says why, and what was found of the others is told all the same |
| `skills.both(file)` | a file that is another one in the newer state that is looked at, as it was and as it is; only one that was told of, and no connector |
| `skills.stay(box)` | stays with what is held: that newer state is not told of again |
| `skills.waits()` | how many wait on the list and in how many something is new, for a count; GitHub is not asked |
| `skills.bring(ai, folder)` | a skill that lies loose in an AI's own folder comes into `skills/`; the one that lay there goes into the bin, and a shortcut takes its place |
| `skills.own(box, part)` | a borrowed skill copied into `skills/` under a name of its own, and the borrowed one switched off |
| `skills.box(box, ai, on)`, `skills.part(box, part, on)` | switches a borrowed one by its shortcut, or one part of it within its folder |
| `skills.throwOut(box)` | takes a borrowed one out: its shortcuts, its folder into the bin, its line |
| `skills.onGitHub(box)` | opens what is looked at, or a borrowed one, on GitHub, at its state; the address is put together in the engine |
| `skills.account()` | opens the page of the Claude account where the rest is switched; the address is fixed in the engine |
| `onChange(listener)` | every change in the brains, in `skills/` and `borrowed/`, and to a note at the home's top, from anyone: MY.UX, an AI, git. One without a path: anything may have changed |

**Inside a brain only:** a folder is made, and a note or folder moved or binned, below `brains/<brain>/` — never `brains/` or a brain itself, which only `brains.trash` takes. A folder is never moved into itself, and no path inside the home may grow past 200 characters by a move; one that is longer already, somewhere else, holds nothing up. **Moves, and what goes into the bin, are done one after another,** and whether the new place is free is looked at again right before the move: reading a large home takes a while, and nothing is ever moved over a note that came meanwhile. **A move opens only the notes whose links it has to write.** MY.UX remembers the links of every note (`readAll` in `src/main/notes/measure.ts`) and reads a note again if it changed on disk since. In a home with 2,150 notes, on a busy Mac, a rename took about 0.4 seconds, and 2 to 5 when it opened every note. The first one after the home was opened took 2 to 4.

**Paths are always inside the home, written with `/`** on every system: `brains/Work/today.md`. **Answers are results, not errors:** `{ ok: true, value }`, or `{ ok: false, reason }` with one of the reasons the list names — the window says each in words (`src/kit/words.ts`). **The computer's own no is one of them:** a file in use, a full disk, no right to write there.

## The guards

`src/main/disk/guard.ts`, used by `src/main/notes/notes.ts`. **The engine trusts nothing the window sends.**

- **Only MY.UX's own window may ask** — the main page of one of its windows, nothing embedded — and what it hands over is checked for its kind before anything else.
- **Inside the home only.** Each name of a path is checked; `..`, `.`, empty steps, a `/` at the start, and `\` are refused. **Shortcuts (symlinks) are followed:** where one leads out of the home, it is refused. A shortcut to another note of the home stays one: what it leads to is written. Hidden names (`.git`) are neither listed nor written.
- **Names every system can hold:** none of `< > : " / \ | ? *` or control characters; no name ending in a dot or a space; none of Windows' reserved names (`CON`, `PRN`, `AUX`, `NUL`, `COM1`–`9`, `LPT1`–`9`), with or without an ending; at most 255 characters. **A path inside the home is at most 200 characters**, leaving room for the home's own place under Windows' 260.
- **A new note never shares its name with a neighbour that differs only in capitals,** or only in how its letters are composed — macOS and Windows take those for one.
- **Text only:** UTF-8, no zero byte, **at most 5 MB**. The invisible mark some Windows programs put before the first letter is kept. A note is a `.md` file.
- **A save names the fingerprint it read** — SHA-256 of the note's bytes, not a time, since git and copying change times. **A note that changed since is refused, never written over:** it is looked at again right before each try to swap the new text in. Saves are done one after another, so of two based on the same fingerprint the second is refused; and a note is moved between two of them, never within one.
- **What is being written is finished before MY.UX closes:** a note saved a moment before, and the marks that follow what was typed; a move, with every link it mends (`finished` in `written.ts`); a commit, one taken back, a file put back (`finished` in `committing.ts`).
- **A save is whole or nothing:** written beside the note under a hidden name, then swapped in (`src/main/disk/swap.ts`, which `my.ux.json`, the picture behind and this computer's record use too). Who may read and write the file stays as it was, on macOS and Linux. **On a Mac the Finder's coloured tags stay too:** the hidden file begins as a copy made by the Mac's own `/bin/cp`, because Node leaves the tags behind when it copies a file. It takes about two milliseconds. If that copy can't be made, the note is saved without its tags. **On Windows a file just written may be held a moment** — by a virus scanner, the search indexer, a reader — and the swap or a move refused; it is tried again, a little later each time, for about two and a half seconds. The bin is asked in the same way (`onceFree`): Windows refuses a folder while a program looks into it, as git does into a repository. **What this computer keeps for MY.UX** is read the same way (`src/main/disk/kept.ts`): there and not to be read, it is never taken for empty and written over. *(GitHub's Windows check lost a picture's save to it once.)*

## The watch

`src/main/notes/watch.ts`. **The whole home is watched, not single files** — an editor that saves by renaming a new file over the old one leaves a watch on a file looking at nothing. A change in the brains, in `skills/` or `borrowed/`, or to a note at the home's top is told to every window once it has settled (120 ms), with whether the thing still exists. Hidden names — the saves' own swaps among them — are not told. `my.ux.json` is told apart, to `choices.onChange`: nothing in the brains is read anew for it. **`github/` is left out of the watch itself,** not only of what is told: Linux watches folder by folder, and a repository with its tools installed holds thousands.

**Where the computer cannot say what changed, that is told too:** Windows loses count when much changes at once, as when git brings a hundred notes, and says only that something did. It is told as a change without a path, and everything is looked at anew, the open note too. **A watch that breaks off begins again,** after a second, then five, then every half minute, and what changed meanwhile is told the same way. A folder this person may not read ends the whole watch on Linux: there it is left out.

## Listing

**One change on disk makes several parts ask for the same lists at once.** Asked while a look is under way, they share the one that follows it (`oneLook` in `notes.ts`): never the one under way, for it may have passed a folder before the change. No list is kept beyond that. **A folder that went meanwhile, or that may not be read, is passed over** and takes nothing from the others; a brain that may not be read at all says so when it is opened.

## How it is checked

- **The guards' own tests** (`tests/unit/`, Vitest; `npm test`): names, paths in every system's forms, shortcuts leading out, text, fingerprints, clashing names; listing, reading, saving, refusing. On Windows the shortcut test is skipped: making a shortcut there needs rights a plain account lacks.
- **Through the window** (`tests/window/home.spec.ts`): the brains and a brain's notes listed; a note read, saved, changed from outside — the change arriving in the window — and the old save refused with nothing written; a way out, and something that is not a path, refused; a new note made.
- **The window holds nothing but the list:** `tests/window/window.spec.ts` reads `window.myux`'s names, every request of every group.
