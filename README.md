# MY.UX

A workbench for working with AI. Your brains — your notes, and the rules an AI reads first — your skills and your logs, in one folder you own, shown so that you see what an AI reads. Other parts — your day, trading — you switch on when you want them.

**Your work stays yours:** a folder on your computer, plain files you can read, back up and take anywhere. MY.UX shows it, edits it and connects it, and keeps nothing it cannot rebuild.

For macOS, Linux and Windows.

## Where it stands

**Version 0.2.0.** What MY.UX does now:

- **Your home.** MY.UX asks where your work lives and makes that folder, with its foundation: the rules any AI reads first, in AGENTS.md.
- **The Desk.** Your brains, each a spine of its own colour, one press apart. Notes that read as they will look, or as written; links between them as plain paths an AI can follow, written anew when a note is renamed or moved; search across every brain. What an AI always reads stands above them, numbered in the order it is read.
- **Modules** — new. One list of what MY.UX holds and offers, each with a guide. What a module would write into your home is shown before you add it; taking it out touches no note of yours.
- **Session logs** — new, the first module. Your sessions with an AI written down, prompt by prompt, as plain files. *New log* makes one and gives you the line your AI starts with; you choose what it reads first, and see how much that is. A log opens in the Desk turn by turn, and fills as your AI writes into it.
- **Nothing written quietly** — new. What MY.UX writes into a file by itself is marked, in the lists and in the file, until you accept it.
- **Safe saving.** An AI, git and you can write the same files: a save the disk has moved past is refused, never written over. What you typed and did not save is still there when you come back. A note changed from outside carries a mark until you look.
- **The look.** Light and dark, in five palettes of colour — or in a colour taken from a picture of your own behind it.

Skills are next. There is no ready-made download yet: MY.UX runs from its source, as below.

## Working on it

[`AGENTS.md`](AGENTS.md) holds the rules MY.UX is built by — for people, and for the AI they work with. Read it first.

You need [Node.js](https://nodejs.org) 24 or newer, and git. Then, in a clone:

```
npm install
npx --no install-electron --no
git config core.hooksPath .githooks
npm run dev
```

The second line fetches Electron's own program, which MY.UX runs in: Electron fetches it only when asked. The third turns on the commit guard, so no key can be committed by mistake. The fourth opens MY.UX.

## Shared as it is

MY.UX is shared as it is. Issues and requests are read, and carry no promise.

## Licence

MIT — see [`LICENSE`](LICENSE).
