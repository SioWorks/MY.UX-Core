import { type Ability, REFUSED, type Reading, usePart } from "@myux/kit";
import { useEffect, useState } from "react";
import type { Known } from "./box";

// WHAT IS READ in the last layer, and how it is asked for: a file of a skill or of a plugin, a note of the
// home that one of them names, one thing a connector can do, or what a plugin runs by itself.

export type Part =
  | { of: "file"; file: string }
  | { of: "note"; path: string }
  | { of: "ability"; name: string }
  | { of: "runs" };

export const samePart = (a: Part | null, b: Part) => JSON.stringify(a) === JSON.stringify(b);

/** "create_pull_request" as a person says it. */
export const abilityName = (name: string) =>
  name.replace(/[_-]+/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2");

export type Read = { key: string; at: Reading | { no: string } };

/** A file's words, asked for anew whenever something in the toolbox changed; what stood there stays until they are here. */
export function useReading(
  box: Known,
  from: string | null,
  part: Part | null,
  /** Which state it is of, where one number may stand for several. */
  state = "",
): Read["at"] | null {
  const { skills, notes } = usePart();
  const [read, setRead] = useState<Read | null>(null);
  const file = part?.of === "file" ? part.file : null;
  const note = part?.of === "note" ? part.path : null;
  const key = JSON.stringify([from, file, note, state]);
  // `box`: a new look at the toolbox is what tells that a file changed
  useEffect(() => {
    let isOver = false;
    const asked = file ? skills?.read(from, file) : note ? notes?.read(note) : null;
    void asked?.then((r) => {
      if (isOver) return;
      setRead({
        key,
        at: r.ok
          ? { text: r.value.text, cut: "cut" in r.value ? r.value.cut : 0 }
          : { no: REFUSED[r.reason] },
      });
    });
    return () => {
      isOver = true;
    };
  }, [box, key, skills, notes]);
  return read?.key === key ? read.at : null;
}

/** What a connector of the account can do. */
export function useAbilities(name: string | null): Ability[] {
  const { skills } = usePart();
  const [can, setCan] = useState<{ name: string; its: Ability[] } | null>(null);
  useEffect(() => {
    let isOver = false;
    if (name)
      void skills?.can(name).then((r) => {
        if (!isOver && r.ok) setCan({ name, its: r.value });
      });
    return () => {
      isOver = true;
    };
  }, [name, skills]);
  return can && can.name === name ? can.its : [];
}

const NONE = new Map<string, string>();
/** Where the files a text names lie in the home: those of which there is one alone. */
export function useNotesNamed(names: readonly string[]): ReadonlyMap<string, string> {
  const { notes } = usePart();
  const [found, setFound] = useState<ReadonlyMap<string, string>>(NONE);
  const key = JSON.stringify(names);
  useEffect(() => {
    let isOver = false;
    const wanted = JSON.parse(key) as string[];
    if (!wanted.some((n) => n.endsWith(".md"))) setFound(NONE);
    else
      void notes?.all().then((r) => {
        if (isOver || !r.ok) return;
        setFound(
          new Map(
            wanted.flatMap((name) => {
              const its = r.value.filter((p) => p.split("/").pop() === name);
              return its.length === 1 && its[0] ? [[name, its[0]] as const] : [];
            }),
          ),
        );
      });
    return () => {
      isOver = true;
    };
  }, [key, notes]);
  return found;
}
