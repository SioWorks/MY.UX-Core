import {
  type BrainHolds,
  Button,
  type FoundationFile,
  nameOf,
  type PartNotes,
  type Refusal,
} from "@myux/kit";
import { useEffect, useRef, useState } from "react";

// A BRAIN DELETED: asked first, with what goes along — its notes, the files MY.UX does not show,
// its git history — and what would be left pointing nowhere: notes elsewhere, and what an AI
// always reads. It goes to the computer's bin, whole, where it can be taken back.

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const listed = (parts: string[]) =>
  parts.length < 2 ? (parts[0] ?? "") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;

export function DeleteBrain({
  notes,
  brain,
  always,
  onRefused,
  onDelete,
  onKeep,
}: {
  notes: PartNotes;
  brain: string;
  /** What an AI reads before anything. */
  always: FoundationFile[];
  /** What it holds could not be read: it is not asked about. */
  onRefused: (reason: Refusal) => void;
  onDelete: () => void;
  onKeep: () => void;
}) {
  const [holds, setHolds] = useState<BrainHolds | null>(null);
  const refused = useRef(onRefused);
  refused.current = onRefused;
  useEffect(() => {
    let live = true;
    void notes.brains.holds(brain).then((r) => {
      if (!live) return;
      if (r.ok) setHolds(r.value);
      else refused.current(r.reason);
    });
    return () => {
      live = false;
    };
  }, [notes, brain]);
  if (!holds) return null;

  const along = [
    ...(holds.notes ? [count(holds.notes, "note", "notes")] : []),
    ...(holds.others
      ? [count(holds.others, "file MY.UX doesn't show", "files MY.UX doesn't show")]
      : []),
    ...(holds.git ? ["its git history"] : []),
  ];
  const read = always.filter((f) => f.there && f.path.startsWith(`brains/${brain}/`));
  return (
    <div className="desk-confirm" role="alertdialog" aria-label={`Delete ${brain}`}>
      <p>
        <b>Delete the brain “{brain}”?</b>
      </p>
      <p>{along.length ? `It contains ${listed(along)}.` : "It is empty."}</p>
      {holds.pointing > 0 && (
        <p>
          {count(holds.pointing, "note", "notes")} elsewhere{" "}
          {holds.pointing === 1 ? "links" : "link"} to it.
        </p>
      )}
      {read.length > 0 && (
        <p>
          An AI always reads {listed(read.map((f) => nameOf(f.path)))} from it and wouldn't find{" "}
          {read.length === 1 ? "it" : "them"} any more.
        </p>
      )}
      <p>It goes into the bin, and you can get it back from there.</p>
      <div className="desk-make">
        <Button main onClick={onDelete}>
          Delete brain
        </Button>
        <Button autoFocus onClick={onKeep}>
          Keep
        </Button>
      </div>
    </div>
  );
}
