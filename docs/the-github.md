# GitHub

**Every repository a person works on, in one place: in their home, on GitHub, out in the world** — a module with a tab of its own, in `src/parts/github/`. A person adds it to their home from the modules page (`docs/the-plug.md`); until then nothing of it shows. **It holds** its room in the home, and a repository fetched into it, chosen from what the person has on GitHub or by its link, or made new; one only followed, without files; a fork with its original; what waits on each way, and from all of them on top; commit and push, a look inside before both, the history; why a check failed; what others propose; versions published; the person's year; signed in and out from the page.

**It holds repositories, not projects.** What a person works on, on GitHub or not, is a matter of its own, for a module of its own later. That one can then point to repositories here.

**MY.UX holds the tool; everything added is in the person's home.** So two people with the same MY.UX hold different repositories, and an update of MY.UX touches none.

## Where everything lies

| What | Where | Goes with the home |
|---|---|---|
| the module | MY.UX: `src/parts/github/`; in the engine `room.ts`, `fetching.ts`, `standing.ts`, `github.ts`, `offers.ts` (what there is to choose from), `waiting.ts` (what waits to be committed), `committing.ts`, `looking.ts` (a look inside, the history), `pushing.ts`, `secrets.ts` (the look for keys), `signing.ts` (signed in), `creating.ts` (a new repository), `checking.ts` (why a check failed), `taking.ts` (what others made), `releasing.ts` (a version), `year.ts` (the person's year), `repository.ts` (from a name to its folder), and the programs they ask, `git.ts` and `programs.ts` | — |
| the list of what was added | `parts/github/github.json` | yes |
| a repository's files | `github/<name>/`, with a git of its own | no: it is fetched again from GitHub |
| notes on a repository | `brains/`, like any note | yes |
| the sign-in to GitHub | this computer, in git and in gh | never |

## The room

**The folder, the list and the line for git** are made by `src/main/github/room.ts` when the module is added, and only what is missing of them: `github.room()` says what is there, `github.makeRoom()` makes the rest (`docs/the-bridge.md`). What it writes is shown on the modules page first.

- **The line in `.gitignore`, first:** `/github/`, where the home is in git — its own repository, or a folder of a larger one. Without it the home's git takes each repository for a pointer and keeps none of its files. It goes to the end of what stands there, in the file's own line ends; a file that leaves `github/` out already, however written, stays as it is. **A home in no git gets no hidden file.** One that comes into git later is asked for the line on the modules page, and gets it whenever the room is made again.
- **The folder,** `github/`. A file of that name, a neighbour differing only in capitals, or a shortcut leading out of the home is refused, and said.
- **The list,** `{ "format": 1, "repositories": [] }`. One that is there is never written over.

**And one line in `AGENTS.md`, so that any AI knows what the folder is** (`writeRoom`, `src/renderer/src/modules/adding.ts`): *"`github/` — my repositories from GitHub, each with a git of its own. Read its own rules before you work in it, and commit there, not in this home."* An AI started in the home would take a repository's changes for the home's own otherwise. It stands in the person's own voice, in the list that says what lies where, right under `parts/`; where there is no such list, as a module's line does; in `CLAUDE.md` where that is all there is. It is marked as what MY.UX wrote until the person accepts it. **Told in the person's own words, it is told:** any line that names `github/` counts, and is left as it is.

**Git keeps no empty folder, and the line leaves this one out:** a home cloned onto another computer has the list and no `github/`. So fetching makes the room first.

**The watch leaves `github/` out** (`src/main/notes/watch.ts`). With its tools installed one site held about 2,400 folders; Linux watches a home folder by folder.

**Taken out,** the module's tab and tile go. The folder, the list and both lines stay: the repositories are the person's, and what the lines say still holds.

## Fetching

**A GitHub link is pasted, and the repository arrives in `github/`, on the list** (`src/main/github/fetching.ts`). One comes at a time.

- **The link** (`onGitHub`, `src/shared/github.ts`) — read in every way GitHub gives one: the repository's page or any page in it, the addresses behind the green button, SSH's among them, `owner/repository`. All become one: `https://github.com/owner/repository`. A name and a password standing before the address are left behind. An SSH link is fetched over HTTPS too; a person whose git always goes over SSH has told git so (`insteadOf`), and that holds.
- **Aside first, then in its place.** Git clones into a hidden folder in `github/`, `.<eight signs>.<the program's number>.myux-coming` (`src/main/disk/coming.ts`); only when all of it is here is it renamed into its place, and then put on the list. **So a repository is there whole or not at all:** stopped, refused, the line broken, the list not writable — what came is cleared away. MY.UX closed meanwhile ends git first (`will-quit`). After a crash the next start clears what it finds (`clearAside`). **It leaves what another MY.UX is still fetching.** MY.UX deletes such a folder only when the program named in it no longer runs, or when the folder is more than a day old. Up to 0.3.5 the name had no number in it, so for those MY.UX goes by the age.
- **That it sets out is told before git begins,** and waited for. A small one is here sooner than that is said; then the page never heard that it had begun, the field stayed open and busy, and the next link put in was lost.
- **Its folder** has its name. Where that is taken by something else, or is no name every system can hold (`.github`), its owner's stands before it: `orchard-beans`. Nothing that is there is ever written over. **A folder that holds the repository already** — its own `.git/config` says where it came from — is put on the list as it stands: so a repository moved there by hand joins by its link.
- **Such a folder brings its own settings of git along, which no clone does,** and with them git would start a program at the first look: a filter, a way to ask for a password, one for signing (`startsNothing`). They are read as a file, which starts nothing, and the folder is refused, *own-programs*, before it is on the list or gets its place on GitHub; so is one whose git lies elsewhere. Git LFS by its own name is let through, and so are hooks, which are switched off for every call.
- **On the list and not here** — a home on another computer, a folder thrown away: its card says so, *Download* brings it back into the same folder, *Remove from the list* lets go of it. Only one that is not here can be taken off, so no file ever goes with it.
- **The list** is read anew before each write, and written whole. What it holds beside names and links stays, and so does a line this MY.UX cannot use. A list of a later form, or one that is no JSON, is refused and left alone.

**Git is asked in one place** (`src/main/programs/git.ts`; how a program is found, started and ended, `programs.ts`): the computer's own, with the person's own settings and sign-in. MY.UX brings no git and sees no password.

- **Found** on the computer's path and in the places it is usually put, since a program opened from the Dock knows few. A Mac without Apple's tools has a `git` that only opens a window to install them: that one is not taken for git.
- **Nothing it asks can hold it:** no question in a terminal, no window for a password; a line quiet for a minute is given up.
- **Nothing a repository brings is run:** hooks are switched off for every call, whatever the person's settings say, and so is a watcher a repository names. Repositories inside a repository are not fetched along.
- **Stopped,** git and all it started are ended together, or its helpers would go on.
- **Why it did not come** is read from git's own words, asked for in English (`whyNot`), and said in plain ones (`GITHUB_REFUSED`, `src/kit/words.ts`). It stands under the field with the link still in it, also after another page was open, until it is let go of. **GitHub answers the same for a repository that is not there and for a private one it may not show,** so MY.UX says both.

## The choice

**What the person has on GitHub, to choose from** — `github.offers()`, in `src/main/github/offers.ts`; on the page the panel under *+ Add from GitHub* (`Add.tsx`).

- **Asked when the panel is opened, never by itself,** through gh as all that GitHub knows (below), with two questions that only read (`LISTS`): what is theirs and what belongs to an organisation they are in, the one changed last first; and what they gave a star, the last one first. A hundred at a time, five hundred of each at most; where GitHub has more, the count says *500+*. A list that breaks off halfway is no list.
- **Three columns, *Mine*, *Forked*, *Starred*,** each with its count, each scrolling in itself; a kind there is none of has no column. **Starred is what has the person's star on GitHub;** a star on one's own shows it once, among one's own. A row says the name, before it the owner where that is not the person, whether it is private or at rest, where it was forked from and how much is new there, what it says of itself, when it was changed; one followed says whose it is and its last version. What is in the home says so in green, and so does the home itself, and what is on the page; every other has its button: *Download*, or for one followed *Add without files*.
- **What is new in the originals comes a moment later** (`github.news()`), for the hundred forks changed last, twenty in a question; the lists stand meanwhile. One GitHub cannot compare claims nothing.
- **One field for both.** Words narrow the columns, by the name, the owner and what a repository says of itself; a link is fetched as before. Where one repository is left over, Enter does what its button does. Words that nothing answers to are taken for a link, so `owner/repository` of somebody else's goes too.
- **The list last told is kept while the window lives,** and shown at once the next time, while GitHub is asked anew. It is never written down.
- **Without gh, or with nobody signed in there,** the field stands alone, for links, with the one sentence that says what is missing.
- **In a low window the panel itself scrolls.** It did not at first: the second column lay under the window's edge, and a check that moved the page by a script passed all the same. The check turns the wheel now, as a hand would.

## Followed

**A repository can be on the page without its files** — `github.follow(link)`, `src/main/github/fetching.ts`. Its line on the list says `"followed": true`, beside its name and its link, so it travels with the home; an older MY.UX reads it as one not on this computer. It gets the name its folder would have. No git is asked for it, but where there is one the home itself is refused, and a repository whose files are here already is put on the list as it stands.

- **Fetched later,** it is a repository like the others, in its place on the list; the mark goes. Files that came by hand count too: what is here is here, whatever the list says.
- **Its card** (`Followed.tsx`) has the one stop out in the world, with the eye: its last version, or without one when it was last changed. Opened: its last releases, *Download*, its pages, *Remove from the page*. Its checks are not shown; they are its own people's business.
- **Several, one right after the other,** each go through: the panel waits for none of them, and pressed twice is one wish. The list itself is read and written by one at a time (`alone`). Before, a press that came while the first was still being written was passed over without a word; GitHub's Windows was slow enough to show it, 25.12.2026.
- **They stand under those with files,** on the page and on the tile, or a handful of them would bury the person's own.

## How a repository stands

`src/main/github/standing.ts` — asked for each repository by its name on the list; the window hands over no folder and no address.

- **What waits here** — `github.stand(name)`: files changed, new or gone since the last commit, the first six by name, **counted as the commit's tray shows them:** a repository lying inside is none of them, a file moved is one gone and one new; the last commit by its number, which alone tells of one made and pushed at once; commits, **on any branch,** that no branch of GitHub has, as this computer knows them; the branch, where it is another than the one GitHub shows first.
- **What GitHub has** — `github.ask(name)`: GitHub is asked where the branch stands, and nothing else (`git ls-remote`). The answer is kept while MY.UX runs. **Before it was asked, nothing is claimed of it.** A commit there that this computer has not got means *new there*, without a number: nobody can count what is not here. Not reached, or not shown to this computer, is said at GitHub's stop, and what is known here stands all the same.
- **Looking writes nothing into a repository and locks nothing in it,** for an AI may be at work there: git is told to note nothing down (`GIT_OPTIONAL_LOCKS`), and GitHub's answer is not put into the repository.
- **A folder that is no repository is not taken for the home around it:** git may not look above `github/` (`GIT_CEILING_DIRECTORIES`).
- **Waiting for GitHub, git stands outside the repository's folder** (`askFar`): Windows lets nobody move or throw away a folder a program stands in. A look at the folder itself holds it for some milliseconds.
- **Four questions at once to this computer, four to GitHub,** the rest in turn. GitHub has twenty seconds.

**Get the latest** — `github.newest(name)`, the one request that changes a repository's files: what is new is fetched, then put in only where that is a plain step forward. A file changed here that it would write over is refused, *in the way*, and stays as it is, also one git leaves out (`.gitignore`): it is the person's all the same; where both sides went on, *apart*, MY.UX joins nothing. Its hooks do not run. MY.UX closed meanwhile lets the step end that writes files.

**What is in it** — `github.inside(name)`: the last six commits, those that wait marked, and how many there are; its README, 20,000 characters of it; and what an AI reads that starts there.

**What an AI reads there** (`startReads`), from Claude Code's own page on its memory, read 24.12.2026: it reads every `CLAUDE.md` from the folder it starts in upwards, the outermost first — so the home's rules, then the repository's — and **an `AGENTS.md` only where no `CLAUDE.md` stands in the folder or above it,** or one brings it in. A home has a `CLAUDE.md`; so a repository with an `AGENTS.md` alone is passed over by Claude, and the page says so, with the line that mends it. Codex, by its own guide, begins at the repository and does not look above it: the home's rules are marked as Claude's.

## The home itself

**A home whose own git goes to GitHub is a repository too, and stands first on the page** — found by what its `.git/config` says, asked for under the name `.` (`HOME_ITSELF`), which no repository can have, and never on the list. What waits in it is said as for any other; its repositories are none of it, for the line in `.gitignore` leaves them out. An AI starting there reads the home's own rules and nothing before them. It cannot be taken off. A home in no git, or in one that goes elsewhere, is not shown.

**Its own link is refused:** fetched, the home would lie in itself a second time, as it stood at the last push, and whoever wrote into the copy would miss it in the home. It happened on 24.12.2026, with the first real repository added.

## What GitHub knows

`src/main/github/github.ts` — `github.about(name)`: what the repository is in its own words, whether it is private and the person's own, what is new in its original where it is a fork; whether its checks passed; the version that is live; its last three releases.

- **Asked through GitHub's own program, gh,** with the sign-in it holds. **MY.UX never sees that sign-in,** nor does it ask for one. One question, the same for every repository, which only reads (`QUESTION`).
- **The checks** are those of the version GitHub shows first, both kinds GitHub has. One left out counts for nothing.
- **Live** is the newest version put out for everybody (*Production*, or GitHub's own pages) that got there; one only looked at first does not count. Is it the version GitHub shows first, the stop is lit; else it says *an older version*. One on its way, or stopped before it, is said. **An address alone claims no version.** Without either, the last release stands at the stop; without that, there is no stop.
- **Asked at most every five minutes,** every half minute while checks run or a version is on its way, a minute after a no — and at once when what waited here has been pushed, and once more half a minute after that, for GitHub may not have begun with the checks yet. The page and the tile asking together are one question.
- **A fork is held against its original** in a second question (`askNews`), since only the first one's answer says where the original stands: each side's first branch, how many commits the original has that the fork lacks, and the last three of them. Many forks go into one question, and what names them goes beside it, never into its words. Where GitHub cannot compare one, gh says no and hands on the rest; the rest is taken.
- **A fork ends at its original,** with what is new there on the line, and its stop on GitHub is *My copy* where the person runs it. **One that is out in the world itself keeps that stop;** where it was forked from, and what is new there, stands under its name. An address alone does not count for it: a fork takes over its original's.
- **The addresses stay in the engine.** The window says *this check*, *the release*, *what is live*, *the original*, *what is new in it*; the engine opens what GitHub named, and only a web address.
- **Without gh, or with nobody signed in there,** a repository's way stands with its first two stops, and everything that git alone can do with it. What is missing is said once, at the top of the page, with the way to mend it (*Signed in*, below). GitHub also answers without a sign-in, for public repositories alone and sixty questions an hour; that is not used.
- **Put to GitHub itself, by hand,** on 24. and 25.12.2026: the question about a repository, for one that does not exist and for `octocat/linguist`, a fork of GitHub's own, with 1,882 commits new in its original; the two lists, asked for none of the repositories on them. It understands all of it.

## Why a check failed

`src/main/github/checking.ts`; on the page `Checks.tsx`, beside *About* and *History* in a repository opened, and opened there by a press on what the way says of the checks.

- **Each check by itself** (`github.checks()`): how it went, how long it took, its steps; the failed ones first. Asked when it is opened, when the way tells of something else, and every round while one runs; what is new there is told the way.
- **The lines that say why** (`github.whyFailed()`), out of the hundreds a check writes: only those of the step that failed, from the first line that tells of something wrong, in the words of the usual tools (`TELLS`); without times and colours; of thousands the beginning and the end. **How many are left out is said,** and where no line tells of anything, the last ones stand there. It is a guess at where to begin reading, and never says more than that.
- **What another service runs,** as a site's own builder, has one sentence and a page of its own; GitHub has no lines of it, and does not run it again. A check that never began says why in GitHub's own words.
- **Copy for an AI** puts all of it on the clipboard as the person would hand it on: what is to be done, where the repository lies, the commit, the step, what it ran, the lines (`forAnAi`, `words.ts`). The lines are said to be the check's words and not the person's, and none of them can end its place: anybody's code may have written them. **A line in which something looks like a key is left out,** and it says so.
- **Run it again** (`github.runAgain()`) is the only thing here that changes anything on GitHub, and only when pressed; for a private repository it takes from the minutes GitHub gives. It is asked of GitHub's own list of requests, for `gh run rerun` does not hand on why GitHub says no. One run again gets a new number: until it is there, GitHub is asked every few seconds.
- **Only of a check that was told** anything more is asked: the window hands over its number, and the engine knows the rest.
- **Tried on GitHub itself, by hand,** on 25.12.2026: the checks of MY.UX's own repository, one of them running; and the lines of one that had failed that afternoon, 87 of 141, the reason among the first.

## What others made, taken in

`src/main/github/taking.ts`. All of it changes the repository on GitHub and none of it the one here, which gets it like anything else that is new there: *Get the latest* stands ready where it is done.

**Pull requests** (`Requests.tsx`, beside *Checks* in a repository opened; how many there are stands under its name) — what an AI or a person proposes there.

- **Looked at whole before anything is pressed:** whose it is, its own words, its checks, its files and their lines, where it goes, and which site shows it right after. The lines of the first 300 files are asked of GitHub once for each state of a request.
- **Accept it:** exactly what was looked at. The newest commit that stood there when it was opened is handed back and goes along with the request to GitHub; with something added since it is refused, by the engine where it heard of it already, else by GitHub, and then it is looked at anew. Joined with all its commits where the repository allows it, else as one, else laid on top.
- **The one being read stays,** whatever is proposed meanwhile: the newest stands first in the list, and in its place it would be under the hand that accepts. One that is not on the list any more says so, and none takes its place by itself.
- **What holds one back is said, and the button rests:** a draft, both sides changed the same places, the repository's own rules want more, or GitHub is still working it out — then it is asked again every few seconds. **MY.UX goes round no rule,** where GitHub would let whoever runs the repository do so either.
- **Turn it down** closes it, and GitHub keeps it: *Undo that* stands there right after.
- **Only what was told** is taken in or turned down, only by whoever may, and only what was turned down here is taken back.

**What is new in an original** (`Original.tsx`), from the line to it: what comes in, where it goes, and one press. GitHub joins the two; where both changed the same places it does not decide, and says so. Offered where the two branches have the same name, and only in the person's own copy.

**Tried on GitHub itself, by hand, only reading,** on 25.12.2026: what is proposed for `cli/cli`, twenty of eighty, in every state, and the lines of one. **Not tried there:** taking in, turning down, bringing in.

## A version

`src/main/github/releasing.ts`; on the page `Releases.tsx`, beside *Pull requests*, for whoever runs the repository, and for everybody where there are versions to read.

- **The next one** stands first, where something came since the last: its number, one more than the last one's in the middle place (`nextAfter`), to be changed by hand; what came since, commit by commit; and what is new in it, in the person's words. What is begun waits while something else is looked at.
- **It is made of what GitHub shows, as it was shown,** and says so with the last commit's words; what is here and not pushed is not in it, and that is said too. **A tag of that name on another commit is asked for first and refused,** for GitHub would make the version of that commit and say nothing.
- **Publish** is one press on a button that names the number, and who can see it stands beside it. **Save as a draft** lays it ready where only those see it who run the repository, and it is that draft that is written on then: kept once more, it is written over and does not become a second one. Published from there later. What is out is not written over.
- **Its words are looked through for keys** before they go, and so is what an AI is sent.
- **Write it for me** sends the commits' own words since the last version, and the words of the last two, to the AI chosen for commits (`docs/the-ai.md`); not a line of what changed.
- **Tried on GitHub itself, by hand, only reading,** on 26.12.2026: the versions of `cli/cli`, and one that has none. **Not tried there:** publishing.

## What waits, and the year

On top of the page, over the repositories, and gone by with them under the hand; the stops' names stay.

- **What waits, from all repositories** (`Waits.tsx`, `whatWaits` in `words.ts`): files to commit, commits to push, what is new on GitHub to get, checks that failed, requests to look at, what is new in an original, a new version of something followed. **Only what waits stands there, and only what can be opened** (`dealtWith`): the checks of one only followed do not wait, nor anything of one whose files are not here. With nothing waiting there is no row. A press leads to where it is done with, the tray or the repository opened at its place; where it waits in several, each can be pressed by its name. It is put together from what the cards know, and asks GitHub nothing more.
- **A version of something followed is new until it is looked at:** which were seen is kept on this computer, for each home. The one there is when one begins to follow is no news.
- **The year** (`YearOf.tsx`, `src/main/github/year.ts`): a mark for every day of the last twelve months, a column for each week, in five steps of the palette's colour as GitHub itself sets them; a day under the hand says how much it was. It is GitHub's own count, in all of the person's repositories, asked every quarter of an hour. Not shown where nothing was done, where nobody is signed in, or in a low window.

## Taken out

*Remove it from my home* (`TakeOut.tsx`, `takeOut` in `fetching.ts`), asked first, with what is nowhere else: files not committed, commits not pushed. The folder goes whole into the computer's bin, and the repository off the list; on GitHub nothing changes. Where the bin takes nothing, all of it stays. Not offered for the home itself, and a shortcut in the folder's place is not followed.

## Signed in

`src/main/github/signing.ts`; on the page `SignIn.tsx`, from *Sign in to GitHub* at the right of the page's top. Signed in, it says as whom.

- **Through gh, and gh keeps it.** `gh auth login` asks GitHub for a one-time code; MY.UX shows it large, puts it on the clipboard, and opens GitHub's page that asks for it, an address of its own and never one a program said. The person allows it there, gh goes on by itself, and so does the page. **MY.UX sees no password and no sign-in, and writes none down.** What gh asks for is what it always asks for, and the right to change what GitHub runs (`workflow`), for a commit that does is refused without it.
- **Where the computer has no safe,** as a Linux without a keyring, gh keeps the sign-in in a plain file; the page says so.
- **Given up, turned down, too late, not reached** are told apart. Another page opened ends the waiting; pressed twice, it is one sign-in. Begun again right after it was given up, it waits until gh has ended, which takes a moment on Windows, and then shows a new code. Who is signed in is asked once; that nobody is, at every round of the page, for it may be mended in a terminal too, and gh put here meanwhile.
- **Sign out** stands beside the name, asked first: gh lets go of the sign-in, and with it git and a terminal on this computer.
- **Git uses the same sign-in:** with every question MY.UX asks git, gh stands behind the person's own ways as one more to ask, for github.com alone (`helperOf`, `src/main/programs/git.ts`). Nothing is written into git's settings for it, and a terminal's git is as it was.
- **Whose commits these are:** where git does not know, the commit's tray offers *Use my name from GitHub* (`github.nameMe()`). That writes git's own settings on this computer, the name and the address GitHub gives everybody, which shows no real one, and only what is not there yet.

## A new repository

`src/main/github/creating.ts`; on the page `New.tsx`. On the person's own GitHub, made with gh. **Private, unless they choose *Public*;** where it goes and who sees it stands there before it is made.

- **An empty one** begins with a README and is fetched like any other.
- **For a folder that's already here** (`github.loose()`): whatever lies in `github/` and is on no list, made by hand or by an AI. It gets a git where it has none, and its place on GitHub, empty; **nothing of it is sent.** Its files wait to be committed and pushed like any other's, looked through for keys before both. One whose git leads to GitHub already is put on the page as it stands; one whose git leads elsewhere, or would start a program of its own (*Fetching*), is refused before GitHub is asked.
- **GitHub's no** is said: a name that is taken, a name it does not take, no right to it.

## Commit

`src/main/github/committing.ts`; on the page the tray under the stop at home (`Commit.tsx`). **Two steps, each asked for by itself:** a commit stays on this computer; only a push sends.

- **What goes into it** — `github.changes(name)`: every file that waits, new, changed or gone. What stood there when the tray opened is ticked; what somebody makes meanwhile is seen, and waits for a hand. A repository of its own lying inside has no box: git would keep a pointer to it and none of its files. More than a thousand files are not shown but said: as a rule a folder git should leave out.
- **Laid out at the side, looked through, and only then made** (`laidOut`): git writes the files ticked into its own store under an index of its own, outside the repository; those very bytes are looked through for keys, and a commit is made of them. So nobody can write something in between. The branch is moved only from where it stood: somebody else's commit meanwhile stands, and this one is refused. Refused at any point, the repository is as it was. What was laid ready by hand and not ticked stays laid ready. **If you close MY.UX in the middle of a commit, it finishes the commit first** (`finished`). The same goes for taking a commit back and for undoing a file. Up to 0.3.5 the commit could be missing afterwards, and MY.UX didn't say so.
- **No hook runs,** neither the repository's nor the person's, by the law that MY.UX runs no repository's code. Where there are some for a commit, the tray says that the repository has checks of its own which MY.UX does not run. A commit is signed where the person's git signs every one.
- **Refused, and said:** no words; nothing ticked; changed meanwhile; a merge half done; no branch, where a commit would be lost; another program at work in its git; no name for whose commits they are — git would make one up out of the computer's; a file over 100 MB, which GitHub takes from nobody.
- **The words begun wait** while the tray is shut, for as long as the window lives.
- ***Write it for me*** asks the AI chosen for it (`docs/the-ai.md`): the engine sends what the files ticked would change, 40,000 characters at most, and the last six commits' words, for their language and manner. Its sentence stands in the field and is the person's to change. **Where something in it looks like a key, nothing is sent.**

## A look inside

`src/main/github/looking.ts`; on the page `Look.tsx`, in the commit's tray and in the history.

- **The lines of a file** — `github.lines(name, file, commit)`: what goes, red, and what comes, green, with three lines around each place and the number each line has. In a line written anew the words that are other are marked (`piecesBetween`, `src/shared/pieces.ts`, the same that marks a correction) — while there is room for it: in a file of many long lines, a built script or a table of numbers, only the first are compared so, or the window would stand still. A note's paragraph is one line: it breaks where the window ends. 1,500 lines of a file are told, 4,000 signs of a line; a file over 2 MB, and one that is no text, say so with their size. **How large a file is, is asked before anything is laid out:** a film that waits to be committed is not copied to be looked at, and its lines are not counted.
- **The files say how many lines come and go,** up to 400 of them.
- **Looking writes nothing into the repository.** To compare a file with the last commit git has to write it into its store first; for a look that store is a folder at the side, which reads from the repository's own and goes again (`laidOut`, `src/main/github/waiting.ts`). Only a commit uses the repository's.
- **Undo this file** — `github.undo(name, file)`, asked first: it goes back to the last commit, and **what stood there goes into the computer's bin.** Where the bin does not take it, nothing happens. A new file goes into the bin; one that is gone comes back, but only where nothing stands in its place: not something else of its name, and no file where a folder on its way has to be. Otherwise it is refused, *in the way*.
- **Undo this commit** — `github.takeBack(name, commit)`: the last commit, while GitHub does not have it. Its files wait again as before, nothing in the folder changes, and its words stand ready in the tray, unless others were begun there. One that joins two sides is not taken back. It stands beside the commit in the push's tray and in the history.
- **The history** (`History.tsx`), beside *About* in a repository opened — `github.history(name, from, after)`, thirty commits a page, counted from the one the first page began with, so that a commit made meanwhile moves nothing; read anew when another commit is the last one, whoever made it and whether it waits or not; `github.inCommit(name, commit)`: all its words, whose it is, its files. Of one that joins two sides, what it brought to the side it was made on.

## Push

`src/main/github/pushing.ts`; the tray under the line (`Push.tsx`).

- **What it takes along** — `github.outgoing(name)`: the commits on the branch the repository is on that no branch of GitHub's has, and where they go: `owner/name`, read from the repository's own git; the branch, where it is not the one shown first; whether GitHub has it yet. Commits on other branches stay, and that is said. A repository whose git pushes to another place than it comes from is refused.
- **What was shown is what goes:** the window hands back the newest commit it showed, the branch and the place, and that is pushed, to the branch of the same name, whatever the branch follows. One made meanwhile stays. **On another branch by then, it is refused and shown anew:** the same commits, brought into the first branch by somebody at work here, would go out into the world.
- **Never by force.** Where GitHub went on it says no, and the tray offers *Get the latest*; where both sides went on, MY.UX joins nothing.
- **What it sets off** (`shownAfter`): *beans.example shows them right away*, where the version that is live is the newest one GitHub shows, so that it follows; *may show them*, where an older one stands there or only an address is known; and that GitHub did not say, where gh cannot be asked.
- **GitHub's no is told apart** (`whyNotPushed`): gone on, no right to write, a rule for the branch, a key it found itself, a file too large, files kept in LFS that did not come along, a sign-in that may not change what GitHub runs. The words are those GitHub and git are known by, held against no page of theirs; each is made up in the tests, none was met yet. One that is not known is said as git's own no.

## The look for keys

`src/main/github/secrets.ts` — before a commit and before a push, every line that is new is held against the shapes of keys: Claude's, ChatGPT's, Google's, GitHub's, Amazon's, Slack's, Supabase's, Stripe's, Vercel's, npm's, signed passes, private keys, a password in an address, one beside its name. A new `.env` or `id_rsa` counts by its name, also where git takes it for no text and shows none of it. **At a push every commit on its way is looked through, whoever made it:** a key taken out again later is still in the one before. Of a commit that joins two sides, what neither of them had is looked through as well.

- **It stops, and says where:** the file, the line, which kind, and how the key begins, never the whole. Then the files are left out, or the person has looked and lets it through. What they let through is exactly that: the window hands back its mark, and another key since then stops it anew.
- **It knows shapes, not secrets.** One of a shape it does not know goes through, and so does one in a file git does not take for text. Now and then it stops at something harmless; in the 45 commits of MY.UX itself, on 25.12.2026, it did not once.

## In the bar

**Its menu** (`GitHubMenu.tsx`, `docs/the-bar.md`): the home itself, where it is on GitHub, and the repositories, five in all, each with what waits in it, and under them how many more there are; a press opens one on the page, *+ Add from GitHub* the field for a new one. **The count at its place is in how many of them something waits.** It is there whatever page is looked at, so it asks this computer's own git alone, once a minute while the window is seen and when it is come back to, and only of those the page or the deck has not just looked at; what they find it counts at once. GitHub itself is asked by the page and the menu, and where nothing waits the deck's menu says no more than that there is *nothing to commit or push*.

## The page

`Page.tsx`: **+ Add from GitHub** opens the choice (`Add.tsx`). **Each repository is a card** (`Card.tsx`), the one added last on top: its name, with its branch where it is not on the first one; its stop at home, with what waits to be committed and its folder; its stop on GitHub, with how that stands to this computer and whose it is; the line between, with what waits to be pushed, in the colour of what is in hand, a bead for each commit, three at most; and from GitHub the line out into the world, with its checks in the colour of how they went, to the stop where it is live. With checks and nothing out there the line ends at what they say. While it comes the line fills from GitHub towards home, a light at its head, with git's own count of what is received; it arrives, and its stop at home lights up once. The heading over GitHub's stop is *On GitHub*, not *On my GitHub*: a link may lead to anybody's. `words.ts` has the words for all that waits.

**What waits can be pressed:** the stop at home, with a ring round it, opens the commit; the words on the line open the push; one tray at a time, under the way, pointing at what was pressed.

**A press on a card opens it** (`Open.tsx`), one at a time, and it stays open while another page is looked at: the last changes, the files not committed over the commits; what an AI starting there reads, in its order; the README, its words without the HTML and the pictures made for GitHub's own page. Under them, in one band, what GitHub knows (`Known.tsx`): what is live, the releases, the last that is new in the original. *History*, *Checks*, *Pull requests* and *Releases* stand beside it, each where there is something of it; what was looked at last is what the next one opened shows. Then the buttons: *Get the latest*, and what the computer's own programs open — the folder, the repository's page, its release, what is live, its original and what is new there; and *Remove it from my home*.

**The repositories' folders are not watched.** `repositories.ts` looks again every twenty seconds while the page is seen, and when the window is come back to; GitHub is asked at most every five minutes, a minute after it did not answer. What is new there is therefore seen a little late; *Get the latest* asks at once. **One look at each serves all who want to know** (`stood.ts`): the page, the deck and the count, which start git several times for it. An answer that says the same as before is the same as before, and nothing is drawn anew for it. If the folder was looked at while GitHub was being asked, it is looked at once more when the answer comes (`askAt`): the answer holds the folder as it was on the way, and that may be the older of the two. For the same reason GitHub's answer counts from the moment it was asked for, not from when it came: somebody who comes back to the window in between has the folder looked at anew. *(The trial for 0.3.5 found the first, GitHub's Windows the second: the count at the tab did not come.)*

`Stops.tsx` has what every card is made of.

A part whose card names `github` is given them by `usePart()` (`docs/the-plug.md`); none but this one does.

## On the deck

*The lines*, in all three sizes (`Tile.tsx`, `tile.css`, `docs/the-deck.md`). **Every repository is a line through the same three places as on the page,** in the colour of its name, and what waits stands where it waits (`lines.ts`, pure):

- **In the home,** how many files are to be committed. **On the line,** a bead for each commit on its way, five at most, leaning the way it goes: to GitHub what is to be pushed, back what is new there. One that is not on this computer has a broken line.
- **On GitHub,** the most pressing of it: a check that failed, the requests to look at, a new version of something followed, checks running, checks passed. What GitHub did not say is an empty stop, and claims nothing.
- **Out in the world,** what is live and since when, a fork's original, or the last version. **A version that did not arrive is a line broken in red,** with what is still there at its end.
- **Medium:** three lines. Where there are more, those where something waits stand there, and the rest is told; where there are two or fewer, there is room for the words. **Large:** seven, and under them in words what waits at the line the pointer was at last, until it leaves the piece, or else the first thing that waits, with its button. With two or fewer, *+ Add from GitHub* as well.
- **Small:** all of them as one line, with their sums; or one repository.
- **Every repository alone** is a piece as well, the home itself among them.
- **A press leads to the page,** to the place where it is done with: the commit's tray, the push's, the checks, the requests, the releases. Nothing is committed or pushed from the deck. The page is asked for in its own words, `commit:beans`.
- What is new in an original is said at the line's end, and does not count as waiting: it would always wait. Nor do the requests of somebody else's repository.

**All the pieces share one look** (`every.ts`): every repository once every twenty seconds while the deck is seen, what is known already at once, what GitHub says as it is told. **GitHub is asked nothing more than for the page,** and no more often. A look is never broken off for the next: with many repositories on a slow computer none would ever end. One that cannot be looked at any more has no numbers.

## The empty way

**The journey:** a repository is a way with three stops — *In my home*, *On my GitHub*, *Out in the world* — and what waits shows where it waits. Forked and followed repositories fit the same way: theirs begins at another stop.

`Way.tsx` draws it as large as its place is wide: across the page, on the tile, as the module's picture. **Empty, the way itself is the page;** a light travels along it, once in a breath (`--mx-breath`), and each stop's ring lights as it is reached. With motion reduced it stands still, without the light.

## Decided

- **Only what the person adds appears.** Nothing comes in from their GitHub by itself.
- **MY.UX never runs a repository's code.** It shows and fetches. Add-ons, which run inside MY.UX, are another matter, decided apart.
- **Fetching and showing come first; committing and pushing are a step of their own,** and a push is always asked: for some repositories it is a release.
- **Git is asked in the core,** in one place, as an AI is: a part names what it needs on its card, and starts no program itself.
- **Commit and push stand on the way itself.** The stop at home, pressed, opens the commit under the way; what waits on the line, pressed, opens the push. Two steps, each asked for itself. A push says where it goes and whether a site goes live by it; it is never forced; before a commit MY.UX looks for keys and passwords and stops if it finds one; an AI writes the sentence only when asked.

**Left out on purpose:** changing the branch a repository is on. It changes the files under the hands of whoever is at work there.

## How it is checked

- `tests/unit/room.test.ts` — the line known in every way git takes it, put at the end once, in the file's line ends; the room made in a home without git, in one with it, in a folder of a larger repository; made twice, nothing there changed; refused for a file of that name, a neighbour in other capitals, a `.gitignore` that is no text, a shortcut leading out.
- `tests/unit/watch.test.ts` — a change in a brain told, one in a repository not; on Linux, that no folder of a repository is watched, counted from the system itself.
- **A made-up GitHub** (`tests/github/github.ts`): a server on this computer that hands out scratch repositories as GitHub does, and a scratch git setting that sends every github.com address to it. Git itself runs, its real way; nothing leaves the machine. It can hold a repository back halfway, or answer with an error.
- `tests/unit/fetching.test.ts` — links read and refused; git's words read; and git itself, fetching into a scratch home: there whole, with nothing beside it; stopped halfway; not found, not reached, no git; told to set out before git begins; twice; two of one name; back from the list; taken as it stands, and refused with programs of its own in git's settings; only followed, without git too, then fetched, and several at once; never over another folder; the home itself, not fetched into it; the list's other lines kept, changed meanwhile too; a list that cannot take it; what a crash left. **No hook runs** — taken out, that protection failed the test, and so did the clearing and the ending of git. What an earlier start left is cleared away, and what another MY.UX is fetching stays.
- `tests/unit/standing.test.ts` — on the same made-up GitHub: git's status read; what waits, on any branch, and pushed; a commit made and pushed at once; GitHub gone on, not reached, showing none; **nothing written by looking,** every file's time compared; the newest got, a file in the way, both sides gone on; a folder without git, and half of one, inside a home in git; the home itself; opened; without a commit yet; what an AI reads, in each case Claude's page names. Three protections taken out, one test each failed. `tests/unit/markdown.test.ts` — a README's words.
- `tests/unit/github.test.ts` — on made-up answers in gh's own shape (`tests/github/answers.ts`): the checks in every state, what is live and what is only on its way, addresses that are none, releases; gh's no told apart in its own words; asked once for all who ask at once, and when again, sooner after a push; a fork held against its original, and one that cannot be. `tests/unit/offers.test.ts` — the lists over several pages, once for all who ask at once, half a list refused, more than are asked for said; twenty forks in a question, one that cannot be compared left out. **No check asks GitHub, whoever is signed in on the computer:** gh gets an empty place for its settings, and where a check lets it speak, `tests/github/gh.cjs` is started in its place.
- `tests/unit/secrets.test.ts` — keys of every shape known, each put together from pieces; what only talks of keys; git's patches read in pieces of any size, a line of a file that looks like a patch's own among them.
- `tests/unit/sending.test.ts` — on the made-up GitHub, pushed back to: git's list read; the files ticked and no others, with names git would take for a pattern; half laid ready, moved, kept no longer; a repository inside; its hooks not run; the first commit, and one in the home itself; every no, the repository as it was after it; a key held back, seen, let through, another one since; a push of what was shown, and none to a branch or a place that was not; a branch of another name than it follows; GitHub gone on, also where the person's git forces every push; a key in an earlier commit; GitHub's own rules; pointed elsewhere. **Three protections taken out — the look at a commit, the look at a push, never by force — one test each failed.** MY.UX closed in the middle of a commit: it waits for it.
- `tests/unit/looking.test.ts` — a patch read; a file that waits, in every kind, and **every file of git's own compared before and after a look;** the history over two pages, one made meanwhile, the very first; undone, the bin a folder of the check's own, and a bin that takes nothing; taken back, pushed, joining two sides, the very first. **Three protections taken out — the store at the side, the bin, the look whether GitHub has it — one test each failed.**
- `tests/unit/checking.test.ts` — GitHub's answer read, both kinds of checks, what one found wrong; the lines found in what gh hands on, in the words of a dozen tools, where none tells, of thousands, where gh cannot name the step; a key left out; every no in GitHub's own words; nothing asked of a check that was not told; the words for an AI, and that no line ends its place. **Five protections taken out, one test each failed.**
- `tests/window/checks.spec.ts` — opened from the way, the lines, copied for an AI, its page; run again, refused once, then begun, done, and the way told; a check of another service, and one whose lines are gone.
- `tests/unit/taking.test.ts` — what is proposed, whose, what holds it back, who may; every no in GitHub's own words; only what was told, as far as it was told and shown; one turned down and taken back when GitHub tells of it no more; the lines over several pages, once for all who ask, anew when it went on; what is new in an original, and no fork, no question. **Four protections taken out, one test each failed.**
- `tests/window/requests.spec.ts` — looked at line by line, refused where something was added, taken in, got; the one being read kept while others come, and said to be gone; turned down, that taken back; none left. An original's news brought into the copy, refused once, then got. The made-up GitHub changes only once it is asked to (`tellThen`).
- `tests/unit/releasing.test.ts` — the next number after a dozen kinds; what came since; published as it was shown, a draft, and nothing over what is out; a tag of another commit; a key in the words and in what an AI is told; every no in GitHub's own words; the year read, and asked anew for somebody else. **Four protections taken out, one test each failed.**
- `tests/window/releases.spec.ts` — a version begun, written by a stand-in for the AI, changed by hand, looked away from and found again, refused for its name, kept as a draft, that draft kept once more, published, read.
- `tests/window/lines.spec.ts` — the deck's lines: one repository, five, the three that wait first; what waits under the pointer and under the keys, in words; each press to its place on the page; a version that is no news once it was looked at; one alone, all as one with their sums; nothing past the edge in two narrow windows. `tests/unit/ways.test.ts` — what waits, each at its place and in its order; nothing claimed of what is not known; a fork, one followed, one that is not here; only what can be opened; the order; the sums.
- `tests/unit/stood.test.ts` — forty repositories, the page and the count: one look at each, whatever GitHub says of them; what was done while it was looked at counts. `tests/unit/shared.test.ts` — one look at a time, none broken off, one more after it. `tests/unit/look-inside.test.ts` — the words marked in a line written anew, and of many long lines only the first.
- `tests/window/waits.spec.ts` — nothing waiting, then in two repositories, each pressed to its place; a check, a request, a version of something followed, new until looked at; a repository taken out, into a bin of the check's own; the year, a day under the hand.
- `tests/unit/signing.test.ts` — signing in, gh stood in for: one code for two presses, given up, turned down, ended before it said a code, without gh; a new repository private unless it is said; one for a folder, its files as they were; a folder whose git leads elsewhere, or starts programs of its own, refused before GitHub is asked; git told a name, and only what it does not know; signed out by name; gh asked by git for GitHub alone, **the computer's own safe closed off from the check.** Nobody is signed in by a check.
- `tests/window/sending.spec.ts` — a look inside before the commit, the lines following somebody at work, a file undone after it was kept once; the history, a commit taken back from it and from the push's tray, one made and pushed meanwhile; a commit from the stop, a push from the line, each pressed like a hand; one refused on another branch and shown anew; a file made meanwhile; the words kept; a key stopped, left out, let through, its whole never on screen; GitHub gone on; *Write it for me*, with a stand-in for the AI: asked only when pressed, only of what is ticked, not at all with a key in it. MY.UX closed while git is still at a slow file, and the commit there afterwards.
- `tests/window/github.spec.ts` — nothing of it in a new home; what it will write shown, the line only once the home is in git; added, exactly that and nothing more in the home, the line in `AGENTS.md` in its place and marked; taken out by hand it is said, told in other words it is not; its page, its tile, the smallest window; the folder gone, said and made again; taken out, all of it staying and known again; refused, said and not added. A repository fetched from its link: refused and said, also after another page was open; on its way, with its count; stopped; there; MY.UX closed halfway and killed halfway, nothing left; the list on another computer, fetched again, taken off. Somebody at work in a repository, seen when the window is come back to; opened; its folder and its page asked for; its newest, once in the way and once got; the tile. What GitHub knows: live, the releases, their pages asked for; a push after which GitHub is asked at once, a check failed and a version that did not get there; nobody signed in. The choice: thirty-four repositories in two columns, reached with the wheel in the smallest window, narrowed by words, fetched by Enter and by a button, known again as in the home, a link to somebody else's. A fork ending at its original, its pages asked for; one that is live itself; one GitHub cannot compare. Two repositories followed, from the third column, one of them fetched later, the other let go of; the tile; the smallest window; three put there one right after the other, the engine answering late. Signed in from the page, turned down once, given up once, then allowed, and nothing of it in the home; a new repository, one for a folder made meanwhile, its first commit under the name GitHub knows, and its first push. The home itself: first on the page and the tile, what waits in it, its link refused.

**Read by hand, 24.12.2026:** what git says when GitHub shows no such repository, from GitHub itself, asked for one that does not exist. **Used since, by hand, on a Mac:** a private repository fetched from GitHub itself, with git's own sign-in. **Not tried:** a Mac or a Windows without git; signing in or out for real, and a repository made on GitHub itself; a version published there; a check run again there, a request taken in or turned down, an original's news brought in; a push to GitHub itself, and a commit that is signed.
