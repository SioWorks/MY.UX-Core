import { usePart } from "@myux/kit";
import { useEffect, useState } from "react";
import { toldInLog } from "./changed";
import type { Library } from "./library";
import { parseLog } from "./read";

// THE ANSWERS NOT SEEN YET, in the logs still being worked in: written since their log was last
// opened here. Asked when a piece comes on the deck and whenever a log changes; no log counts as
// seen by it.

/** By a log's path: the numbers of the turns whose answer is new or was changed. */
export type Fresh = ReadonlyMap<string, readonly number[]>;
const NONE: Fresh = new Map();

export function useFresh(library: Library | null): Fresh {
  const { notes } = usePart();
  const [fresh, setFresh] = useState(NONE);
  useEffect(() => {
    if (!notes || !library) return;
    let gone = false;
    const look = async () => {
      const asked = await notes.differs(library.ongoing.map((l) => l.path));
      if (!asked.ok) return;
      const found = new Map<string, number[]>();
      for (const { path, made, changed } of asked.value) {
        if (!made && !changed.length) continue;
        const read = await notes.read(path);
        if (!read.ok) continue;
        const { turns } = parseLog(read.value.text);
        const told = toldInLog(read.value.text, changed);
        const news = turns.filter(
          (t) =>
            t.answer && (made || told.some((c) => c.line === t.answerLine && c.kind !== "deleted")),
        );
        if (news.length)
          found.set(
            path,
            news.map((t) => t.n),
          );
      }
      if (!gone) setFresh(found);
    };
    void look();
    return () => {
      gone = true;
    };
  }, [notes, library]);
  return fresh;
}
