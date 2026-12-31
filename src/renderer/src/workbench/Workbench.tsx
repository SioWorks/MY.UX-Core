import { type ComponentType, memo, useCallback, useMemo, useState } from "react";
import { ColoursReact } from "../../../kit/eight";
import { OrderReact } from "../../../kit/order";
import {
  AskedReact,
  ModelsReact,
  NoteAskedReact,
  NotesAddedReact,
  PartReact,
} from "../../../kit/part";
import { useDay, useGreeting } from "../bar/clock";
import type { Opened } from "../bar/pointer";
import { PageHead } from "../bar/TopBar";
import { useArranging } from "../deck/useArranging";
import { Modules } from "../modules/Modules";
import { PartFrame } from "../plug/PartFrame";
import { TextMenu } from "../TextMenu";
import { Bar } from "./Bar";
import { useChoices } from "./useChoices";
import { useKeys } from "./useKeys";
import { useLaidMode, useLook } from "./useLook";
import { FITTING, firstPage, NOTHING, PARTS, useParts, type Where } from "./useParts";

// THE WORKBENCH: the shell with a home. It holds where one is — the deck, a part's page, the modules —
// and puts together what the files beside it know: the person's choices, the look, the AIs' keys, the
// parts that are on. The bar on top is `Bar.tsx`; under it the deck (`deck/`), a part's page, or
// the modules page.

/** A move between places keeps its place: the browser carries the change across, unless motion is reduced. */
function moving(change: () => void): void {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!reduced && document.startViewTransition) document.startViewTransition(change);
  else change();
}

/**
 * A part's page. What it is handed reaches it by itself; `since` is what else it may have read while it
 * was drawn, the day and light or dark. For nothing else is it drawn again: not for a menu over it.
 */
const PageOf = memo(function PageOf({ Page }: { Page: ComponentType; since: string }) {
  return <Page />;
});

export function Workbench({ home, path, shown }: { home: string; path: string; shown: string }) {
  const [where, setWhere] = useState<Where>({ to: "deck" });
  /** The menu of the bar that is open; wherever one goes, it closes. */
  const [opened, setOpened] = useState<Opened>(null);
  /** The deck is arranged: the bar holds its tray, until it is done or one goes elsewhere. */
  const [arranging, setArranging] = useState(false);
  const go = useCallback((next: Where) => {
    setOpened(null);
    setArranging(false);
    moving(() => setWhere(next));
  }, []);
  const greeting = useGreeting();
  const since = `${useDay()} ${useLaidMode()}`;

  const {
    choices,
    setChoices,
    switchPart,
    addModule,
    chooseModel,
    chooseDeck,
    colours,
    order,
    readGiven,
  } = useChoices();
  const look = useLook(choices, setChoices);
  const keys = useKeys(
    choices?.ai,
    useCallback(() => setOpened({ id: "api", held: true }), []),
  );
  const parts = useParts({
    choices,
    switchPart,
    addModule,
    home: useMemo(() => ({ name: home, key: path }), [home, path]),
    where,
    go,
    ai: keys.partAi,
    moved: readGiven,
  });
  const { on, shows, contexts, added, switchOff, noteAsked, askNote } = parts;
  const { tray, page: deckPage } = useArranging({
    parts: { ...parts, since },
    deck: choices?.deck,
    onDeck: useCallback((deck) => void chooseDeck(deck), [chooseDeck]),
    arranging,
    onArrange: setArranging,
    onSwitchOff: useCallback((part) => void switchOff(part), [switchOff]),
  });
  const { pictured } = look;

  if (!choices) return null;

  const current = where.to === "part" ? on.find((p) => p.card.id === where.id) : undefined;
  const page =
    current && where.to === "part"
      ? current.definition.pages.find((pg) => pg.id === where.page)
      : undefined;

  return (
    <ColoursReact.Provider value={colours}>
      <OrderReact.Provider value={order}>
        <ModelsReact.Provider value={keys.models}>
          <TextMenu />
          {pictured && (
            <>
              <div
                className="shell-picture"
                aria-hidden="true"
                style={{
                  backgroundImage: pictured.behind,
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
            <Bar
              home={home}
              shown={shown}
              choices={choices}
              where={where}
              go={go}
              opened={arranging ? { id: "deck", held: true } : opened}
              onOpened={(next) => {
                // the tray stays until it is done; another menu asked for is another thing to do
                if (arranging && (!next || next.id === "deck")) return;
                setArranging(false);
                setOpened(next);
              }}
              tray={tray}
              parts={parts}
              look={look}
              keys={keys}
              onModel={chooseModel}
            />
            <div className="shell-page">
              {where.to === "deck" &&
                deckPage(
                  <PageHead title={greeting}>
                    {home} · {on.length} {on.length === 1 ? "module" : "modules"} on
                  </PageHead>,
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
                        <AskedReact.Provider value={where.asked ?? null}>
                          <NoteAskedReact.Provider value={noteAsked}>
                            <NotesAddedReact.Provider value={current === shows ? added : NOTHING}>
                              <PageOf Page={page.Page} since={since} />
                            </NotesAddedReact.Provider>
                          </NoteAskedReact.Provider>
                        </AskedReact.Provider>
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
                  at={where.at}
                  onSwitch={(id, to) => void switchPart(id, to)}
                  onAdded={addModule}
                  onShow={
                    shows
                      ? (path) => {
                          askNote({ path, at: Date.now() });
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
      </OrderReact.Provider>
    </ColoursReact.Provider>
  );
}
