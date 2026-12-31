import { usePart } from "@myux/kit";
import { useEffect, useRef, useState } from "react";
import { toldInLog } from "./changed";
import type { Library } from "./library";
import { type LogInfo, parseLog } from "./read";

// THE ANSWERS NOT SEEN YET, in the logs still being worked in: written since their log was last
// opened here. Asked when a piece comes on the deck and whenever a log changes, of that log alone;
// no log counts as seen by it.

/** By a log's path: the numbers of the turns whose answer is new or was changed. */
export type Fresh = ReadonlyMap<string, readonly number[]>;
const NONE: Fresh = new Map();

/** The logs that changed since they were asked about, by when each had changed then. */
export const movedSince = (
  asked: ReadonlyMap<string, number>,
  logs: readonly LogInfo[],
): LogInfo[] => logs.filter((l) => asked.get(l.path) !== l.changed);

export function useFresh(library: Library | null): Fresh {
  const { notes } = usePart();
  const [fresh, setFresh] = useState(NONE);
  const asked = useRef<ReadonlyMap<string, number>>(new Map());
  useEffect(() => {
    if (!notes || !library) return;
    let gone = false;
    const { ongoing } = library;
    const moved = movedSince(asked.current, ongoing).map((l) => l.path);
    const look = async () => {
      const told = moved.length ? await notes.differs(moved) : null;
      if (told && !told.ok) return;
      const found = new Map<string, number[]>();
      for (const { path, made, changed } of told?.value ?? []) {
        if (!made && !changed.length) continue;
        const read = await notes.read(path);
        if (!read.ok) continue;
        const { turns } = parseLog(read.value.text);
        const here = toldInLog(read.value.text, changed);
        const news = turns.filter(
          (t) =>
            t.answer && (made || here.some((c) => c.line === t.answerLine && c.kind !== "deleted")),
        );
        if (news.length)
          found.set(
            path,
            news.map((t) => t.n),
          );
      }
      if (gone) return;
      asked.current = new Map(ongoing.map((l) => [l.path, l.changed]));
      // the others stand as they were told
      setFresh((was) => {
        const still = ongoing.flatMap((l): [string, readonly number[]][] => {
          const news = (moved.includes(l.path) ? found : was).get(l.path);
          return news ? [[l.path, news]] : [];
        });
        return new Map(still);
      });
    };
    void look();
    return () => {
      gone = true;
    };
  }, [notes, library]);
  return fresh;
}
