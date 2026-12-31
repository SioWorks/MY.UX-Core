import {
  type NoteEntry,
  type PartNotes,
  useColours,
  useNewest,
  useNotesAdded,
  useOrder,
} from "@myux/kit";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { leftIn } from "./left";
import { keepPlace, placeIn } from "./place";

// THE BRAINS of the home, the one that is open with its tree, and every note there is. A change on disk
// is followed by itself.

export const brainOf = (path: string) => path.split("/")[1] ?? null;

/** What was given to a file — its colours, its place — follows it when it is there under another name. */
function useGivenFollows() {
  const colours = useColours();
  const order = useOrder();
  const added = useNotesAdded();
  const addedRef = useRef(added);
  addedRef.current = added;
  // A note gone from its place and there again under a new name — an AI gives a log its title —
  // keeps its colours and where it stands; the engine looks once more before it moves them.
  const coloursRef = useRef(colours);
  coloursRef.current = colours;
  const givenRef = useRef<string[]>([]);
  givenRef.current = [...new Set([...colours.paths, ...order.paths])];
  return useCallback((there: string[]) => {
    const known = new Set(there);
    for (const was of givenRef.current) {
      if (known.has(was) || !/\.md$/i.test(was)) continue;
      const now = there.find((p) => addedRef.current.some((a) => a.fits(was) && a.same?.(was, p)));
      if (now) void coloursRef.current.follow(was, now);
    }
  }, []);
}

export function useBrains(notes: PartNotes, homeKey: string) {
  const [brains, setBrains] = useState<string[]>([]);
  const [brain, setBrain] = useState<string | null>(() => {
    const was = leftIn(homeKey)?.path;
    return placeIn(homeKey).brain ?? (was?.startsWith("brains/") ? brainOf(was) : null);
  });
  const [entries, setEntries] = useState<NoteEntry[]>([]);
  /** The brain these entries are of. */
  const [listed, setListed] = useState<string | null>(null);
  const [all, setAll] = useState<string[]>([]);
  const brainRef = useRef(brain);
  brainRef.current = brain;
  const followGiven = useGivenFollows();

  const loadBrains = useCallback(async () => {
    const r = await notes.brains.list();
    if (!r.ok) return;
    setBrains(r.value);
    setBrain((b) => (b && r.value.includes(b) ? b : (r.value[0] ?? null)));
  }, [notes]);

  const newest = useNewest();
  const loadTree = useCallback(async () => {
    const current = brainRef.current;
    const now = await newest(async () => ({
      everything: await notes.all(),
      tree: current ? await notes.list(current) : null,
    }));
    if (!now) return;
    const { everything, tree } = now;
    if (everything.ok) {
      setAll(everything.value);
      followGiven(everything.value);
    }
    if (!tree) setEntries([]);
    // another brain opened meanwhile has its own tree
    else if (tree.ok && brainRef.current === current) {
      setEntries(tree.value);
      setListed(current);
    }
  }, [notes, followGiven, newest]);

  useEffect(() => {
    void loadBrains();
  }, [loadBrains]);

  useEffect(() => {
    void brain;
    void loadTree();
  }, [brain, loadTree]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stop = notes.onChange((change) => {
      // without a path, anything may have changed
      if (!change.path || change.path.split("/").length === 2) void loadBrains();
      clearTimeout(timer);
      timer = setTimeout(loadTree, 150);
    });
    return () => {
      stop();
      clearTimeout(timer);
    };
  }, [notes, loadBrains, loadTree]);

  // where the Desk was left is kept
  useEffect(() => {
    if (brain) keepPlace(homeKey, { brain });
  }, [homeKey, brain]);

  /** How many notes each brain holds. */
  const counts = useMemo(() => {
    const n: Record<string, number> = {};
    for (const p of all) {
      const [top, b] = p.split("/");
      if (top === "brains" && b) n[b] = (n[b] ?? 0) + 1;
    }
    return n;
  }, [all]);

  return { brains, brain, setBrain, entries, listed, all, counts, loadBrains, loadTree };
}
