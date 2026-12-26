import type { Look, NoteAsked, NotesAdded, PartAi, PartContext } from "@myux/kit";
import { applyLook, Count, hueOfPicture, onSystemMode, Panel } from "@myux/kit";
import { parts as listed } from "@myux/parts";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { ColoursReact, type PartColours } from "../../kit/eight";
import { ModelsReact, NoteAskedReact, NotesAddedReact, PartReact } from "../../kit/part";
import { type AiId, type AiState, type AiUse, modelFor, USES } from "../../shared/ai";
import type { Choices, Result } from "../../shared/bridge";
import { withColour } from "../../shared/colours";
import { ApiMenu } from "./ApiMenu";
import { LookMenu, type Pictured } from "./LookMenu";
import { Modules } from "./Modules";
import { myux } from "./myux";
import { addedBy } from "./plug/added";
import { type Part, partsOf } from "./plug/cards";
import { PartFrame, Quiet } from "./plug/PartFrame";
import { PageHead, TopBar, useGreeting } from "./TopBar";

// THE SHELL, with a home: the top bar with a tab for the deck, for every part
// that is on and has pages, and for the modules page, and the API and the look at its end; the
// deck with a greeting and a tile for every part that is on; each part's pages; the
// modules page, where parts are switched and modules added to the home.

/** `id` on the modules page: the module it opens at. */
type Where =
  { to: "deck" } | { to: "modules"; id?: string } | { to: "part"; id: string; page: string };
type Fitting = Extract<Part, { fits: true }>;

const line = {
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};
/** The shell's own places' icons. */
const ICONS = {
  deck: (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" {...line} />
    </svg>
  ),
  modules: (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="4" y="4" width="7" height="7" rx="2" {...line} />
      <rect x="13" y="13" width="7" height="7" rx="2" {...line} />
      <path d="M13 7.5h7M7.5 13v7" {...line} />
    </svg>
  ),
};

const PARTS = partsOf(listed);
const FITTING = PARTS.filter((p): p is Fitting => p.fits);
const MODULES = FITTING.some((p) => p.definition.module);

const NOTHING: NotesAdded[] = [];
const firstPage = (part: Fitting) => part.definition.pages[0]?.id ?? "";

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
  /** After a file or folder moved or went: the colours went along. */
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
    open: (page) => {
      const own = part.definition.pages.length ? part : shows;
      if (own) go({ to: "part", id: own.card.id, page: page ?? firstPage(own) });
    },
    // asked by a module, the modules page opens at that one
    modules: MODULES
      ? () => go({ to: "modules", id: part.definition.module && card.id })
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

/** Where the pointer last pressed: a new look washes out from there. */
const pointer = { x: 0, y: 0 };
window.addEventListener(
  "pointerdown",
  (e) => Object.assign(pointer, { x: e.clientX, y: e.clientY }),
  {
    capture: true,
  },
);
const washes = () =>
  Boolean(document.startViewTransition) && !matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A move between places keeps its place: the browser carries the change across, unless motion is reduced. */
function moving(change: () => void): void {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!reduced && document.startViewTransition) document.startViewTransition(change);
  else change();
}

export function Workbench({ home, path }: { home: string; path: string }) {
  const [choices, setChoices] = useState<Choices | null>(null);
  const [where, setWhere] = useState<Where>({ to: "deck" });
  const go = useCallback((next: Where) => moving(() => setWhere(next)), []);

  useEffect(() => {
    void myux.choices.read().then((r) => r.ok && setChoices(r.value));
  }, []);

  // The look is laid on the page as it is chosen; left to the computer, it follows the computer.
  const look = choices?.look;

  // The picture behind, read from the home; Auto takes its colour from it.
  const [pictured, setPictured] = useState<Pictured | null>(null);
  const picturePath = look?.picture ?? null;
  useEffect(() => {
    if (!picturePath) {
      setPictured(null);
      return;
    }
    let gone = false;
    void myux.look.picture(picturePath).then((r) => {
      if (!r.ok || gone) return;
      const image = new Image();
      image.onload = () =>
        !gone && setPictured({ path: picturePath, url: r.value, hue: hueOfPicture(image) });
      image.src = r.value;
    });
    return () => {
      gone = true;
    };
  }, [picturePath]);

  const hue = pictured?.path === picturePath ? (pictured?.hue ?? null) : null;
  const hueRef = useRef(hue);
  hueRef.current = hue;
  useEffect(() => {
    if (!look) return;
    applyLook(look, hue);
    return look.mode === "system" ? onSystemMode(() => applyLook(look, hue)) : undefined;
  }, [look, hue]);

  // Each choice builds on the one before it, even before that one is saved; only the last answer stands.
  const lookNow = useRef<Look | null>(null);
  lookNow.current ??= look ?? null;
  const asked = useRef(0);
  const choose = useCallback(async (change: Partial<Look>) => {
    if (!lookNow.current) return;
    const next = { ...lookNow.current, ...change };
    lookNow.current = next;
    const mine = ++asked.current;
    const show = () => setChoices((c) => (c ? { ...c, look: next } : c));
    // a new colour, or light and dark, washes across the window from where it was chosen
    if (("palette" in change || "mode" in change) && washes()) {
      const root = document.documentElement;
      root.style.setProperty("--mx-x", `${pointer.x}px`);
      root.style.setProperty("--mx-y", `${pointer.y}px`);
      root.classList.add("mx-reveal");
      const wash = document.startViewTransition(() => {
        flushSync(show);
        applyLook(next, hueRef.current);
      });
      void wash.finished.finally(() => root.classList.remove("mx-reveal"));
    } else {
      show();
    }
    const r = await myux.choices.setLook(next);
    if (r.ok && mine === asked.current) setChoices(r.value);
  }, []);
  const greeting = useGreeting();

  // The keys on this computer, read again after each use: what the AI said of one stands in the menu.
  const [keys, setKeys] = useState<AiState | null>(null);
  const [apiOpen, setApiOpen] = useState(false);
  const readKeys = useCallback(() => void myux.ai.state().then(setKeys, () => undefined), []);
  useEffect(readKeys, [readKeys]);
  const partAi = useMemo<PartAi>(
    () => ({
      correct: async (text) => {
        const r = await myux.ai.correct(text);
        readKeys();
        return r;
      },
      describe: async (repository, files) => {
        const r = await myux.ai.describe(repository, files);
        readKeys();
        return r;
      },
      release: async (repository) => {
        const r = await myux.ai.release(repository);
        readKeys();
        return r;
      },
      setUp: () => setApiOpen(true),
    }),
    [readKeys],
  );
  const models = useMemo(() => {
    const keyed = Object.keys(keys?.keys ?? {}) as AiId[];
    return Object.fromEntries(USES.map((u) => [u.id, modelFor(choices?.ai[u.id], keyed)]));
  }, [keys, choices?.ai]);
  const chooseModel = useCallback(async (use: AiUse, model: string) => {
    setChoices((c) => (c ? { ...c, ai: { ...c.ai, [use]: model } } : c));
    const r = await myux.choices.setModel(use, model);
    if (r.ok) setChoices(r.value);
  }, []);

  // The colours given to files and folders: shown at once; what the engine wrote then stands.
  const readColours = useCallback(
    () =>
      void myux.choices.read().then((r) => {
        if (r.ok) setChoices((c) => (c ? { ...c, colours: r.value.colours } : c));
      }),
    [],
  );
  const given = choices?.colours;
  const colours = useMemo<PartColours>(
    () => ({
      of: (at) => given?.[at] ?? {},
      paths: Object.keys(given ?? {}),
      choose: async (at, coloured) => {
        setChoices((c) =>
          c ? { ...c, colours: withColour(c.colours, at, coloured) as Choices["colours"] } : c,
        );
        const r = await myux.choices.setColour(at, coloured);
        if (!r.ok) readColours();
        return r;
      },
      follow: (from, to) => after(myux.choices.followColour(from, to), readColours),
    }),
    [given, readColours],
  );

  // The switch moves at once; what the engine wrote into my.ux.json then stands.
  const switchPart = useCallback(async (id: string, on: boolean) => {
    setChoices((c) =>
      c
        ? { ...c, off: on ? c.off.filter((o) => o !== id) : [...new Set([...c.off, id])].sort() }
        : c,
    );
    const r = await myux.choices.switchPart(id, on);
    if (r.ok) setChoices(r.value);
    else void myux.choices.read().then((back) => back.ok && setChoices(back.value));
  }, []);

  /** A module is on once it is added to the home; any other part, unless it is switched off. */
  const addModule = useCallback(async (id: string, added: boolean) => {
    const r = await myux.choices.addModule(id, added);
    if (r.ok) setChoices(r.value);
    return r;
  }, []);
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
  const contexts = useMemo(
    () =>
      new Map(
        on.map((p) => [
          p.card.id,
          contextOf(p, { name: home, key: path }, go, shows, setNoteAsked, partAi, readColours),
        ]),
      ),
    [on, home, path, go, shows, partAi, readColours],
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

  if (!choices) return null;

  const current = where.to === "part" ? on.find((p) => p.card.id === where.id) : undefined;
  const page =
    current && where.to === "part"
      ? current.definition.pages.find((pg) => pg.id === where.page)
      : undefined;

  const tabs = [
    {
      id: "deck",
      name: "Deck",
      icon: ICONS.deck,
      current: where.to === "deck",
      open: () => go({ to: "deck" }),
    },
    ...on
      .filter((p) => p.definition.pages.length)
      .map(({ card, definition }) => ({
        id: card.id,
        name: card.name,
        icon: definition.icon,
        current: where.to === "part" && where.id === card.id,
        open: () => go({ to: "part", id: card.id, page: definition.pages[0]?.id ?? "" }),
        count: definition.Badge && (
          <Quiet>
            <PartReact.Provider value={contexts.get(card.id) ?? null}>
              <definition.Badge />
            </PartReact.Provider>
          </Quiet>
        ),
      })),
    {
      id: "modules",
      name: "Modules",
      icon: ICONS.modules,
      current: where.to === "modules",
      open: () => go({ to: "modules" }),
      count: <Count>{on.length}</Count>,
    },
  ];

  return (
    <ColoursReact.Provider value={colours}>
      <ModelsReact.Provider value={models}>
        {pictured && (
          <>
            <div
              className="shell-picture"
              aria-hidden="true"
              style={{
                backgroundImage: `url("${pictured.url}")`,
                filter: `blur(${choices.look.soft * 24}px)`,
              }}
            />
            <div
              className="shell-quiet"
              aria-hidden="true"
              style={{ opacity: choices.look.quiet * 0.9 }}
            />
          </>
        )}
        <div className="shell-frame" data-pictured={pictured?.path}>
          <TopBar
            home={home}
            tabs={tabs}
            api={
              <ApiMenu
                keys={keys}
                models={models}
                open={apiOpen}
                onOpen={setApiOpen}
                onKeys={setKeys}
                onModel={(use, model) => void chooseModel(use, model)}
              />
            }
            look={
              <LookMenu
                look={choices.look}
                pictured={pictured}
                onLook={(change) => void choose(change)}
                onChoosePicture={() => {
                  void myux.look.choosePicture().then((r) => {
                    if (r.ok && r.value) void choose({ picture: r.value });
                  });
                }}
              />
            }
          />
          <div className="shell-page">
            {where.to === "deck" && (
              <>
                <PageHead title={greeting}>
                  {home} · {on.length} {on.length === 1 ? "module" : "modules"} on
                </PageHead>
                <section className="shell-deck" aria-label="Deck">
                  {on.map((part, i) => {
                    const {
                      card,
                      definition: { Tile, wide },
                    } = part;
                    return (
                      <Panel
                        key={card.id}
                        as="article"
                        aria-label={card.name}
                        data-part={card.id}
                        className={wide ? "wide" : undefined}
                        title={card.name}
                        order={i}
                      >
                        <PartFrame name={card.name} onSwitchOff={() => void switchOff(part)}>
                          <PartReact.Provider value={contexts.get(card.id) ?? null}>
                            <Tile />
                          </PartReact.Provider>
                        </PartFrame>
                      </Panel>
                    );
                  })}
                </section>
              </>
            )}

            {where.to === "part" && current && page && (
              <>
                <h1 className="mx-quiet">{`${current.card.name} — ${page.title}`}</h1>
                <section
                  className="shell-part"
                  aria-label={current.card.name}
                  data-part={current.card.id}
                >
                  <PartFrame
                    key={`${current.card.id}/${page.id}`}
                    name={current.card.name}
                    onSwitchOff={() => {
                      go({ to: "deck" });
                      void switchOff(current);
                    }}
                  >
                    <PartReact.Provider value={contexts.get(current.card.id) ?? null}>
                      <NoteAskedReact.Provider value={showing ? noteAsked : null}>
                        <NotesAddedReact.Provider value={showing ? added : NOTHING}>
                          <page.Page />
                        </NotesAddedReact.Provider>
                      </NoteAskedReact.Provider>
                    </PartReact.Provider>
                  </PartFrame>
                </section>
              </>
            )}

            {where.to === "modules" && (
              <Modules
                parts={PARTS}
                choices={choices}
                first={where.id}
                onSwitch={(id, to) => void switchPart(id, to)}
                onAdded={addModule}
                onShow={
                  shows
                    ? (path) => {
                        setNoteAsked({ path, at: Date.now() });
                        go({ to: "part", id: shows.card.id, page: firstPage(shows) });
                      }
                    : undefined
                }
                onOpen={(id) => {
                  const opened = FITTING.find((p) => p.card.id === id);
                  if (opened) go({ to: "part", id, page: firstPage(opened) });
                }}
              />
            )}
          </div>
        </div>
      </ModelsReact.Provider>
    </ColoursReact.Provider>
  );
}
