# MY.UX

A workbench for working with AI. It keeps your notes, the rules your AI reads first, your sessions with it and your repositories in one folder that belongs to you, and shows you what an AI reads.

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/pictures/deck-dark.png"><img alt="The deck, with the notes of every brain as a dial, the last questions of a session with an AI, and three repositories as lines from the home to GitHub and out into the world" src="docs/pictures/deck.png"></picture>

**Your work stays yours.** It's in plain files on your computer that you can read, back up and take anywhere. MY.UX shows them, edits them and connects them, and it keeps nothing it can't rebuild.

It runs on macOS, Linux and Windows. This is version 0.3.5. [`CHANGES.md`](CHANGES.md) says what's new in each version. On [sio.works/my.ux](https://sio.works/my.ux) you can read about each one with pictures, and there's a longer guide to installing it.

## What it does

- **Your home.** MY.UX asks you where your work should live and makes that folder. The rules any AI reads first are already in it, in AGENTS.md.
- **The deck.** The page MY.UX opens with. It shows your notes as a dial, your sessions as a talk and your repositories as lines, with what's new or waiting in each. It also shows what your AI reads before your first word, as fields that get larger with more words. You arrange the deck yourself. Every piece comes in three sizes, and a single brain, a series of sessions or one repository can have its own.
- **The Desk.** Your notes live in brains, a folder for each subject, each one click away. You can see a note formatted or as plain source. Links are plain paths, so an AI can follow them, and MY.UX updates them when you rename or move a note. Search goes through every brain. Above your notes is what an AI always reads, numbered in the order it's read.
- **See what changed.** If an AI, git or another editor wrote in a note, you see it the next time you open it. Added, changed and deleted text is marked. In a log, the new answers are marked too.
- **Your own AI.** With your own key for Claude, ChatGPT or Gemini, *Correct* fixes the spelling in a prompt, or in a text you're writing if you right-click it. *Write it for me* drafts the text for a commit or a version. The toolbox uses it to try which skill a sentence opens. The AI is only asked when you click.
- **Nothing behind your back.** When MY.UX writes something into a file by itself, it's marked in the lists and in the file until you accept it.
- **Safe saving.** You, an AI and git can all write to the same files. If one changed on disk since you opened it, MY.UX doesn't save over it. Text you typed but didn't save is still there when you come back.
- **The look.** Light or dark, in five palettes, or in a colour taken from a picture of yours. Files and folders can have your colours and your order.
- **One bar.** It starts with your picture, and every place is one click away. Rest the pointer on a place and its menu opens, with what's waiting there and the way to it.
- **Updates.** Click the name MY.UX, then *Check for updates*. You can read what a new version brings, and MY.UX installs it when you say so.

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/pictures/desk-dark.png"><img alt="The Desk, with a brain on the left and what an AI always reads above it, a note in the middle where an AI's changes are marked, and the note's links on the right" src="docs/pictures/desk.png"></picture>

## Modules

You add a module when you want it. MY.UX first shows you what it would write into your home. When you remove a module, everything you made with it stays. For Session logs, MY.UX takes one line back out of AGENTS.md.

- **Session logs.** Your sessions with an AI are written down prompt by prompt, as plain files. *New log* creates the file and gives you the line your AI starts with. You choose what it reads first, and MY.UX counts the words. The log opens turn by turn and grows while your AI writes into it.
- **GitHub.** Your repositories, from your home to the world. There's more about it below.
- **The toolbox.** It shows what your AI goes by and what it can do: rules, skills, connectors and plugins, each kind on its own, with what each costs at every start. You can open any of them and read what's in it, down to the programs a plugin runs by itself. To add one from GitHub, paste its link or find it by a word. You read it before any of it is in your home, and take only the parts you want. They stay the way you took them. If there's something new in one, you can read that before you take it too. You can also make a skill of your own, switch it on for Claude, Codex or Gemini, and type a sentence to see which skill it would open.

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/pictures/toolbox-dark.png"><img alt="The toolbox, with rules, skills, connectors and plugins on the left, then the skills, what is in one of them, and its text on the right" src="docs/pictures/toolbox.png"></picture>

## GitHub, from your home to the world

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/pictures/github-dark.png"><img alt="The GitHub page, with what's waiting in all repositories at the top, then the year, then each repository as a line from the home to GitHub and out into the world" src="docs/pictures/github.png"></picture>

- **Each repository is a line** with three stops: in your home, on GitHub, and out in the world. If something is waiting, it's shown at the stop where it waits: files to commit, commits to push, a failed check. At the top is what's waiting in all of them.
- **You look before anything goes out.** You can read every changed line before a commit. Before a push, you see everything it takes along and which site it updates. MY.UX looks for keys and passwords before both.
- **When a check fails,** you get the lines that say why, ready for your AI.
- **Pull requests:** you go through what an AI or a person proposes line by line, then accept it or turn it down.
- **From the same page,** you publish versions, create repositories and keep the ones you follow in sight.

It works with your own git and with [gh](https://cli.github.com), GitHub's own free program, which keeps your sign-in. MY.UX never sees that sign-in, and it never runs a repository's code.

## What leaves your computer

MY.UX has no account and no server, and it collects no statistics.

- **To GitHub,** when you click *Check for updates*: which version is the newest.
- **To GitHub,** once you add that module: questions about your repositories, through your own git and gh. MY.UX only pushes a commit, accepts a pull request or publishes a version when you click for it.
- **To GitHub,** from the toolbox: when you look at a skill or a plugin there, git downloads it. For those you took, MY.UX asks if there's something new when you open the toolbox.
- **To the AI you chose,** only when you click. *Correct* sends your text, *Write it for me* sends the changes it should describe, and *Which one opens?* sends your sentence with the lines of your skills. Clicking a sentence the toolbox suggests does the same. When you add a key, MY.UX tests it by sending one very short text. Your own key goes with each of these. Your system locks that key on this computer, and it's never in your home.

## Start it

There's no download yet. MY.UX runs from its source code. You need [Node.js](https://nodejs.org) 24 or newer, and [git](https://git-scm.com). Get this repository with git:

```
git clone https://github.com/SioWorks/MY.UX-Core.git
cd MY.UX-Core
```

Or download it with GitHub's *Code* button. Then run this in its folder:

```
npm install
npx --no install-electron --no
npm run dev
```

The second line downloads Electron, the program MY.UX runs in. Electron only does that when you ask for it. The third line opens MY.UX, today and every time after. Leave the terminal open while MY.UX is open. Ctrl+C in the terminal stops it.

If no window opens on Ubuntu 24.04, or PowerShell won't run `npm` on Windows, the [guide](https://sio.works/my.ux) says what to do.

To update MY.UX, click its name at the top, then *Check for updates*. You can read what a new version brings. When you say so, MY.UX installs it and opens again. This only works for a copy you got with git. If you used the *Code* button, get MY.UX again with git. Your home is a folder of its own and stays as it is.

## What comes next

First, what's there gets faster and better to look at. Then comes a drawing of what your AI reads and when, and projects.

## Working on it

[`AGENTS.md`](AGENTS.md) has the rules MY.UX is built by, for people and for the AI they work with. Read it first. `docs/` has a note for each piece. Run this once in your clone:

```
git config core.hooksPath .githooks
```

It turns on the commit guard, so you don't commit a key by mistake. `npm run check` runs everything GitHub checks. If you want to send me a change, [`CONTRIBUTING.md`](CONTRIBUTING.md) says how.

## Shared as it is

I read issues and pull requests, but I can't promise anything. If you find a security problem, please don't open an issue for it. [`SECURITY.md`](SECURITY.md) says where to send it.

## Licence

MIT, see [`LICENSE`](LICENSE).
