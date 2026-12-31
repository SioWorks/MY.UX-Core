import type { NoteAsked, NotesAdded, PartAi, PartContext } from "@myux/kit";
import { parts as listed } from "@myux/parts";
import { type ComponentType, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type Asked, NotesAddedReact, PartReact } from "../../../kit/part";
import type { Choices, Result } from "../../../shared/bridge";
import { myux } from "../myux";
import { addedBy } from "../plug/added";
import { type Part, partsOf } from "../plug/cards";
import { Quiet } from "../plug/PartFrame";
import type { useChoices } from "./useChoices";

// THE PARTS THAT ARE ON, and what the shell hands each: its context, by its card and nothing more;
// the part that shows a note when another asks; what the others add there.

/** `id` on the modules page: the module it opens at; `at` tells two asks for the same apart. */
export type Where =
  | { to: "deck" }
  | { to: "modules"; id?: string; at?: number }
  /** `asked`: the place in the page, in the part's own words. */
  | { to: "part"; id: string; page: string; asked?: Asked };
export type Fitting = Extract<Part, { fits: true }>;

export const PARTS = partsOf(listed);
export const FITTING = PARTS.filter((p): p is Fitting => p.fits);
const MODULES = FITTING.some((p) => p.definition.module);

export const NOTHING: NotesAdded[] = [];
export const firstPage = (part: Fitting) => part.definition.pages[0]?.id ?? "";

/** What was asked, and once it is done, this too. */
async function after<T>(asked: Promise<Result<T>>, then: () => void): Promise<Result<T>> {
  const r = await asked;
  if (r.ok) then();
  return r;
}

function contextOf(
  part: Fitting,
  home: PartContext["home"],
  go: (where: Where) => void,
  shows: Fitting | undefined,
  ask: (asked: NoteAsked) => void,
  ai: PartAi,
  /** After a file or folder moved or went: its colours and its place went along. */
  moved: () => void,
): PartContext {
  const { card } = part;
  const notes = card.needs.includes("notes");
  return {
    card,
    home,
    notes: notes
      ? {
          ...myux.notes,
          move: (from, to) => after(myux.notes.move(from, to), moved),
          trash: (at) => after(myux.notes.trash(at), moved),
          brains: { ...myux.brains, trash: (name) => after(myux.brains.trash(name), moved) },
          own: myux.own,
          onChange: myux.onChange,
        }
      : undefined,
    ai: card.needs.includes("ai") ? ai : undefined,
    github: card.needs.includes("github") ? myux.github : undefined,
    skills: card.needs.includes("skills") ? myux.skills : undefined,
    open: (page, place) => {
      const own = part.definition.pages.length ? part : shows;
      const asked = place && own === part ? { place, at: Date.now() } : undefined;
      if (own) go({ to: "part", id: own.card.id, page: page ?? firstPage(own), asked });
    },
    // asked by a module, the modules page opens at that one
    modules: MODULES
      ? () => go({ to: "modules", id: part.definition.module && card.id, at: Date.now() })
      : undefined,
    leave: () => go({ to: "deck" }),
    // a note shown in the part that shows notes: never offered to that part itself
    showNote:
      notes && shows && shows.card.id !== card.id
        ? {
            where: shows.card.name,
            open: (path, line) => {
              ask({ path, line, at: Date.now() });
              go({ to: "part", id: shows.card.id, page: firstPage(shows) });
            },
            page: (brain) => {
              ask({ page: card.id, brain, at: Date.now() });
              go({ to: "part", id: shows.card.id, page: firstPage(shows) });
            },
          }
        : undefined,
  };
}

/** The same list as before while it holds the same names: another look makes no part anew, and nothing open in one is lost. */
function useSame(names: string[] | undefined): string[] | undefined {
  const last = useRef(names);
  if (last.current?.join("\n") !== names?.join("\n")) last.current = names;
  return last.current;
}

export function useParts({
  choices,
  switchPart,
  addModule,
  home,
  where,
  go,
  ai,
  moved,
}: Pick<ReturnType<typeof useChoices>, "switchPart" | "addModule"> & {
  choices: Choices | null;
  home: PartContext["home"];
  where: Where;
  go: (where: Where) => void;
  ai: PartAi;
  /** After a file moved or went: its colours and its place went along. */
  moved: () => void;
}) {
  const switchOff = useCallback(
    (part: Fitting) =>
      part.definition.module ? addModule(part.card.id, false) : switchPart(part.card.id, false),
    [addModule, switchPart],
  );

  const off = useSame(choices?.off);
  const chosen = useSame(choices?.added);
  const on = useMemo(
    () =>
      FITTING.filter(({ card, definition }) =>
        definition.module ? chosen?.includes(card.id) : !off?.includes(card.id),
      ),
    [off, chosen],
  );
  // the part that shows notes when another asks, and the note asked — held while its page is open
  const shows = useMemo(() => on.find((p) => p.definition.showsNotes), [on]);
  const [noteAsked, setNoteAsked] = useState<NoteAsked | null>(null);
  const showing = where.to === "part" && where.id === shows?.card.id;
  useEffect(() => {
    if (!showing) setNoteAsked(null);
  }, [showing]);
  const { name, key } = home;
  const contexts = useMemo(
    () =>
      new Map(
        on.map((p) => [p.card.id, contextOf(p, { name, key }, go, shows, setNoteAsked, ai, moved)]),
      ),
    [on, name, key, go, shows, ai, moved],
  );

  // what the other parts add where notes are shown
  const added = useMemo(
    () =>
      on.flatMap((p): NotesAdded[] => {
        const context = contexts.get(p.card.id);
        const { forNotes } = p.definition;
        return context && forNotes && p !== shows
          ? [addedBy(forNotes, context, () => void switchOff(p))]
          : [];
      }),
    [on, contexts, shows, switchOff],
  );

  /** Something small a part draws for the bar: inside the part, and broken it shows nothing. */
  const drawn = (part: Fitting, Piece: ComponentType | undefined) =>
    Piece && (
      <Quiet>
        <PartReact.Provider value={contexts.get(part.card.id) ?? null}>
          <NotesAddedReact.Provider value={part === shows ? added : NOTHING}>
            <Piece />
          </NotesAddedReact.Provider>
        </PartReact.Provider>
      </Quiet>
    );

  return {
    on,
    shows,
    contexts,
    added,
    drawn,
    switchOff,
    noteAsked: showing ? noteAsked : null,
    askNote: setNoteAsked,
  };
}
