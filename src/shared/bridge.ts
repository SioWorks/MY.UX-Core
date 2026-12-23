// THE BRIDGE: the one list of requests the window may make. The engine answers
// them on the desktop; a web version later answers the same list. The window
// sees nothing else of the computer.
//
// Paths here are always inside the home folder, written with "/" whatever the
// system: "brains/Work/today.md".

import type { Written, WrittenPlace } from "./written";

/** Where this computer's home folder stands. */
export type HomeState =
  | { state: "none" }
  | { state: "missing"; path: string }
  | { state: "ready"; path: string; name: string };

/** Why making or opening a home did not happen. */
export type HomeRefusal = "canceled" | "not-empty" | "not-a-home" | "newer";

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
  | "too-long" // a path longer than a path inside the home may be
  | "not-a-picture" // a file chosen as a picture that is none
  | "bin" // the computer did not take it into its bin
  | "computer"; // the computer itself refused: no room, no right, a file in use

export type Result<T> = { ok: true; value: T } | { ok: false; reason: Refusal };

/** A note or folder in a brain. A note carries when it last changed, for showing — never for saving. */
export type NoteEntry = { path: string; kind: "note" | "folder"; changed?: number };

/** A note as read: its text, and the fingerprint of that text. */
export type Note = { path: string; text: string; version: string };

/** A place a search found: a note, and the line — 0 for its name. */
export type Hit = { path: string; line: number; text: string };

/** A note or folder moved or renamed: where it stands now, and the notes whose links were mended. */
export type Moved = { path: string; links: number; notes: string[] };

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

/** The person's choices that travel with the home, kept in `my.ux.json`: the parts switched off, the modules added, and the look. */
export type Choices = { off: string[]; added: string[]; look: Look };

/** Something in the home's brains was made, changed or removed. */
export type Change = { path: string; exists: boolean };

export interface Bridge {
  home: {
    current(): Promise<HomeState>;
    make(): Promise<HomeResult>;
    open(): Promise<HomeResult>;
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
  };
  look: {
    /** The computer's own file window; the picture chosen is kept in the home's `look/`. Null when nothing was chosen. */
    choosePicture(): Promise<Result<string | null>>;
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
  };
  /** Tells the window of every change in the brains. Returns the way to stop. */
  onChange(listener: (change: Change) => void): () => void;
}

export const CHANNEL = {
  homeCurrent: "myux:home:current",
  homeMake: "myux:home:make",
  homeOpen: "myux:home:open",
  brainsList: "myux:brains:list",
  brainsMake: "myux:brains:make",
  brainsHolds: "myux:brains:holds",
  brainsTrash: "myux:brains:trash",
  notesList: "myux:notes:list",
  notesRead: "myux:notes:read",
  notesSave: "myux:notes:save",
  notesWritten: "myux:notes:written",
  notesAccept: "myux:notes:accept",
  notesAll: "myux:notes:all",
  notesSearch: "myux:notes:search",
  notesPointedFrom: "myux:notes:pointed-from",
  notesMakeFolder: "myux:notes:make-folder",
  notesMove: "myux:notes:move",
  notesTrash: "myux:notes:trash",
  notesFoundation: "myux:notes:foundation",
  notesMakeFoundation: "myux:notes:make-foundation",
  ownRead: "myux:own:read",
  ownSeen: "myux:own:seen",
  choicesRead: "myux:choices:read",
  choicesSwitch: "myux:choices:switch",
  choicesAdd: "myux:choices:add",
  choicesLook: "myux:choices:look",
  lookChoose: "myux:look:choose",
  lookPicture: "myux:look:picture",
  changed: "myux:changed",
} as const;
