# Contributing to MY.UX

I read issues and pull requests, but I can't promise anything.

## Something doesn't work

[Open an issue](https://github.com/SioWorks/MY.UX-Core/issues/new/choose) and tell me what you did, what happened and what you expected instead. Please add your version of MY.UX and your system. Some problems only show up on one of the three. You find the version when you click the name MY.UX at the top.

A screenshot helps, but it can show your notes, and issues are public. Look at it before you attach it.

If it's a security problem, don't open an issue. [`SECURITY.md`](SECURITY.md) says where to send it.

## You have an idea

Open an issue for that too. Start with what you'd like to do and what stops you today.

## You want to change something yourself

If it's more than a small fix, ask in an issue first. It may not fit, and then you'd have done the work for nothing.

1. Fork this repository and get your copy with git.
2. Run these in its folder:

   ```
   npm install
   npx --no install-electron --no
   git config core.hooksPath .githooks
   ```

   The last line turns on the commit guard, so you don't commit a key by mistake.
3. Read [`AGENTS.md`](AGENTS.md). Its laws hold for every change. If you work with an AI, it should read that file too.
4. Make your change. A test belongs to it, and so does the note in [`docs/`](docs/README.md) if what it says isn't true any more.
5. Run `npm run check`. It checks the code, builds MY.UX and tries it out in a real window. Those windows stay out of your way.
6. Open a pull request. GitHub runs the same check on macOS, Linux and Windows.

This repository gets one commit for each version, so I don't merge pull requests with GitHub's button. If I take your change, it comes with the next version.

By sending a change you agree that it's shared under the [MIT licence](LICENSE), like the rest of MY.UX.
