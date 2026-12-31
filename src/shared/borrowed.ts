import { onGitHub } from "./github";
import { type SkillSet, skillNameOf } from "./skills";

// SKILLS AND PLUGINS OF OTHERS, FROM GITHUB: found in Claude's own list or by a link, looked at before
// anything of them is in the home, and taken part by part. What was taken lies in `borrowed/`, a folder
// for each, held as it was. The names, for the engine and the window alike.

/** The folder of the home that holds them. */
export const BORROWED = "borrowed";
/** Where each came from, and what was taken of it. */
export const BORROWED_LIST = "parts/toolbox/borrowed.json";
/** In a borrowed folder: what was taken and is switched off. No AI looks there. */
export const OFF = "off";
/** A path within a borrowed folder, switched on or off. */
export const isOffAt = (at: string) => at.startsWith(`${OFF}/`);

/** "frontend-design" as a name over a page: "Frontend design". */
export const nameSaid = (name: string) =>
  name.replaceAll("-", " ").replace(/^\p{L}/u, (letter) => letter.toUpperCase());

/** The brain in which an AI notes what it thinks of them, a note for each: `Tidy notes.md`. */
export const CARE = "brains/Toolbox";
export const careNote = (box: string) => `${CARE}/${nameSaid(box)}.md`;
/** The note there that lists those that are wanted, a link in each line. */
export const WANTED_NOTE = `${CARE}/WANTED.md`;
/** The skill that tells an AI how it goes about all that. */
export const CARE_SKILL = "care-for-my-skills";

/** One that is wanted and not here yet: its link, why, and the note on it, where there is one. */
export type Wanted = { link: string; name: string; why: string; note: string | null };

const LINKED = /(?:https?:\/\/)?(?:www\.)?github\.com\/[\w.-]+\/[^\s)>\]"'`|]+/i;
/** What a list of links asks for, line by line; one that is ticked or struck through is done with. */
export function wantedIn(text: string): (Omit<Wanted, "note"> & { from: string; path: string })[] {
  const found = new Map<string, ReturnType<typeof wantedIn>[number]>();
  for (const line of text.split(/\r?\n/)) {
    const [said] = LINKED.exec(line) ?? [];
    if (!said || /^\s*[-*]\s*\[x\]|~~/i.test(line)) continue;
    const link = said.replace(/[.,;:]+$/, "");
    const at = onGitHub(link);
    if (!at) continue;
    const { path } = insideLink(link);
    const why = line
      .slice(line.indexOf(said) + said.length)
      .replace(/^[\s)>\]"'`|.,;:\u2013\u2014-]+/, "")
      .trim();
    const name = nameSaid(skillNameOf(path.split("/").pop() || at.name));
    found.set(`${at.owner}/${at.name}/${path}`.toLowerCase(), {
      link,
      name,
      why,
      from: `${at.owner}/${at.name}`,
      path,
    });
  }
  return [...found.values()];
}

/** Who looked at a plugin before it stood in Claude's list, by that list's own word. */
export type Review = "anthropic" | "partner";

/** A plugin in the list Claude keeps on this computer. */
export type OnOffer = {
  id: string;
  name: string;
  line: string;
  /** "owner/repository", and where in it. */
  from: string;
  version: string | null;
  review: Review | null;
};
/** What was found of these words: the first of them, how many there are, and out of how many; `of` 0: this computer has no such list. */
export type Finds = { offers: OnOffer[]; many: number; of: number };

/** What a licence allows, as far as its text is a known one. */
export type Licence = { kind: "free" | "same" | "own" | "none"; name: string };

/** A plugin inside a repository that holds several. */
export type Inner = { name: string; path: string; line: string };

/** A state of a repository looked at, none of it in the home yet. */
export type LookedAt = {
  from: string;
  path: string;
  commit: string;
  /** Several plugins, of which one is to be chosen; then there is no `set`. */
  several: Inner[];
  /** The one looked at, as any other; its files are read under the number `LOOKED`. */
  set: SkillSet | null;
  licence: Licence;
  review: Review | null;
  /** Texts in it that hold something a reader does not see: a comment, letters without a width. */
  hides: string[];
  /** Texts that have a program run as soon as an AI opens them. */
  atOnce: string[];
  /** The borrowed folder that holds it already, and what of it was taken. */
  held: { box: string; parts: string[] } | null;
  /** Something else stands where Claude's shortcut to it would: taken, it stays off for Claude. */
  isBlocked: boolean;
  /** A plugin Claude has on already: of the same name, or with the one skill this is. */
  twice: string | null;
  /** Given for what is new in one that is held: then `set` holds just the parts that were taken. */
  news?: News;
};

/** A file of what is held that is another one in the newer state, or a connector, named as a part. */
export type NewsFile = { file: string; kind: "added" | "changed" | "deleted" };
/** What is new in one that is held, as far as it touches the parts that were taken. */
export type News = {
  /** The folder in `borrowed/`, the state that is newer, and its version, where that is another than the one held. */
  box: string;
  commit: string;
  version: string | null;
  files: NewsFile[];
  /** Parts that were taken and are not there any more, by name. */
  gone: string[];
  /** What was not so before, and wants a look first. */
  look: {
    /** The licence before, where it is another one now. */
    licence: string | null;
    programs: string[];
    hides: string[];
    atOnce: string[];
  };
};
/** The number of what is looked at, while its files are read. */
export const LOOKED = "looked";

/** What is to be looked at: one from the list, one by its link, one inside what is looked at, or one that is held as it was. */
export type LookFor =
  | { offer: string }
  | { link: string }
  | { inner: string }
  | { box: string }
  /** What is new in one that is held. */
  | { news: string };

/** What was taken and where from, as the home notes it. */
export type HeldAt = {
  /** Its folder in `borrowed/`. */
  box: string;
  /** Null where the list does not know it any more. */
  from: string | null;
  path: string;
  commit: string;
  /** The day it was taken: "2027-03-24". */
  at: string;
  /** When that state was made, on GitHub: only a later one is new. */
  made?: string;
  /** A newer state the person looked at and does not want: it is not told of again. */
  stay?: string;
  /** Which parts were taken, by their names there: noted only where another of the same name lies there too. */
  parts?: string[];
};

/** A part of a plugin, named for being taken or switched: a skill by its folder, a command or a helper by its file, a connector by its name. */
export const connectorPart = (name: string) => `connector:${name}`;
export const partsOf = (set: SkillSet): string[] => [
  ...set.skills.map((s) => s.at),
  ...[...set.commands, ...set.helpers].map((b) => b.file),
  ...set.connectors.map((c) => connectorPart(c.name)),
];

const REF = /^[\w.][\w./-]*$/;
/** Where a link to GitHub leads inside its repository: `…/tree/main/skills/water`, a state and a folder. */
export function insideLink(pasted: string): { ref: string; path: string } {
  const none = { ref: "HEAD", path: "" };
  if (!onGitHub(pasted)) return none;
  const [, , ref = "", rest = ""] =
    /github\.com\/[^/]+\/[^/]+\/(tree|blob)\/([^/?#]+)\/?([^?#]*)/i.exec(pasted.trim()) ?? [];
  if (!REF.test(ref)) return none;
  let names: string[];
  try {
    names = decodeURIComponent(rest).split("/").filter(Boolean);
  } catch {
    // a percent sign that begins no letter: nobody can say which folder is meant
    return none;
  }
  // a link to the text itself means the skill it is of
  if (/\.md$/i.test(names.at(-1) ?? "")) names.pop();
  return { ref, path: names.includes("..") ? "" : names.join("/") };
}
