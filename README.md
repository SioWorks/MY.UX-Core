# MY.UX

A workbench for working with AI. Your brains — your notes, and the rules an AI reads first — your skills and your logs, in one folder you own, shown so that you see what an AI reads. Other parts — your day, trading — you switch on when you want them.

**Your work stays yours:** a folder on your computer, plain files you can read, back up and take anywhere. MY.UX shows it, edits it and connects it, and keeps nothing it cannot rebuild.

For macOS, Linux and Windows.

## Where it stands

**Version 0.1.1.** MY.UX asks where your work lives and makes that folder — your home — with its foundation: the rules any AI reads first, in AGENTS.md, shown in the order an AI reads them. Its first part is the Desk: your brains, each a spine of its own colour, one press apart; notes that read as they will look, or as written, with a toolbar; links between notes as plain paths an AI can follow, written anew when a note is renamed or moved; search across every brain; a note an AI changed, marked until you look. It saves safely while an AI or git writes the same files. Light and dark, in five palettes of colour — or in a colour taken from a picture of your own behind it.

## Working on it

[`CLAUDE.md`](CLAUDE.md) holds the rules MY.UX is built by — for people, and for the AI they work with. Read it first.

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
