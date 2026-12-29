# MY.UX

A workbench for working with AI. Your notes, the rules your AI reads first, your sessions with it and your repositories, in one folder you own — shown so that you see what an AI reads.

![The deck: the notes of every brain as a dial, the last questions of a session with an AI, and three repositories as lines from the home to GitHub and out into the world](docs/pictures/deck.png)

**Your work stays yours:** a folder on your computer, plain files you can read, back up and take anywhere. MY.UX shows it, edits it and connects it, and keeps nothing it cannot rebuild.

For macOS, Linux and Windows. This is version 0.3.3; [`CHANGES.md`](CHANGES.md) says what each version brought.

## What it does

- **Your home.** MY.UX asks where your work lives and makes that folder, with its foundation: the rules any AI reads first, in AGENTS.md.
- **The deck.** What MY.UX opens with: your notes as a dial, your sessions as the talk they are, your repositories as lines, what your AI reads before your first word as fields by their weight, and on each what waits or is new. You arrange it: every piece in three sizes, and a brain, a series of sessions or a repository can stand alone.
- **The Desk.** Your notes in brains, a folder for each subject, one press apart. They read as they will look, or as written; links between them are plain paths an AI can follow, written anew when a note is renamed or moved; the search goes across all of them. What an AI always reads stands above them, numbered in the order it is read.
- **Session logs,** a module. Your sessions with an AI written down, prompt by prompt, as plain files. *New log* makes one and gives you the line your AI starts with; you choose what it reads first, and see how much that is. A log opens turn by turn, and fills as your AI writes into it.
- **What changed, shown.** An AI, git or another editor wrote in a note: opened the next time, it has the added, the changed and the deleted marked in it. A log has its new answers marked.
- **GitHub,** a module. Below.
- **The toolbox,** a module. What your AI knows and can beside its rules: your skills, and the plugs and plugins it has, how they hang together, and what each costs at every start. Make a skill, switch it on for Claude, Codex or Gemini, and try which one a sentence opens. New in 0.3.3.
- **Your own AI.** With a key of your own for Claude, ChatGPT or Gemini, *Correct* mends the spelling of a prompt or of any text you right-click, *Write it for me* finds the words for a commit or a version, and the toolbox tries which skill a sentence opens. Only when you press.
- **Nothing written quietly.** What MY.UX writes into a file by itself is marked, in the lists and in the file, until you accept it.
- **Safe saving.** An AI, git and you can write the same files: a save the disk has moved past is refused, never written over. What you typed and did not save is still there when you come back.
- **The look.** Light and dark, in five palettes of colour, or in a colour taken from a picture of your own. Files and folders in colours and in an order you give them.
- **One bar.** Your picture at its beginning, every place a press away. Rest on one, and the bar opens into its menu: what waits there, and the way to it.
- **Up to date with a press.** *Check for updates*, under the name MY.UX, says what a new version brings and takes it when you say so.

![The Desk: a brain on the left with what an AI always reads above it, a note in the middle with what an AI changed in it marked, its links on the right](docs/pictures/desk.png)

![The toolbox: the rules an AI reads on top, under them its skills and its plugs side by side, plugins as frames across both, and at the right how many words are read before the first word](docs/pictures/toolbox.png)

A module is added when you want it. What it would write into your home is shown before; taking it out touches no file of yours.

## GitHub, from your home to the world

![The GitHub page: what waits in all repositories on top, then the year, then each repository as a way from the home to GitHub and out into the world](docs/pictures/github.png)

- **Each repository is a way** with three stops: in your home, on GitHub, out in the world. What waits, waits where it is: files to commit, commits to push, a check that failed. What waits in all of them stands on top.
- **You look before anything goes.** Every changed line before a commit, everything a push takes along and which site follows it. Before both, MY.UX looks for keys and passwords.
- **Why a check failed,** in the lines that say so, ready to be handed to your AI.
- **What an AI or a person proposes,** looked at line by line, taken in or turned down.
- **Versions published,** new repositories made, those you follow in sight.

It works with your own git, and with [gh](https://cli.github.com), GitHub's own free program, which keeps your sign-in. MY.UX never sees it, and never runs a repository's code.

## What leaves your computer

MY.UX has no account and no server, and it counts nothing.

- **To GitHub,** when you press *Check for updates*: which version is the newest.
- **To GitHub,** once you add that module: questions about your repositories, through your own git and gh. A commit is pushed, a request taken in or a version published only when you press for it.
- **To the AI you chose,** only when you press *Correct*, *Write it for me* or *Which one opens?*: that text, what those files change, or the sentence with the lines of your skills, with your own key. The key is locked by your system on this computer and is never in your home.

## Start it

There is no ready-made download yet: MY.UX runs from its source. You need [Node.js](https://nodejs.org) 24 or newer, and [git](https://git-scm.com). Get this repository with git or with GitHub's *Code* button, and in its folder:

```
npm install
npx --no install-electron --no
npm run dev
```

The second line fetches Electron's own program, which MY.UX runs in: Electron fetches it only when asked. The third opens MY.UX, now and every time after. To bring it up to date, press the name MY.UX at the top and *Check for updates*: it says what a new version brings, takes it when you say so, and opens again. That needs a copy got with git; one from the *Code* button is got anew. Your home is a folder of its own, and stays as it is.

## What comes next

What is there, made faster and better to look at. Then a drawing of what your AI reads and when, and projects.

## Working on it

[`AGENTS.md`](AGENTS.md) holds the rules MY.UX is built by, for people and for the AI they work with. Read it first; `docs/` has a note for each piece. In your clone, once:

```
git config core.hooksPath .githooks
```

It turns on the commit guard, so that no key is committed by mistake. `npm run check` runs everything GitHub checks.

## Shared as it is

MY.UX is shared as it is. Issues and requests are read, and carry no promise.

## Licence

MIT — see [`LICENSE`](LICENSE).
