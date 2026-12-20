// THE BRIDGE: the one list of requests the window may make. The engine answers
// them on the desktop; a web version later answers the same list. The window
// sees nothing else of the computer.
//
// Paths here are always inside the home folder, written with "/" whatever the
// system: "brains/Work/today.md".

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
  | "not-a-picture"; // a file chosen as a picture that is none

export type Result<T> = { ok: true; value: T } | { ok: false; reason: Refusal };

/** A note or folder in a brain. A note carries when it last changed, for showing — never for saving. */
export type NoteEntry = { path: string; kind: "note" | "folder"; changed?: number };

/** A note as read: its text, and the fingerprint of that text. */
export type Note = { path: string; text: string; version: string };

/** A place a search found: a note, and the line — 0 for its name. */
export type Hit = { path: string; line: number; text: string };

/** A note or folder moved or renamed: where it stands now, and the notes whose links were mended. */
export type Moved = { path: string; links: number; notes: string[] };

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

/** The person's choices that travel with the home, kept in `my.ux.json`: the parts switched off, and the look. */
export type Choices = { off: string[]; look: Look };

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
  };
  notes: {
    list(brain: string): Promise<Result<NoteEntry[]>>;
    read(path: string): Promise<Result<Note>>;
    /** Saves a note. `basedOn` is the version it was read at, or null for a new note. */
    save(path: string, text: string, basedOn: string | null): Promise<Result<{ version: string }>>;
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
    /** Makes AGENTS.md and CLAUDE.md where neither, nor CLAUDE.local.md, is there. */
    makeFoundation(): Promise<Result<string[]>>;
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
  notesList: "myux:notes:list",
  notesRead: "myux:notes:read",
  notesSave: "myux:notes:save",
  notesAll: "myux:notes:all",
  notesSearch: "myux:notes:search",
  notesPointedFrom: "myux:notes:pointed-from",
  notesMakeFolder: "myux:notes:make-folder",
  notesMove: "myux:notes:move",
  notesTrash: "myux:notes:trash",
  notesFoundation: "myux:notes:foundation",
  notesMakeFoundation: "myux:notes:make-foundation",
  choicesRead: "myux:choices:read",
  choicesSwitch: "myux:choices:switch",
  choicesLook: "myux:choices:look",
  lookChoose: "myux:look:choose",
  lookPicture: "myux:look:picture",
  changed: "myux:changed",
} as const;
