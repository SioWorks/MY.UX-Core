import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PartColours } from "../../../kit/eight";
import type { PartOrder } from "../../../kit/order";
import type { AiUse } from "../../../shared/ai";
import type { Choices, Look, Result } from "../../../shared/bridge";
import { withColour } from "../../../shared/colours";
import type { DeckPiece } from "../../../shared/deck";
import { orderedPaths, withOrder } from "../../../shared/order";
import { myux } from "../myux";

// THE PERSON'S CHOICES, as they lie in the home's my.ux.json: the modules, the model for each use of
// an AI, the colours and the order of files. Each is shown at once, and what the engine wrote then
// stands. The look is one of them, with a file of its own (useLook.ts). What somebody else writes
// into it — git, with what was chosen on another computer — is taken in by itself.

/** The looks that came from disk, and were not chosen here: the next choice builds on such a one. */
export const cameFromDisk = new WeakSet<Look>();
/** How long the person's own choosing rests before the file is read again. */
const REST_MS = 200;
/** After this long it is asked for again, where it could not be read at first: without it there is nothing to show. */
const ANEW_MS = 1000;

export function useChoices() {
  const [choices, setChoices] = useState<Choices | null>(null);
  const shown = useRef(choices);
  shown.current = choices;
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let gone = false;
    function soon(wait = REST_MS): void {
      const at = shown.current;
      clearTimeout(timer);
      timer = setTimeout(() => (shown.current === at ? void look() : soon()), wait);
    }
    async function look(): Promise<void> {
      const at = shown.current;
      const r = await myux.choices.read();
      if (gone) return;
      // something was chosen here meanwhile: that stands, and is written by now or soon
      if (shown.current !== at) return soon();
      if (!r.ok) {
        // without any there is nothing to show at all
        if (!at) soon(ANEW_MS);
        return;
      }
      const { value } = r;
      cameFromDisk.add(value.look);
      // what MY.UX wrote itself comes back the same, and nothing is drawn anew for it
      setChoices((c) => (c !== at || JSON.stringify(c) === JSON.stringify(value) ? c : value));
    }
    void look();
    const stop = myux.choices.onChange(() => soon());
    return () => {
      gone = true;
      clearTimeout(timer);
      stop();
    };
  }, []);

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

  const chooseModel = useCallback(async (use: AiUse, model: string) => {
    setChoices((c) => (c ? { ...c, ai: { ...c.ai, [use]: model } } : c));
    const r = await myux.choices.setModel(use, model);
    if (r.ok) setChoices(r.value);
    else void myux.choices.read().then((back) => back.ok && setChoices(back.value));
    return r;
  }, []);

  /** The pieces of the deck: shown at once; refused, it is read again as it stands. */
  const chooseDeck = useCallback(async (deck: DeckPiece[]) => {
    setChoices((c) => (c ? { ...c, deck } : c));
    if ((await myux.choices.setDeck(deck)).ok) return;
    const back = await myux.choices.read();
    if (back.ok) setChoices((c) => (c ? { ...c, deck: back.value.deck } : c));
  }, []);

  // The colours given to files and folders, and the order they stand in: shown at once; what the
  // engine wrote then stands. Only the answer to the last question counts.
  const askedGiven = useRef(0);
  const tellGiven = useCallback(async (asking: Promise<Result<Choices>>) => {
    const mine = ++askedGiven.current;
    const r = await asking;
    if (!r.ok || mine !== askedGiven.current) return r;
    const { colours, order } = r.value;
    setChoices((c) => (c ? { ...c, colours, order } : c));
    return r;
  }, []);
  const readGiven = useCallback(() => void tellGiven(myux.choices.read()), [tellGiven]);
  /** Shown first, then written; refused, it is read again as it stands. */
  const give = useCallback(
    async (show: (c: Choices) => Partial<Choices>, write: () => Promise<Result<Choices>>) => {
      setChoices((c) => (c ? { ...c, ...show(c) } : c));
      const r = await tellGiven(write());
      if (!r.ok) readGiven();
      return r;
    },
    [tellGiven, readGiven],
  );
  const given = choices?.colours;
  const colours = useMemo<PartColours>(
    () => ({
      of: (at) => given?.[at] ?? {},
      paths: Object.keys(given ?? {}),
      choose: (at, coloured) =>
        give(
          (c) => ({ colours: withColour(c.colours, at, coloured) as Choices["colours"] }),
          () => myux.choices.setColour(at, coloured),
        ),
      follow: (from, to) => tellGiven(myux.choices.follow(from, to)),
    }),
    [given, give, tellGiven],
  );
  const ordered = choices?.order;
  const order = useMemo<PartOrder>(
    () => ({
      of: (folder) => ordered?.[folder],
      paths: orderedPaths(ordered ?? {}),
      choose: (folder, names) =>
        give(
          (c) => ({ order: withOrder(c.order, folder, names) }),
          () => myux.choices.setOrder(folder, names),
        ),
    }),
    [ordered, give],
  );

  return {
    choices,
    setChoices,
    switchPart,
    addModule,
    chooseModel,
    chooseDeck,
    colours,
    order,
    readGiven,
  };
}
