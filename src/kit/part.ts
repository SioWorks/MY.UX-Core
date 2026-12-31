import { type ComponentType, createContext, type ReactNode, useContext } from "react";
import type { AiUse, ModelUsed } from "../shared/ai";
import type { Bridge } from "../shared/bridge";
import type { Changed, ToldChange } from "../shared/changed";
import type { TileSize } from "../shared/deck";

/** The plug this core offers. A part's card names the plug it fits. */
export const PLUG = 1;

/** What a part may ask the core for. A part gets only what its card names. */
export type PartNeed = "notes" | "ai" | "github" | "skills";

/** A part's card: the "myux" section of its package.json, with its version. */
export type PartCard = {
  id: string;
  name: string;
  version: string;
  /** What it is, in a few words: its package's description. */
  what: string;
  plug: number;
  needs: PartNeed[];
  runs: ("desktop" | "web")[];
};

/** The notes, as a part that names "notes" is given them. */
export type PartNotes = Pick<Bridge, "brains" | "onChange" | "own"> & Bridge["notes"];

/**
 * What a part that names "ai" may ask of the person's AI. The core asks it, with the person's key
 * and the model chosen in the API menu; a part never sees either's workings.
 */
export type PartAi = Pick<Bridge["ai"], "correct" | "describe" | "release" | "opens"> & {
  /** Opens the API menu, where a key is added. */
  setUp(): void;
};

/** The repositories, as a part that names "github" is given them; their room is made by the modules page, git asked by the engine. */
export type PartGitHub = Omit<Bridge["github"], "room" | "makeRoom">;

/** Skills, plugs and plugins, as a part that names "skills" is given them; their room is made by the modules page. */
export type PartSkills = Omit<Bridge["skills"], "room" | "makeRoom">;

/** What the core hands a part. */
export type PartContext = {
  card: PartCard;
  /** The home open; `key` tells it from another of the same name: for what a part keeps on this computer. */
  home: { name: string; key: string };
  /** Given only to a part whose card names "notes". */
  notes?: PartNotes;
  /** Given only to a part whose card names "ai". */
  ai?: PartAi;
  /** Given only to a part whose card names "github". */
  github?: PartGitHub;
  /** Given only to a part whose card names "skills". */
  skills?: PartSkills;
  /**
   * Opens one of the part's pages; its first, when none is named. A part without pages opens the
   * part that shows notes. `place`, in words the part chose itself, is where in the page: its page
   * reads it with `useAsked()`.
   */
  open(page?: string, place?: string): void;
  /**
   * Shows a note in the part that shows notes — the Desk — opening its page, at a line if one
   * is named; `where` is that part's name, for a button's words. Given to a part whose card
   * names "notes" while another part that is on shows notes; absent otherwise. `page` opens the
   * page this part adds there (`forNotes.Page`), at a brain.
   */
  showNote?: {
    where: string;
    open(path: string, line?: number): void;
    page(brain: string): void;
  };
  /** Opens the modules page: what may be added to the home. Absent while there is nothing to add. */
  modules?(): void;
  /** Back to the deck. */
  leave(): void;
};

export type PartPage = { id: string; title: string; Page: ComponentType };

/** A place asked for in a note: its line; `key` tells two asks for the same line apart. */
export type Jump = { line: number; key: number };

/**
 * What a part adds where notes are shown — the Desk: its own way of showing certain notes, a
 * block above a brain's tree, a page of its own in the note's place. The Desk keeps the note:
 * its text, whether it is saved, what changed on disk. Everything drawn here stands inside the
 * adding part, so `usePart()` gives that part's own context; what breaks is held, as everywhere.
 */
export type NotesAddition = {
  /** The notes it shows its own way. */
  fits(path: string): boolean;
  /** That way's name, beside Live and Source: "Log". */
  name: string;
  /** Whether the note at `now` is the one that stood at `was`, renamed from outside: open, it is followed. */
  same?(was: string, now: string): boolean;
  /**
   * What changed from outside since the note was last seen, told as this way shows it — a log's
   * answers, not their lines. Left out, it is told line by line.
   */
  told?(text: string, changed: readonly Changed[]): ToldChange[];
  /**
   * What is typed and not saved, laid into the note as somebody else has written it since — `saved`
   * is the text the typing began on; null, or left out, where the person has to choose.
   */
  carry?(saved: string, typed: string, now: string): string | null;
  /** The note, shown its own way. `onText` is typing: the Desk's Save keeps it. `changed`, as told: marked while the note is open. */
  View: ComponentType<{
    path: string;
    text: string;
    changed?: readonly ToldChange[];
    jump?: Jump;
    onText(text: string): void;
    /** A few words for the note's foot: where the person is. */
    onWhere(words: string): void;
  }>;
  /** The note's name, over it. */
  Head?: ComponentType<{ path: string; text: string }>;
  /** Beside the note, above its links. */
  Side?: ComponentType<{ path: string; text: string; changed?: readonly ToldChange[] }>;
  /** Such a note's row in the tree. */
  Row?: ComponentType<{ path: string }>;
  /** Above a brain's tree; nothing for a brain it has nothing to say about. `page`: its page is open. */
  Block?: ComponentType<{
    brain: string;
    open: string | null;
    page: boolean;
    onOpen(path: string): void;
    onPage(): void;
  }>;
  /** In the menu of the part that shows notes, under what that part says itself; `onPage` opens the page of its own, at a brain. */
  Menu?: ComponentType<{ onPage(brain: string): void }>;
  /** A page of its own, in the note's place, and what stands beside it. */
  Page?: ComponentType<{ onOpen(path: string): void; onClose(): void }>;
  PageSide?: ComponentType;
};

/** An addition as the part that shows notes is given it: whose it is, its pieces held. */
export type NotesAdded = NotesAddition & { id: string };

/**
 * A module: a part a person adds to their home when they want it. The modules page shows what
 * it is, what it writes into the home and how it is used, before anything is written.
 */
export type Module = BrainModule | RoomModule;

type AnyModule = {
  /** What it is, in one line. */
  what: string;
  /** How it is used, step by step; none, while there is nothing to use yet. */
  guide: { title: string; text: string }[];
  /** What stays when it is taken out again. */
  stays: string;
  /** A picture of it, drawn small. */
  Picture?: ComponentType;
};

/** A module that brings a brain, with its rules for an AI. */
export type BrainModule = AnyModule & {
  room?: undefined;
  /** The name its brain is offered. */
  brain: string;
  /** What its brain is for. */
  brainFor: string;
  /** Its rules for an AI: a note at its brain's top. A brain already holding it is taken as it is. */
  rules: { name: string; text: string; what: string };
  /** The line AGENTS.md is given, with the import that brings the rules in. */
  line(rules: string): string;
};

/** A module that needs a room in the home which only the core makes: the part names it, the engine alone knows what it writes. */
export type RoomModule = AnyModule & { room: "github" | "skills" };

/** A piece of a part for the deck: the whole of it, or one thing in it, and its name. */
export type PieceOffer = { of?: string; name: string };

/**
 * What a part gives the core: its tile for the deck, its pages — the first opens from its tab;
 * without a page it has no tab — and, if it has them, what stands at its tab.
 */
export type PartDefinition = {
  /** Told the size it stands in, and what of the part it is to show; a part with one piece in one size may leave both. */
  Tile: ComponentType<{ size: TileSize; of?: string }>;
  pages: PartPage[];
  /** A short count at its tab: what waits for the person there, and nothing while nothing does. */
  Badge?: ComponentType;
  /** What its tab opens under the pointer: a few rows out of what it knows, each leading to where it is done. */
  Menu?: ComponentType;
  /** How it stands now, in a few words, for the deck's menu: "3 notes changed outside". */
  Now?: ComponentType;
  /**
   * The sizes its tile is made for: the person chooses among them on the deck, and until then it
   * stands in the first. Left out, it is as wide as two fields and as tall as what is in it.
   */
  sizes?: readonly TileSize[];
  /**
   * The pieces it has for the deck, where they are more than one: first the whole of it, then each
   * thing in it that may stand there alone — `of`, the word its tile is told. Null until it has looked.
   */
  usePieces?(): readonly PieceOffer[] | null;
  /** Its icon on the top bar, 24 by 24, drawn in currentColor. */
  icon?: ReactNode;
  /** What it adds where notes are shown. */
  forNotes?: NotesAddition;
  /** Given, the part is a module: off until the person adds it to their home. */
  module?: Module;
  /**
   * It shows a note when another part asks — on its first page, reading the ask with
   * `useNoteAsked()`. The first part that is on and says so is the one asked.
   */
  showsNotes?: boolean;
};

export function definePart(definition: PartDefinition): PartDefinition {
  return definition;
}

export const PartReact = createContext<PartContext | null>(null);

/** What another part asked to be shown: a note, or the page it adds where notes are shown, at a brain; `at` tells two asks for the same apart. */
export type NoteAsked =
  { path: string; line?: number; at: number } | { page: string; brain: string; at: number };

export const NoteAskedReact = createContext<NoteAsked | null>(null);

/** Inside the part that shows notes: the note, or the page, another part asked it to show, while its own page is open. */
export function useNoteAsked(): NoteAsked | null {
  return useContext(NoteAskedReact);
}

/** A place in the part's page that was asked for as it was opened; `at` tells two asks for the same place apart. */
export type Asked = { place: string; at: number };

export const AskedReact = createContext<Asked | null>(null);

/** Inside a part's page: the place in it that was asked for — by the part's own menu — while the page is open. */
export function useAsked(): Asked | null {
  return useContext(AskedReact);
}

export const NotesAddedReact = createContext<NotesAdded[]>([]);

/** Inside the part that shows notes: what the other parts that are on add there. */
export function useNotesAdded(): NotesAdded[] {
  return useContext(NotesAddedReact);
}

export const ModelsReact = createContext<Partial<Record<AiUse, ModelUsed | null>>>({});

/** Inside a part: the model this use of an AI asks now; null while there is no key. */
export function useModel(use: AiUse): ModelUsed | null {
  return useContext(ModelsReact)[use] ?? null;
}

/** Inside a part: what the core handed it. */
export function usePart(): PartContext {
  const part = useContext(PartReact);
  if (!part) throw new Error("usePart() is used outside a part");
  return part;
}
