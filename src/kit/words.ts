import { type AiRefusal, LONGEST } from "../shared/ai";
import type { Refusal } from "../shared/bridge";
import type { GitHubRefusal } from "../shared/github";

// What a refusal of the core means, in plain words — said the same way by the shell and every part.
export const REFUSED: Record<Refusal, string> = {
  "no-home": "There is no home folder.",
  outside: "That leads out of your home.",
  name: 'That name will not work on every system: leave out : ? * " < > | / \\, a dot at the start, and names like CON.',
  "not-a-note": "Only notes — .md files — open here.",
  "not-text": "That is not text.",
  "too-large": "That note is larger than 5 MB.",
  missing: "That is not there any more.",
  exists: "One of that name is already there.",
  "same-name": "One differing only in capitals is already there.",
  changed: "It changed on disk since it was opened.",
  "into-itself": "A folder cannot go inside itself.",
  "too-long": "That path would be longer than 200 characters.",
  "not-a-picture": "That is not a picture MY.UX can show.",
  bin: "The computer did not take it into the bin.",
  computer:
    "Your computer refused: a file is in use, the disk is full, or MY.UX may not write there.",
};

/** Why an AI was not asked, or gave nothing to use; `ai` is its name. */
export const AI_REFUSED: Record<AiRefusal, (ai: string) => string> = {
  "no-key": () => "There is no key yet. Add one under API, at the top.",
  "no-safe": () => "This computer has no safe place for a key, so MY.UX does not keep one here.",
  locked: () => "Your computer did not open the key. Remove it under API and add it again.",
  "not-a-key": () => "That is not a key.",
  "others-key": (ai) => `That is a key for ${ai}.`,
  key: (ai) => `${ai} does not take this key.`,
  credit: (ai) => `${ai} takes the key, but there is no credit left on its account.`,
  busy: (ai) => `${ai} is busy, or your limit there is reached. Try again in a moment.`,
  model: (ai) => `Your key for ${ai} may not use this model. Choose another under API.`,
  offline: (ai) => `${ai} could not be reached. Is this computer online?`,
  slow: (ai) => `${ai} did not answer in time.`,
  empty: () => "There is nothing to send.",
  "too-long": () => `That is too long: ${LONGEST.toLocaleString()} characters at most.`,
  declined: (ai) => `${ai} would not do this.`,
  "holds-key": () =>
    "Something in these files looks like a key or a password, so nothing was sent. Commit shows where.",
  "moved-on": () => "These files changed meanwhile, so nothing was sent. Look at them again.",
  cut: (ai) => `${ai}'s answer was cut off, so nothing was changed.`,
  odd: (ai) => `${ai}'s answer could not be used, so nothing was changed.`,
  computer: () => "Your computer refused: the disk is full, or MY.UX may not write there.",
};

/** Why a repository did not come. */
export const GITHUB_REFUSED: Record<GitHubRefusal, string> = {
  ...REFUSED,
  "no-link":
    "That is not a link to a repository on GitHub. One looks like github.com/name/repository.",
  listed: "That repository is in your home already.",
  "home-itself":
    "That is your home itself. It stands on this page already, and a second copy would only lead you astray.",
  busy: "Another repository is on its way. One comes at a time.",
  "no-git": "There is no git on this computer, and only git can fetch a repository. It is free.",
  "not-found":
    "GitHub shows this computer no such repository. Either the link is wrong, or the repository is private and git on this computer is not signed in to GitHub with an account that may see it.",
  "sign-in": "GitHub does not take the sign-in that git has on this computer any more.",
  offline: "GitHub could not be reached, or the line broke off. Is this computer online?",
  files: "Some of its files have names this computer cannot hold.",
  stopped: "Stopped.",
  list: "The list of your repositories, parts/github/github.json, is not one this MY.UX can read.",
  "no-history": "There is no git repository in this folder.",
  apart:
    "Both sides went on: this repository has commits GitHub does not have, and GitHub has others. MY.UX does not join them.",
  "in-the-way": "Files changed here would be written over. Commit them first, or put them aside.",
  // of a repository its files are meant, not a note
  changed: "Something changed here meanwhile, so nothing was done. Look at it again.",
  midway: "A merge is only half done in this repository. Finish it first, or ask an AI to.",
  "at-work": "Another program is at work in this repository's git just now. Try again in a moment.",
  "no-branch":
    "This repository stands on no branch, and a commit made there would be lost. Ask an AI to put it back on one.",
  who: "Git on this computer does not know yet whose commits these are.",
  "no-words": "Say in a few words what you did.",
  nothing: "Nothing is left here to commit or to push.",
  pushed: "GitHub has this commit already, so it is not taken back.",
  joined: "This commit joins two sides. MY.UX does not take one like that back.",
  "too-many":
    "More than 1,000 files wait here. As a rule that is a folder git should leave out, such as node_modules. Ask an AI to add it to .gitignore.",
  "too-heavy":
    "One of these files is larger than 100 MB, and GitHub takes none of that size. Nothing was done.",
  elsewhere:
    "This repository's git pushes to another place than the one it comes from. MY.UX pushes only where it can say where.",
  behind:
    "GitHub has something new that this computer does not, and a push would write over it. Get the newest first.",
  "no-right":
    "GitHub lets this computer read this repository, not write to it. It is somebody else's, or the sign-in that git has may not.",
  protected:
    "GitHub's own rules for this branch do not take a push from here. Whoever set them up can tell why.",
  "github-key": "GitHub found a key in what was sent, and took none of it.",
  "large-files":
    "This repository keeps large files apart from git, and their own program did not send them along. Push it from a terminal.",
  workflow:
    "These commits change what GitHub runs for this repository, and the sign-in that git has may not do that.",
  git: "Git said no, and MY.UX does not know why.",
  "no-gh":
    "Your repositories to choose from, the checks, the version that is live and the releases come from GitHub's own program, gh, and it is not on this computer. It is free. You sign in there, and MY.UX sees no password.",
  "gh-sign-in":
    "Your repositories to choose from, the checks, the version that is live and the releases come from GitHub, and nobody is signed in there on this computer. Sign in at the top of this page.",
  limit: "GitHub was asked too often for now. It answers again within the hour.",
  "code-late": "The code was not typed in time. Begin again for a new one.",
  "code-refused": "On GitHub's page the sign-in was turned down.",
  "bad-name": "GitHub takes letters, numbers, strokes and dots in a name, 100 at most.",
  "name-taken": "You have a repository of that name on GitHub already.",
  "went-on": "Something happened to it on GitHub meanwhile, so nothing was done. Look at it again.",
  draft: "Whoever proposes it says that it is not done yet.",
  rules:
    "The repository's own rules want more first, such as a check that passed or somebody's look at it. Its page on GitHub says what.",
  "not-fitting":
    "Both sides changed the same places, and GitHub does not decide between them. Ask an AI to bring the two together.",
  "too-far": "MY.UX looks through the first 300 files. This one stands on GitHub.",
  "bad-version": "GitHub takes letters, numbers, dots and strokes for a version, and no spaces.",
  "version-taken":
    "There is a version or a tag of that name on GitHub already. Give this one another.",
  "key-inside":
    "Something in these words looks like a key or a password, so nothing was published. Take it out first.",
  "still-runs":
    "GitHub is still at work on the checks of this version. Try again when all of them are done.",
  "no-lines": "GitHub has none of the lines this check wrote, or not any more.",
  "not-again":
    "GitHub does not run this check again. As a rule it is more than a month old. A new push starts new ones.",
  odd: "GitHub's answer is not one MY.UX can read.",
};
