import {
  type Change,
  type Looked,
  type PartNotes,
  REFUSED,
  useNewest,
  useNotesAdded,
  wroteIn,
} from "@myux/kit";
import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { kept as keptNote, leave, leftIn, type Open, taken } from "./left";
import { keepPlace } from "./place";

// THE NOTE THAT IS OPEN: read, typed into, saved, and followed on disk. A save names what it read, so
// one the disk has moved past is refused; a change from outside is taken in by itself, or waits for the
// person's choice while typing is unsaved.

/** A note just opened: as it stands, with what changed in it since it was last seen. */
export const opened = ({ path, version, text, was }: Looked): Open => ({
  path,
  version,
  saved: text,
  text,
  disk: "same",
  changed: wroteIn(null, was, text, was === null ? "new" : ""),
});

export function useOpenNote({
  notes,
  homeKey,
  say,
  markSeen,
  onRead,
  onSaved,
}: {
  notes: PartNotes;
  homeKey: string;
  say: (text: string) => void;
  markSeen: (paths: string[]) => void;
  /** A note was read into its place: another than before, or the same again; at a line, if one was asked for. */
  onRead: (another: boolean, line?: number) => void;
  onSaved: () => void;
}) {
  // the note open, as it was left; the ref holds it as it is now, before the page is drawn anew
  const [open, showOpen] = useState<Open | null>(() => leftIn(homeKey));
  const openRef = useRef(open);
  const setOpen = useCallback(
    (next: Open | null | ((was: Open | null) => Open | null)) => {
      const now = typeof next === "function" ? next(openRef.current) : next;
      if (now?.path !== openRef.current?.path) keepPlace(homeKey, { note: now?.path ?? null });
      openRef.current = now;
      leave(homeKey, now);
      showOpen(now);
    },
    [homeKey],
  );
  /**
   * A text read from disk takes the place of the one on screen, and is drawn before anything else is
   * heard: a key pressed in between would lay the old text, a letter longer, over the new one.
   */
  const takeIn = useCallback(
    (next: Open, also?: () => void) =>
      flushSync(() => {
        setOpen(next);
        also?.();
      }),
    [setOpen],
  );
  const newest = useNewest();
  const readRef = useRef(onRead);
  readRef.current = onRead;
  const savedRef = useRef(onSaved);
  savedRef.current = onSaved;
  const added = useNotesAdded();
  const addedRef = useRef(added);
  addedRef.current = added;
  /** The text a save is writing now. */
  const savingRef = useRef<string | null>(null);

  /** Whether something else may be changed now, or opened: not while typing is unsaved. */
  const mayChange = useCallback((): boolean => {
    const cur = openRef.current;
    if (cur && cur.text !== cur.saved) {
      say("Save first.");
      return false;
    }
    return true;
  }, [say]);

  /** Opens a note as it is on disk. Typing begun meanwhile is never read over, unless the person asked for the file. */
  const readInto = useCallback(
    async (path: string, line?: number, over = false) => {
      const before = openRef.current;
      if (!over && before && before.text !== before.saved) {
        say("Save first.");
        return;
      }
      const r = await newest(() => notes.look(path));
      // another one was asked for since: that one opens, whichever answer comes last
      if (!r) return;
      if (!r.ok) {
        say(REFUSED[r.reason]);
        return;
      }
      const held = openRef.current;
      if (!over && held && held.text !== held.saved) {
        say("Save first.");
        return;
      }
      const { version, text } = r.value;
      takeIn(held?.path === path ? taken(held, version, text) : opened(r.value), () => {
        readRef.current(held?.path !== path, line);
        markSeen([path]);
      });
    },
    [notes, newest, say, takeIn, markSeen],
  );

  /** Written by somebody else while typing is unsaved: laid into it by the part that shows the note, where nothing of either is lost; else it waits for the person's choice. */
  const both = useCallback(
    (latest: Open, version: string, text: string) => {
      const typed = addedRef.current
        .find((a) => a.fits(latest.path))
        ?.carry?.(latest.saved, latest.text, text);
      if (typed === undefined || typed === null) return setOpen({ ...latest, disk: "changed" });
      takeIn({ ...taken(latest, version, text), text: typed }, () => markSeen([latest.path]));
      void notes.look(latest.path);
    },
    [notes, setOpen, takeIn, markSeen],
  );

  /** The open note, moved: it goes along; typing unsaved stays, and waits when the file says something else by now. */
  const follow = useCallback(
    async (from: string, to: string): Promise<boolean> => {
      const r = await notes.read(to);
      const latest = openRef.current;
      if (!r.ok || latest?.path !== from) return false;
      const { text, version } = r.value;
      if (latest.text === latest.saved || latest.text === text) {
        takeIn({ ...taken(latest, version, text), path: to }, () => markSeen([to]));
        void notes.look(to);
      } else if (version === latest.version) setOpen({ ...latest, path: to });
      else both({ ...latest, path: to }, version, text);
      return true;
    },
    [notes, setOpen, takeIn, markSeen, both],
  );

  // A change on disk: the open note takes it in, or waits. Gone from its place
  // and there again under a new name — an AI gives a new log its title — it is followed.
  useEffect(() => {
    const isSame = (was: string, now: string) =>
      addedRef.current.some((a) => a.fits(was) && a.same?.(was, now));
    async function renamed(path: string): Promise<string | undefined> {
      const r = await notes.list(path.split("/")[1] ?? "");
      return r.ok
        ? r.value.find((e) => e.kind === "note" && e.path !== path && isSame(path, e.path))?.path
        : undefined;
    }
    async function gone(path: string): Promise<void> {
      const to = await renamed(path);
      if (to && (await follow(path, to))) return;
      setOpen((o) => (o?.path === path ? { ...o, disk: "gone", version: null } : o));
    }
    async function onDisk(change: Change) {
      const cur = openRef.current;
      if (!cur) return;
      // without a path, anything may have changed: this one too
      if (change.path && change.path !== cur.path) {
        if (cur.disk === "gone" && change.exists && isSame(cur.path, change.path))
          await follow(cur.path, change.path);
        return;
      }
      if (!change.exists) {
        await gone(cur.path);
        return;
      }
      const r = await notes.read(cur.path);
      const latest = openRef.current;
      if (!latest || latest.path !== cur.path) return;
      if (!r.ok) {
        if (r.reason === "missing") await gone(cur.path);
        return;
      }
      const { version, text } = r.value;
      if (version === latest.version && latest.disk === "same") return;
      if (text === savingRef.current) {
        // the Desk's own save, heard of before its answer: what was typed since is not saved yet
        setOpen({ ...keptNote(latest, version, text), disk: "same" });
      } else if (text === latest.text || text === latest.saved) {
        // as it stands on screen; or again as it was read, and what is typed still builds on it
        setOpen({ ...keptNote(latest, version, text), disk: "same" });
        void notes.look(latest.path);
        markSeen([latest.path]);
      } else if (latest.text === latest.saved) {
        takeIn(taken(latest, version, text), () => markSeen([latest.path]));
        void notes.look(latest.path);
      } else {
        both(latest, r.value.version, r.value.text);
      }
    }
    const stop = notes.onChange((change) => void onDisk(change));
    // a note left open: what became of it on disk meanwhile
    const left = openRef.current;
    if (left) void onDisk({ path: left.path, exists: true });
    return stop;
  }, [notes, setOpen, takeIn, markSeen, follow, both]);

  const save = useCallback(async () => {
    const cur = openRef.current;
    // pressed again while it saves: the button says what is still to be saved
    if (cur?.disk !== "same" || savingRef.current !== null) return;
    savingRef.current = cur.text;
    const r = await notes.save(cur.path, cur.text, cur.version).finally(() => {
      savingRef.current = null;
    });
    if (r.ok) {
      setOpen((o) => (o?.path === cur.path ? keptNote(o, r.value.version, cur.text) : o));
      markSeen([cur.path]);
      savedRef.current();
    } else if (r.reason === "changed") {
      // unless what it says now was taken in while this was asked
      setOpen((o) =>
        o?.path === cur.path && o.version === cur.version ? { ...o, disk: "changed" } : o,
      );
    } else {
      say(REFUSED[r.reason]);
    }
  }, [notes, say, setOpen, markSeen]);

  async function keepMine() {
    const cur = openRef.current;
    if (!cur) return;
    const disk = await notes.read(cur.path);
    const based = disk.ok ? disk.value.version : null;
    let r = await notes.save(cur.path, cur.text, based);
    if (!r.ok && r.reason === "missing") {
      await makeWay(cur.path);
      r = await notes.save(cur.path, cur.text, based);
    }
    if (r.ok) {
      setOpen((o) =>
        o?.path === cur.path ? { ...keptNote(o, r.value.version, cur.text), disk: "same" } : o,
      );
      markSeen([cur.path]);
    } else {
      say(REFUSED[r.reason]);
    }
  }

  /** Makes the folders over a note again, its brain first: they went with it. Those still there stay as they are. */
  async function makeWay(path: string) {
    const [top, name, ...folders] = path.split("/").slice(0, -1);
    if (top !== "brains" || !name) return;
    await notes.brains.make(name);
    let at = `brains/${name}`;
    for (const folder of folders) {
      at += `/${folder}`;
      await notes.makeFolder(at);
    }
  }

  /** What is typed is in the note at once, and in its file with a save. */
  const type = (text: string) => setOpen((o) => (o ? { ...o, text } : o));

  return { open, openRef, setOpen, type, readInto, follow, save, keepMine, mayChange };
}
