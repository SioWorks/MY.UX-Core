# The update

**"Check for updates", under MY.UX's name in the bar**. A new release is a press away: MY.UX closes, brings itself up to date and opens again. The home is not touched.

## What the person sees

- **The name is a place of its own** (`src/renderer/src/menus/NameMenu.tsx`): the version that is here, and *Check for updates*. **GitHub is asked only when it is pressed,** never by itself.
- **A newer version says what it brings** before anything is done: its lines from `CHANGES.md`, and those of every version between. *Update now* takes it. Put away, the name keeps a dot. **Only a higher number is a newer version:** one put right in its checks alone, under the same number, is not offered, and comes along with the next.
- **MY.UX closes as the person closes it:** what was typed and not saved is there again, what was on its way for a repository ends first. In the terminal stands what is done.
- **Open again, the menu says by itself what became of it:** *up to date*, with what came; or that the new version wasn't installed, and why. It opens for that once; another window opened after it says nothing by itself, and has it in the menu.
- **Where it cannot be done it is said, and not offered:** files of MY.UX changed by hand; a copy that went its own way; one downloaded without git, which has nothing to go on from; one not started with `npm run dev`; the workshop, into which nothing released comes. A person without git, or GitHub out of reach: said too.

## How it is done

**A program cannot change the ground it stands on.** So `npm run dev` starts `scripts/start.mjs`, the starter: it starts MY.UX with its tools and stays behind it in the terminal. It uses nothing but Node and git, for its own tools may be the ones that are renewed.

1. **Asked** (`src/main/itself/updating.ts`): git fetches the released state of MY.UX-Core into `refs/myux/next`, beside the version that is here; nothing of that changes. Its version, its `CHANGES.md` and whether this copy can go on to it are read there. The workshop and a copy without git look at it in a store of their own that goes again.
2. **Update now:** MY.UX closes with the number 75. The starter puts exactly the state that was shown in place (`git merge --ff-only`), never what came since, and never over a file of the person's own that git leaves out.
3. **The tools are renewed only where they changed:** `package-lock.json` is compared without MY.UX's own version in it. The old tools stand aside as `node_modules.before` until the new ones have proved themselves.
4. **Built once before it is opened,** and opened. **The new version has proved itself when its window has asked for its home** — it tells the starter so (`MYUX_UP`). Until then `refs/myux/before` names the version before.

**Whatever goes wrong, the version before opens again,** with its tools: the new one cannot be built, its tools do not come, it ends before its window is up, the computer goes off in the middle. **The next start looks for `refs/myux/before` before it opens anything,** and goes back first: a new version that hangs is ended with Ctrl+C, and the one before is there again. That mark is the last thing to go on the way back, so that the way back may be cut off too; and tools left over from an earlier update go before a new one begins, so that they are never taken for good ones. Where another program holds a file of the folder, or git itself at work there, it is said, the mark stays, and the next start goes on. **Nothing changed by hand is written over;** only npm's own change to its list is taken for none. Files that stand changed while a version is on trial — half put in place when the computer went off, or the person's own by then — are set aside in git's stash.

**While it works there is no window,** and somebody may start MY.UX a second time: that start sees the first by a file in the system's folder for passing things, says so, and ends.

**What each version brings stands in `CHANGES.md`,** a heading for each version and a line for each thing, short enough to be read in a menu. A check holds that the version MY.UX carries has its lines.

**Trust:** what is taken is what stands in MY.UX-Core on GitHub, over git's own safe way there, by the address written in the code (`CORE`). Whoever may write there may bring code to everyone who presses the button; that is why nothing is ever taken without the press.

## How it is checked

`tests/unit/start.test.ts` — the starter on a scratch copy whose tools are stand-ins, on every system: started and ended with MY.UX; the version fetched brought; the tools renewed where they changed; tools that do not come, a version that cannot be built, one whose window never comes, one closed the moment its window is up, one cut off in the middle — the version before again, its tools too, and nothing left behind; files changed by hand; a file of one's own where a new one belongs; a copy that went its own way; started twice; tools held by another program. **Once with npm itself,** started by `npm run dev` as a person does it, its tools taken from a folder beside it. `tests/unit/updating.test.ts` — the newest version asked of a made-up GitHub, nothing here changed by it; everything that stands in the way; `CHANGES.md` read. `tests/window/update.spec.ts` — the menu: nothing newer, two versions newer, the dot, *Update now* closing with its number, words not saved there after it; what stands in the way said.

**Tried whole, with the real tools,** on a Mac on 27.12.2026: a scratch copy of MY.UX at 0.3.0, a made-up MY.UX-Core with a 0.3.1 whose tools differed; pressed through in its window. Ten seconds after *Update now* the new version was open and said so. **And for real, from GitHub,** the same day: a scratch copy of 0.3.1 as it first went out, *Check for updates* and *Update now* pressed in its window, the state put right after that brought from MY.UX-Core; open again in under three seconds, and asked once more it was the newest. That one had no new tools.

## Learned

- **The number a program ends with passes through electron-vite,** so the starter hears it; a program ended by the person ends with 0.
- **A check whose made-up GitHub answers from its own process must not wait for git in that process:** both wait for each other for good.
- **On Windows a setting's name counts once, however it is written,** and the tests' own tool hands every setting on in capitals too: laid beside the first, the stand-in for npm lost to the real one. `around` in the test takes the old name out first.
- **The way back is let go of when MY.UX ends, too, not only while it runs.** The starter looked for the new window three times a second; closed in between, or while git was still at it, the note of the version before stayed, and the next start went back to it. Found on GitHub's slow Windows, where a check closed that quickly.
- **A mark that says "not finished" goes last.** The way back first took its own mark away and then moved the tools: cut off between the two, nothing knew any more that it was under way, and the copy never opened again. Found by a review before the first release with the button.
