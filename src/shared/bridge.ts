// THE BRIDGE: the one list of requests the window may make. The engine answers
// them on the desktop; a web version later answers the same list. The window
// sees nothing else of the computer.
//
// Paths here are always inside the home folder, written with "/" whatever the
// system: "brains/Work/today.md".

import type { AiChoice, AiId, AiResult, AiState, AiUse } from "./ai";
import type { Finds, LookedAt, LookFor } from "./borrowed";
import type { Changed } from "./changed";
import type { Coloured, Colours } from "./colours";
import type { DeckPiece } from "./deck";
import type {
  AboutGitHub,
  Checks,
  FileLines,
  GitHubResult,
  GitHubRoom,
  History,
  InCommit,
  Inside,
  Loose,
  NewRepository,
  Offers,
  PageOf,
  Proposals,
  Releases,
  Repositories,
  Sent,
  Shown,
  SignedIn,
  Standing,
  TakenBack,
  ToCommit,
  ToPublish,
  ToPush,
  Who,
  WhyFailed,
  Year,
} from "./github";
import type { Orders } from "./order";
import type { Ability, Opened, Reading, SkillAi, SkillsRoom, Toolbox } from "./skills";
import type { Here, Newest, NotAsked } from "./update";
import type { Written, WrittenPlace } from "./written";

/** Where this computer's home folder stands. */
export type HomeState =
  | { state: "none" }
  | { state: "missing"; path: string }
  /** It is there, but its my.ux.json cannot be read: not whole, or with a conflict of git's in it. */
  | { state: "unreadable"; path: string }
  /** `shown`: where it is, as a person reads it — `~/Documents/Mine`. */
  | { state: "ready"; path: string; name: string; shown: string };

/** Why making or opening a home did not happen. */
export type HomeRefusal =
  | "canceled"
  | "not-empty"
  | "not-a-home"
  | "newer"
  | "unreadable" // its my.ux.json is there and cannot be read
  | "computer"; // the computer refused: no room, no right to write there

export type HomeResult = { ok: true; home: HomeState } | { ok: false; reason: HomeRefusal };

/** Why a request about notes was refused. */
export type Refusal =
  | "no-home" // there is no home folder ready
  | "outside" // the path leads out of the home folder
  | "name" // a name no system can hold safely
  | "not-a-note" // not a .md file
  | "not-text" // not UTF-8 text, or holds a zero byte
  | "too-large" // larger than a note may be
  | "missing" // nothing there
  | "exists" // a new note where one already stands
  | "same-name" // differs from a neighbour only in capitals
  | "changed" // the note changed since it was read
  | "into-itself" // a folder moved into itself
  | "unreadable" // the home's my.ux.json is there and cannot be read
  | "too-long" // a path longer than a path inside the home may be
  | "not-a-picture" // a file chosen as a picture that is none
  | "bin" // the computer did not take it into its bin
  | "computer"; // the computer itself refused: no room, no right, a file in use

export type Result<T> = { ok: true; value: T } | { ok: false; reason: Refusal };

/** A note or folder in a brain. A note carries when it last changed, for showing — never for saving. */
export type NoteEntry = { path: string; kind: "note" | "folder"; changed?: number };

/** A note as read: its text, and the fingerprint of that text. */
export type Note = { path: string; text: string; version: string };

/** A note opened: as it stands, and its text as this person last saw it here; null for one never met before. */
export type Looked = Note & { was: string | null };

/** How a note differs from how it was last seen here, place by place; `made`: it was never seen, all of it is new. */
export type Differs = { path: string; made: boolean; changed: Changed[] };

/** A note measured: its words — null for one that cannot be read — and its links that lead nowhere, each with its line. */
export type Measured = { path: string; words: number | null; lost: { line: number; to: string }[] };

/** A place a search found: a note, and the line — 0 for its name. */
export type Hit = { path: string; line: number; text: string };

/** A note or folder moved or renamed: where it stands now, and the notes whose links were mended; `left`, those whose links could not be, and lead to the old place still. */
export type Moved = { path: string; links: number; notes: string[]; left?: string[] };

/** What a brain's folder holds, all of it: its notes, what MY.UX does not show, and the notes elsewhere that point into it. */
export type BrainHolds = { notes: number; others: number; git: boolean; pointing: number };

/** A file an AI reads before anything: the foundation, and what it brings in. */
export type FoundationFile = {
  /** Home-relative; as written, when it lies outside the home. */
  path: string;
  /** Inside the home, where MY.UX may open it. */
  inside: boolean;
  there: boolean;
  /** Its words, when it is a note MY.UX could read. */
  words: number | null;
  /** The file that brings it in; null for CLAUDE.md, CLAUDE.local.md and AGENTS.md themselves. */
  by: string | null;
  /** 0 for a file at the top; one more for each bringing in. */
  depth: number;
};

/** A note that points at another, and the line it does so on. */
export type Pointer = { path: string; line: number };

/** One of MY.UX's own files — its README, the rules it is built by — with what changed since it was last seen. */
export type OwnFile = {
  /** Its file's name: "AGENTS.md". */
  name: string;
  text: string;
  /** Every place that changed; none, when it stands as it was last seen. */
  places: WrittenPlace[];
  /** The version of MY.UX it was last seen in, while something changed since. */
  since: string | null;
};
export type OwnFiles = { version: string; files: OwnFile[] };

/** Light, dark, or as the computer is set. */
export type Mode = "system" | "light" | "dark";

/** How MY.UX looks: one of the palettes in palettes/, light or dark. */
export type Look = {
  /** A palette's name, or "auto": built from the picture's colour. */
  palette: string;
  mode: Mode;
  /** The picture behind, home-relative in `look/`; null for none. */
  picture: string | null;
  /** How soft the picture is, 0 to 1: its blur. */
  soft: number;
  /** How quiet it is, 0 to 1: the ground laid over it. */
  quiet: number;
};

/** The person's choices that travel with the home, kept in `my.ux.json`: the parts switched off, the modules added, the look, their own picture, the model each use of an AI asks, the colours given to files and folders, the order given to what is in a folder, and the pieces of the deck. */
export type Choices = {
  off: string[];
  added: string[];
  look: Look;
  /** The person's own picture at the bar's beginning, home-relative in `look/profile/`; null for none: MY.UX's own mark. */
  profile: string | null;
  ai: AiChoice;
  colours: Colours;
  order: Orders;
  deck: DeckPiece[];
};

/** The file at the top of a home that marks it as one and holds the person's choices. */
export const MARK = "my.ux.json";

/** Something in the home's brains was made, changed or removed. Without a path, anything may have: the computer did not say what. */
export type Change = { path: string; exists: boolean };

export interface Bridge {
  home: {
    current(): Promise<HomeState>;
    make(): Promise<HomeResult>;
    open(): Promise<HomeResult>;
    /** This computer forgets where its home is; the folder and all in it stay as they are. */
    disconnect(): Promise<HomeState>;
  };
  brains: {
    list(): Promise<Result<string[]>>;
    /** Makes a new, empty brain. */
    make(name: string): Promise<Result<string>>;
    /** What goes along when a brain is deleted. */
    holds(name: string): Promise<Result<BrainHolds>>;
    /** Puts a brain, its whole folder, in the system's bin, where it can be taken back. */
    trash(name: string): Promise<Result<string>>;
  };
  notes: {
    list(brain: string): Promise<Result<NoteEntry[]>>;
    read(path: string): Promise<Result<Note>>;
    /** Opens a note for the person to see: read, with how it was last seen. From now on it is seen as it stands. */
    look(path: string): Promise<Result<Looked>>;
    /**
     * Saves a note. `basedOn` is the version it was read at, or null for a new note. `why` is
     * given when it is not the person who writes — "Session logs added": what is written is then
     * marked, in the lists and in the file, until the person accepts it.
     */
    save(
      path: string,
      text: string,
      basedOn: string | null,
      why?: string,
    ): Promise<Result<{ version: string }>>;
    /** What MY.UX wrote into files by itself and the person has not accepted yet. */
    written(): Promise<Result<Written[]>>;
    /** Accepts what was written into these files; the files themselves are not touched. */
    accept(paths: string[]): Promise<Result<null>>;
    /** Every note in every brain of the home. */
    all(): Promise<Result<string[]>>;
    /** How many words every note of the home holds, and which of its links lead nowhere. */
    measure(): Promise<Result<Measured[]>>;
    /** How these notes differ from how they were last seen here. None of them counts as seen by it. */
    differs(paths: string[]): Promise<Result<Differs[]>>;
    /** Every place in every brain where the words stand — in a note's name or text. */
    search(query: string): Promise<Result<Hit[]>>;
    /** Every note that links to this one. */
    pointedFrom(path: string): Promise<Result<Pointer[]>>;
    /** Makes an empty folder inside a brain. */
    makeFolder(path: string): Promise<Result<string>>;
    /** Moves or renames a note or a folder inside the brains; every link that led to it is mended. */
    move(from: string, to: string): Promise<Result<Moved>>;
    /** Puts a note or a folder in the system's bin, where it can be taken back. */
    trash(path: string): Promise<Result<string>>;
    /** The foundation, in the order it is read. Empty where there is none. */
    foundation(): Promise<Result<FoundationFile[]>>;
    /** Makes AGENTS.md and CLAUDE.md where neither, nor CLAUDE.local.md, is there. `why` marks them, as in `save`. */
    makeFoundation(why?: string): Promise<Result<string[]>>;
  };
  /** MY.UX's own files, outside the home: read, never written. */
  own: {
    read(): Promise<OwnFiles>;
    /** The person has seen these as they stand now: what changed in them is marked no more. */
    seen(names: string[]): Promise<null>;
    /** Whether this is the workshop: a MY.UX that is worked on, beside the one that is used. */
    workshop(): Promise<boolean>;
  };
  clipboard: {
    /** The words on the computer's clipboard, for Paste; nothing where it holds none. */
    read(): Promise<string>;
  };
  /** A newer MY.UX. GitHub is asked only when the person presses for it. */
  update: {
    /** The version that is here, and what became of an update just before this start. */
    here(): Promise<Here>;
    /** Asks for the newest version released; or why it is not known. */
    look(): Promise<Newest | NotAsked>;
    /** Closes MY.UX, for the starter to put the version shown in place; false, where it cannot. */
    now(): Promise<boolean>;
    /** Opens MY.UX's own page on GitHub, in the computer's own browser. */
    page(): Promise<null>;
  };
  look: {
    /** The computer's own file window; the picture chosen is kept in the home's `look/`. Null when nothing was chosen. */
    choosePicture(): Promise<Result<string | null>>;
    /** The same for the person's own picture: the square in its middle is kept in `look/profile/`. */
    chooseProfile(): Promise<Result<string | null>>;
    /** The person's own pictures kept there, the last chosen first. */
    profiles(): Promise<Result<string[]>>;
    /** A picture from `look/`, as a data URL the window may show. */
    picture(path: string): Promise<Result<string>>;
  };
  choices: {
    read(): Promise<Result<Choices>>;
    /** Switches a part on or off; the choice is written into `my.ux.json`. */
    switchPart(id: string, on: boolean): Promise<Result<Choices>>;
    /** Adds a module to the home, or takes it out; the choice is written into `my.ux.json`. */
    addModule(id: string, added: boolean): Promise<Result<Choices>>;
    /** Keeps the look in `my.ux.json`. */
    setLook(look: Look): Promise<Result<Choices>>;
    /** Keeps which of the pictures in `look/profile/` is the person's own; null, none. */
    setProfile(picture: string | null): Promise<Result<Choices>>;
    /** Gives a use of an AI — "correct" — its model. */
    setModel(use: AiUse, model: string): Promise<Result<Choices>>;
    /** Gives a note, or a folder inside a brain, its colours; `{}` takes them away. A move, a new name and the bin take them along by themselves. */
    setColour(path: string, given: Coloured): Promise<Result<Choices>>;
    /** Puts what is in a folder of the brains in this order, by name; `null` puts it A to Z again. A move, a new name and the bin take it along by themselves. */
    setOrder(folder: string, names: string[] | null): Promise<Result<Choices>>;
    /** Puts these pieces on the deck, in this order; what is taken off is named as such. */
    setDeck(pieces: DeckPiece[]): Promise<Result<Choices>>;
    /** A note renamed outside MY.UX and known again: its colours and its place go along, once it is gone from `from` and there at `to`. */
    follow(from: string, to: string): Promise<Result<Choices>>;
    /** Tells the window that my.ux.json was written, by whomever: MY.UX, git with what another computer chose, a hand. Returns the way to stop. */
    onChange(listener: () => void): () => void;
  };
  /** The AIs, asked with the person's own keys. A key goes in and never comes back out. */
  ai: {
    /** The keys on this computer, as they may be shown, and where it locks them. */
    state(): Promise<AiState>;
    /** Tries a key with one tiny question to its AI, and keeps it when it is taken. */
    addKey(ai: AiId, key: string): Promise<AiResult<AiState>>;
    removeKey(ai: AiId): Promise<AiResult<AiState>>;
    /** Opens the page where a key for this AI is made, in the computer's own browser. */
    keysPage(ai: AiId): Promise<null>;
    /** This text with its spelling and grammar right; only the text is sent. */
    correct(text: string): Promise<AiResult<{ text: string }>>;
    /** The words for a commit of these files of a repository; what they change is sent, and nothing where it looks like a key is in it. */
    describe(repository: string, files: string[]): Promise<AiResult<{ text: string }>>;
    /** The words for a version of a repository, from the commits that came since the last one; the same holds for what is sent. */
    release(repository: string): Promise<AiResult<{ text: string }>>;
    /** Which skill this sentence would open, the person's own counted whether switched on or not; the sentence is sent, and each skill's name and line. */
    opens(sentence: string): Promise<AiResult<Opened>>;
  };
  /** What an AI knows and can beside its rules: the person's own skills, in the home's `skills/`; and what lies on this computer, and in the Claude account, for Claude. */
  skills: {
    room(): Promise<Result<SkillsRoom>>;
    /** Makes the folder for the skills, where it is not there. */
    makeRoom(): Promise<Result<SkillsRoom>>;
    /** All of it, as it stands; what lies outside the home may be a few seconds old, unless it is wanted `anew`. */
    look(anew?: boolean): Promise<Result<Toolbox>>;
    /** A mark of what lies outside the home: another one once something of it changed. */
    mark(): Promise<string>;
    /** A file of one of the person's own skills — `from` null, the file from `skills/` — or of what came together, by its number: only what `look` named, and only text. */
    read(from: string | null, file: string): Promise<Result<Reading>>;
    /** What a connector of the account can do, as the Claude app noted it. */
    can(connector: string): Promise<Result<Ability[]>>;
    /** Makes a skill with this name and line; answers with where its text stands. */
    make(name: string, line: string): Promise<Result<string>>;
    /** Switches one of the person's own on or off for an AI: a shortcut in that AI's own folder, and nothing else there. What came of it `look` tells, here and wherever something is switched. */
    switch(folder: string, ai: SkillAi, on: boolean): Promise<Result<null>>;
    /** Has Claude's own program switch a plugin of this computer. */
    plugin(id: string, on: boolean): Promise<Result<null>>;
    /** Opens the page of the Claude account where its connectors are switched, in the computer's own browser. */
    account(): Promise<null>;
    /** Searches the list of plugins Claude keeps on this computer; nobody is asked for it. */
    find(words: string): Promise<Result<Finds>>;
    /** Has git fetch one state of a repository into a scratch folder of the computer, and says what is in it. Nothing of it comes into the home by it. One is looked at at a time. */
    lookAt(wanted: LookFor): Promise<GitHubResult<LookedAt>>;
    /** Takes these parts of what is looked at into the home's `borrowed/`, and gives them to Claude by a shortcut; null: the same that are held, in the newer state that is looked at. Answers with its number among what came together. */
    take(parts: string[] | null): Promise<Result<string>>;
    /** Asks GitHub whether what is held is still the newest, once in a while, or at once when it is wanted `anew`; `look` tells of it then. Answers with in how many something is new. */
    news(anew?: boolean): Promise<GitHubResult<number>>;
    /** A file that is new in what is looked at, as it was and as it is. */
    both(file: string): Promise<Result<{ was: string | null; now: string | null }>>;
    /** Stays with what is held: that newer state is not told of again. */
    stay(box: string): Promise<Result<null>>;
    /** How many wait on the list, and in how many something is new, as far as is known: for a count, GitHub is not asked. */
    waits(): Promise<Result<{ wanted: number; news: number }>>;
    /** Brings a skill home that lies loose in an AI's own folder: into `skills/`, a shortcut in its place, and the one that lay there into the computer's bin. */
    bring(ai: SkillAi, folder: string): Promise<Result<null>>;
    /** Makes a borrowed skill the person's own: a copy in `skills/`, and the borrowed one switched off. Answers with its folder. */
    own(box: string, part: string): Promise<Result<string>>;
    /** Switches a borrowed one on or off for an AI, by its shortcut. */
    box(box: string, ai: SkillAi, on: boolean): Promise<Result<null>>;
    /** Switches one part of a borrowed one on or off, within its folder. */
    part(box: string, part: string, on: boolean): Promise<Result<null>>;
    /** Takes a borrowed one out of the home, into the computer's bin. */
    throwOut(box: string): Promise<Result<null>>;
    /** Opens what is looked at (null), or a borrowed one, on GitHub, at the state it was taken in. */
    onGitHub(box: string | null): Promise<null>;
  };
  /** The repositories, each a git repository of its own, in the home's `github/`; git is asked by the engine alone. */
  github: {
    /** Their room in the home: the folder for them, their list, and the line that keeps them out of the home's own git. */
    room(): Promise<Result<GitHubRoom>>;
    /** Makes what is missing of it; what is there stays as it is. */
    makeRoom(): Promise<Result<GitHubRoom>>;
    /** The list, the repository on its way, and the last that did not come. */
    all(): Promise<GitHubResult<Repositories>>;
    /** Fetches the repository a GitHub link names into the home, and puts it on the list; answers when it is there, or why it is not. */
    fetch(link: string): Promise<GitHubResult<Repositories>>;
    /** Puts a repository on the page without its files: what GitHub knows of it is shown there. */
    follow(link: string): Promise<GitHubResult<Repositories>>;
    /** What the person has on GitHub to choose from: their own, those they forked, those they gave a star. Nothing of it comes into the home by it. */
    offers(): Promise<GitHubResult<Offers>>;
    /** How many commits are new in the originals of the forks last listed there, by the fork's link. */
    news(): Promise<GitHubResult<Record<string, number>>>;
    /** Stops the one on its way, nothing of it left behind; one that did not come is let go of. */
    stop(): Promise<null>;
    /** Takes a repository off the list whose folder is not here. */
    forget(name: string): Promise<GitHubResult<Repositories>>;
    /** Takes one out of the home: its folder goes into the computer's bin. On GitHub nothing changes. */
    takeOut(name: string): Promise<GitHubResult<Repositories>>;
    /** How a repository stands, as far as this computer knows; what GitHub said last is in it. */
    stand(name: string): Promise<GitHubResult<Standing>>;
    /** The same, GitHub asked first where its branch stands. Nothing is written into the repository. */
    ask(name: string): Promise<GitHubResult<Standing>>;
    /** What is in it: its last commits, what an AI reads that starts there, its README. */
    inside(name: string): Promise<GitHubResult<Inside>>;
    /** Gets what is new on GitHub into it, where nothing of the person's own is in the way. */
    newest(name: string): Promise<GitHubResult<Standing>>;
    /** What waits in it to be committed, file by file. */
    changes(name: string): Promise<GitHubResult<ToCommit>>;
    /**
     * Commits these files under these words. Held back, with where, when something in them looks
     * like a key; handed its mark, `seen`, what the person has seen of that goes through.
     */
    commit(
      name: string,
      files: string[],
      words: string,
      seen?: string,
    ): Promise<GitHubResult<Sent>>;
    /** What changed in a file that waits, line by line; with a commit named, what that one did to it. */
    lines(name: string, file: string, commit?: string): Promise<GitHubResult<FileLines>>;
    /** Puts a file back as the last commit has it; what stands there now goes into the computer's bin. */
    undo(name: string, file: string): Promise<GitHubResult<Standing>>;
    /** Takes the last commit back, while GitHub does not have it: its files wait again, and its words are handed back. */
    takeBack(name: string, id: string): Promise<GitHubResult<TakenBack>>;
    /** The history, the last commit first; the next page, from where the first began. */
    history(name: string, from?: string, after?: number): Promise<GitHubResult<History>>;
    /** What one commit did: all its words, and its files. */
    inCommit(name: string, id: string): Promise<GitHubResult<InCommit>>;
    /** What a push would take along, and where to. */
    outgoing(name: string): Promise<GitHubResult<ToPush>>;
    /** Pushes what was shown, to the place and the branch that were shown, never by force. Held back as a commit is. */
    push(name: string, shown: Shown, seen?: string): Promise<GitHubResult<Sent>>;
    /** Opens its folder in the computer's own file window. */
    showFolder(name: string): Promise<GitHubResult<null>>;
    /**
     * What GitHub knows of it beside its commits: its checks, the version that is live, its
     * releases. GitHub is asked at most every few minutes; `again`, at once.
     */
    about(name: string, again?: boolean): Promise<GitHubResult<AboutGitHub>>;
    /** Opens its page on GitHub, or one GitHub named, in the computer's own browser. */
    showPage(name: string, of: PageOf): Promise<GitHubResult<null>>;
    /** The checks of the version GitHub shows first, one by one, asked now. */
    checks(name: string): Promise<GitHubResult<Checks>>;
    /** Of one of those that failed: the lines that say why. */
    whyFailed(name: string, check: string): Promise<GitHubResult<WhyFailed>>;
    /** Has GitHub run one of them again. */
    runAgain(name: string, check: string): Promise<GitHubResult<null>>;
    /** Opens the page of one of them, as GitHub or whoever runs it named it. */
    showCheck(name: string, check: string): Promise<GitHubResult<null>>;
    /** What an AI or a person proposes for it on GitHub, asked now. */
    proposals(name: string): Promise<GitHubResult<Proposals>>;
    /** What one of them would change in a file, line by line. */
    proposedLines(name: string, number: number, file: string): Promise<GitHubResult<FileLines>>;
    /** Takes one in on GitHub, up to the commit that was shown and nothing added since; answers how the repository stands here then. */
    takeIn(name: string, number: number, upTo: string): Promise<GitHubResult<Standing>>;
    /** Turns one down; with `back`, takes that back. */
    turnDown(name: string, number: number, back?: boolean): Promise<GitHubResult<null>>;
    /** Opens its page on GitHub. */
    showProposal(name: string, number: number): Promise<GitHubResult<null>>;
    /** Has GitHub bring what is new in its original into the person's copy there; answers how the repository stands here then. */
    fromOriginal(name: string): Promise<GitHubResult<Standing>>;
    /** Its versions, and what a next one would be, asked now. */
    releases(name: string): Promise<GitHubResult<Releases>>;
    /** Publishes a version of what GitHub shows first, as it was told; or lays it ready as a draft. */
    publish(name: string, wanted: ToPublish): Promise<GitHubResult<null>>;
    /** Opens the page of one of them. */
    showRelease(name: string, id: number): Promise<GitHubResult<null>>;
    /** The person's last twelve months on GitHub, day by day. */
    year(): Promise<GitHubResult<Year>>;
    /** Whoever is signed in to GitHub in gh, as GitHub calls them; or what is missing for it. */
    who(): Promise<GitHubResult<Who>>;
    /** Begins to sign in: answers with the one-time code GitHub will ask for. MY.UX sees no password. */
    signIn(): Promise<GitHubResult<string>>;
    /** Puts the code on the clipboard, and opens GitHub's page that asks for it. */
    signInPage(): Promise<null>;
    /** Answers when it is done, or why it is not. */
    signedIn(): Promise<GitHubResult<SignedIn>>;
    stopSignIn(): Promise<null>;
    /** Signs out, on this computer: git and a terminal lose the sign-in too. */
    signOut(): Promise<GitHubResult<null>>;
    /** Tells git on this computer whose commits these are, as GitHub knows the person; only what git does not know yet. */
    nameMe(): Promise<GitHubResult<null>>;
    /** The folders among the repositories that are on no list. */
    loose(): Promise<GitHubResult<Loose[]>>;
    /** Makes a repository on the person's GitHub, and has it in the home; answers how they stand. */
    create(wanted: NewRepository): Promise<GitHubResult<Repositories>>;
    /** Opens the page where git is had, in the computer's own browser. */
    gitPage(): Promise<null>;
    /** The same for gh, GitHub's own program. */
    ghPage(): Promise<null>;
    /** Tells the window how they stand, at every step of one on its way. Returns the way to stop. */
    onChange(listener: (now: Repositories) => void): () => void;
  };
  /** Tells the window of every change in the brains, and of one nobody can name: then everything is looked at anew. Returns the way to stop. */
  onChange(listener: (change: Change) => void): () => void;
}

export const CHANNEL = {
  homeCurrent: "myux:home:current",
  homeMake: "myux:home:make",
  homeDisconnect: "myux:home:disconnect",
  homeOpen: "myux:home:open",
  brainsList: "myux:brains:list",
  brainsMake: "myux:brains:make",
  brainsHolds: "myux:brains:holds",
  brainsTrash: "myux:brains:trash",
  notesList: "myux:notes:list",
  notesRead: "myux:notes:read",
  notesLook: "myux:notes:look",
  notesSave: "myux:notes:save",
  notesWritten: "myux:notes:written",
  notesAccept: "myux:notes:accept",
  notesAll: "myux:notes:all",
  notesMeasure: "myux:notes:measure",
  notesDiffers: "myux:notes:differs",
  notesSearch: "myux:notes:search",
  notesPointedFrom: "myux:notes:pointed-from",
  notesMakeFolder: "myux:notes:make-folder",
  notesMove: "myux:notes:move",
  notesTrash: "myux:notes:trash",
  notesFoundation: "myux:notes:foundation",
  notesMakeFoundation: "myux:notes:make-foundation",
  clipboardRead: "myux:clipboard:read",
  ownRead: "myux:own:read",
  ownSeen: "myux:own:seen",
  ownWorkshop: "myux:own:workshop",
  choicesRead: "myux:choices:read",
  choicesSwitch: "myux:choices:switch",
  choicesAdd: "myux:choices:add",
  choicesLook: "myux:choices:look",
  choicesProfile: "myux:choices:profile",
  choicesModel: "myux:choices:model",
  choicesColour: "myux:choices:colour",
  choicesOrder: "myux:choices:order",
  choicesDeck: "myux:choices:deck",
  choicesFollow: "myux:choices:follow",
  aiState: "myux:ai:state",
  aiAddKey: "myux:ai:add-key",
  aiRemoveKey: "myux:ai:remove-key",
  aiKeysPage: "myux:ai:keys-page",
  aiCorrect: "myux:ai:correct",
  aiDescribe: "myux:ai:describe",
  aiRelease: "myux:ai:release",
  aiOpens: "myux:ai:opens",
  skillsRoom: "myux:skills:room",
  skillsMakeRoom: "myux:skills:make-room",
  skillsLook: "myux:skills:look",
  skillsMark: "myux:skills:mark",
  skillsRead: "myux:skills:read",
  skillsCan: "myux:skills:can",
  skillsMake: "myux:skills:make",
  skillsSwitch: "myux:skills:switch",
  skillsPlugin: "myux:skills:plugin",
  skillsAccount: "myux:skills:account",
  skillsFind: "myux:skills:find",
  skillsLookAt: "myux:skills:look-at",
  skillsTake: "myux:skills:take",
  skillsBox: "myux:skills:box",
  skillsPart: "myux:skills:part",
  skillsThrowOut: "myux:skills:throw-out",
  skillsNews: "myux:skills:news",
  skillsBoth: "myux:skills:both",
  skillsStay: "myux:skills:stay",
  skillsWaits: "myux:skills:waits",
  skillsBring: "myux:skills:bring",
  skillsOwn: "myux:skills:own",
  skillsOnGitHub: "myux:skills:on-github",
  githubRoom: "myux:github:room",
  githubMakeRoom: "myux:github:make-room",
  githubAll: "myux:github:all",
  githubFetch: "myux:github:fetch",
  githubFollow: "myux:github:follow",
  githubOffers: "myux:github:offers",
  githubNews: "myux:github:news",
  githubStop: "myux:github:stop",
  githubForget: "myux:github:forget",
  githubStand: "myux:github:stand",
  githubAsk: "myux:github:ask",
  githubInside: "myux:github:inside",
  githubNewest: "myux:github:newest",
  githubChanges: "myux:github:changes",
  githubCommit: "myux:github:commit",
  githubLines: "myux:github:lines",
  githubUndo: "myux:github:undo",
  githubTakeBack: "myux:github:take-back",
  githubHistory: "myux:github:history",
  githubInCommit: "myux:github:in-commit",
  githubOutgoing: "myux:github:outgoing",
  githubPush: "myux:github:push",
  githubShowFolder: "myux:github:show-folder",
  githubShowPage: "myux:github:show-page",
  githubAbout: "myux:github:about",
  githubWho: "myux:github:who",
  githubSignIn: "myux:github:sign-in",
  githubSignInPage: "myux:github:sign-in-page",
  githubSignedIn: "myux:github:signed-in",
  githubStopSignIn: "myux:github:stop-sign-in",
  githubNameMe: "myux:github:name-me",
  githubChecks: "myux:github:checks",
  githubWhyFailed: "myux:github:why-failed",
  githubRunAgain: "myux:github:run-again",
  githubShowCheck: "myux:github:show-check",
  githubProposals: "myux:github:proposals",
  githubProposedLines: "myux:github:proposed-lines",
  githubTakeIn: "myux:github:take-in",
  githubTurnDown: "myux:github:turn-down",
  githubShowProposal: "myux:github:show-proposal",
  githubFromOriginal: "myux:github:from-original",
  githubReleases: "myux:github:releases",
  githubPublish: "myux:github:publish",
  githubShowRelease: "myux:github:show-release",
  githubYear: "myux:github:year",
  githubTakeOut: "myux:github:take-out",
  githubSignOut: "myux:github:sign-out",
  githubLoose: "myux:github:loose",
  githubCreate: "myux:github:create",
  githubGitPage: "myux:github:git-page",
  githubGhPage: "myux:github:gh-page",
  githubChanged: "myux:github:changed",
  updateHere: "myux:update:here",
  updateLook: "myux:update:look",
  updateNow: "myux:update:now",
  updatePage: "myux:update:page",
  lookChoose: "myux:look:choose",
  lookChooseProfile: "myux:look:choose-profile",
  lookProfiles: "myux:look:profiles",
  lookPicture: "myux:look:picture",
  changed: "myux:changed",
  choicesChanged: "myux:choices:changed",
} as const;
