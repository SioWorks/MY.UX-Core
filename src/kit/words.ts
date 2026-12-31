import { type AiRefusal, LONGEST } from "../shared/ai";
import type { Refusal } from "../shared/bridge";
import type { GitHubRefusal } from "../shared/github";

// What a refusal of the core means, in plain words — said the same way by the shell and every part.
export const REFUSED: Record<Refusal, string> = {
  "no-home": "There's no home folder.",
  outside: "That's outside your home.",
  name: "That name doesn't work on every system. Leave out : ? * \" < > | / \\, a dot at the start, and names like CON.",
  "not-a-note": "Only notes open here, so .md files.",
  "not-text": "That isn't text.",
  "too-large": "That note is larger than 5 MB.",
  missing: "That isn't there any more.",
  exists: "There's already one with that name.",
  "same-name": "There's already one with that name in different capitals.",
  changed: "It changed on disk after you opened it.",
  "into-itself": "A folder can't go into itself.",
  unreadable:
    "MY.UX can't read my.ux.json in your home, so nothing was changed there. Look for a git conflict in it.",
  "too-long": "That path is too long. 200 characters is the limit.",
  "not-a-picture": "MY.UX can't show that kind of picture.",
  bin: "Your computer didn't move it into the bin.",
  computer:
    "Your computer refused. A file is in use, the disk is full, or MY.UX isn't allowed to write there.",
};

/** Why a picture was not taken. */
export const PICTURE_REFUSED: Record<Refusal, string> = {
  ...REFUSED,
  "too-large": "That picture is larger than 25 MB. Choose a smaller one.",
};

/** Why an AI was not asked, or gave nothing to use; `ai` is its name. */
export const AI_REFUSED: Record<AiRefusal, (ai: string) => string> = {
  "no-key": () => "There's no key yet. Add one under API, at the top.",
  "no-safe": () => "This computer has no safe place for a key, so MY.UX doesn't keep one here.",
  locked: () => "Your computer couldn't unlock the key. Remove it under API and add it again.",
  "not-a-key": () => "That isn't a key.",
  "others-key": (ai) => `That's a key for ${ai}.`,
  key: (ai) => `${ai} doesn't accept this key.`,
  credit: (ai) => `${ai} accepts the key, but there's no credit left on the account.`,
  busy: (ai) => `${ai} is busy, or you've reached your limit there. Try again in a moment.`,
  model: (ai) =>
    `Your key for ${ai} isn't allowed to use this model. Choose another one under API.`,
  offline: (ai) => `MY.UX couldn't reach ${ai}. Is this computer online?`,
  slow: (ai) => `${ai} didn't answer in time.`,
  empty: () => "There's nothing to send.",
  "too-long": () => `That's too long. ${LONGEST.toLocaleString()} characters is the limit.`,
  declined: (ai) => `${ai} refused to do this.`,
  "holds-key": () =>
    "Something in these files looks like a key or a password, so nothing was sent. Click Commit to see where.",
  "moved-on": () => "These files changed in the meantime, so nothing was sent. Look at them again.",
  cut: (ai) => `${ai}'s answer was cut off, so nothing was changed.`,
  odd: (ai) => `${ai}'s answer couldn't be used, so nothing was changed.`,
  computer: () => "Your computer refused. The disk is full, or MY.UX isn't allowed to write there.",
};

/** Why a repository did not come. */
export const GITHUB_REFUSED: Record<GitHubRefusal, string> = {
  ...REFUSED,
  "no-link":
    "That isn't a link to a repository on GitHub. It should look like github.com/name/repository.",
  listed: "That repository is already in your home.",
  "home-itself":
    "That's your home itself. It's already on this page, and a second copy would only confuse you.",
  busy: "Another repository is being downloaded. Only one at a time.",
  "no-git": "There's no git on this computer, and you need it to download a repository. It's free.",
  "not-found":
    "GitHub doesn't show this repository to your computer. Either the link is wrong, or it's private and git on this computer isn't signed in to GitHub with an account that can see it.",
  "sign-in": "GitHub no longer accepts the sign-in that git has on this computer.",
  offline: "MY.UX couldn't reach GitHub, or the connection broke off. Is this computer online?",
  files: "Some of its files have names that don't work on this computer.",
  stopped: "Stopped.",
  list: "This MY.UX can't read the list of your repositories, parts/github/github.json.",
  "own-programs":
    "The git settings in this folder can start programs or lead somewhere else, so MY.UX doesn't add it. Ask an AI to take those settings out of .git/config, or move the folder out of github/ and download the repository again.",
  "no-history": "There's no git repository in this folder.",
  apart:
    "Both sides have new commits. This repository has some that GitHub doesn't have, and GitHub has others. MY.UX doesn't join them.",
  "in-the-way":
    "This would overwrite files you changed here. Commit them first, or put them aside.",
  // of a repository its files are meant, not a note
  changed: "Something changed here in the meantime, so nothing was done. Look at it again.",
  midway: "There's an unfinished merge in this repository. Finish it first, or ask an AI to.",
  "at-work": "Another program is using this repository's git right now. Try again in a moment.",
  "no-branch":
    "This repository isn't on a branch, so a commit would get lost. Ask an AI to put it back on one.",
  who: "Git on this computer doesn't know yet who you are.",
  "no-words": "Say in a few words what you did.",
  nothing: "There's nothing left to commit or push here.",
  pushed: "GitHub already has this commit, so you can't undo it here.",
  joined: "This commit joins two sides. MY.UX can't undo one like that.",
  "too-many":
    "More than 1,000 files are waiting here. That's usually a folder git should leave out, like node_modules. Ask an AI to add it to .gitignore.",
  "too-heavy":
    "One of these files is larger than 100 MB, and GitHub doesn't accept files that size. Nothing was done.",
  elsewhere:
    "This repository pushes to a different place than the one it came from. MY.UX only pushes when it can tell you where.",
  behind:
    "GitHub has something new that this computer doesn't have, and a push would overwrite it. Get the latest first.",
  "no-right":
    "GitHub lets this computer read this repository but not change it. It belongs to somebody else, or git's sign-in isn't allowed to.",
  protected:
    "GitHub's rules for this branch don't allow a push from here. Whoever set them up can tell you why.",
  "github-key": "GitHub found a key in what was sent and didn't accept any of it.",
  "large-files":
    "This repository keeps large files outside git, and the program for them didn't send them along. Push it from a terminal.",
  workflow:
    "These commits change what GitHub runs for this repository, and git's sign-in isn't allowed to do that.",
  git: "Git said no, and MY.UX doesn't know why.",
  "no-gh":
    "MY.UX gets your repositories, the checks, the live version and the releases from GitHub's own program, gh, and it isn't on this computer. It's free. You sign in there, and MY.UX never sees your password.",
  "gh-sign-in":
    "MY.UX gets your repositories, the checks, the live version and the releases from GitHub, and nobody is signed in on this computer. Sign in at the top of this page.",
  limit: "MY.UX asked GitHub too often. It answers again within an hour.",
  "code-late": "The code wasn't entered in time. Start again to get a new one.",
  "code-refused": "The sign-in was turned down on GitHub's page.",
  "bad-name":
    "A name on GitHub can have letters, numbers, hyphens and dots, 100 characters at most.",
  "name-taken": "You already have a repository with that name on GitHub.",
  "went-on": "Something changed on GitHub in the meantime, so nothing was done. Look at it again.",
  draft: "Whoever proposed it says it isn't finished yet.",
  rules:
    "The repository's rules ask for something else first, like a passed check or a review. Its page on GitHub says what.",
  "not-fitting":
    "Both sides changed the same places, and GitHub can't decide between them. Ask an AI to bring the two together.",
  "too-far": "MY.UX only shows the first 300 files. You can see this one on GitHub.",
  "bad-version": "A version on GitHub can have letters, numbers, dots and hyphens, but no spaces.",
  "version-taken":
    "There's already a version or a tag with that name on GitHub. Give this one a different name.",
  "key-inside":
    "Something in this text looks like a key or a password, so nothing was published. Remove it first.",
  "still-runs":
    "GitHub is still running the checks for this version. Try again when they're all done.",
  "no-lines": "GitHub doesn't have the lines this check wrote, or not any more.",
  "not-again":
    "GitHub doesn't run this check again. It's probably more than a month old. A new push starts new checks.",
  odd: "MY.UX can't read GitHub's answer.",
};
