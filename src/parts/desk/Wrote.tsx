import {
  Button,
  linesOf,
  type PartNotes,
  placeOf,
  tallyOf,
  useNewest,
  type Written,
  type WrittenPlace,
} from "@myux/kit";
import { useCallback, useEffect, useMemo, useState } from "react";

// WHAT MY.UX WROTE BY ITSELF — a module's line, a link mended after a rename — and the person
// has not accepted yet: marked in the lists and on the spine, said over the file with "Accept
// changes", and shown in it, line by line (editor/marks.ts). Accepting touches no file.

const lines = (n: number) => `${n} ${n === 1 ? "line" : "lines"}`;

/** Every file with marks, by its path; read again whenever anything in the home changes. */
export function useWritten(notes: PartNotes): {
  written: ReadonlyMap<string, Written>;
  load: () => Promise<void>;
} {
  const [files, setFiles] = useState<Written[]>([]);
  const newest = useNewest();
  const load = useCallback(async () => {
    const r = await newest(() => notes.written());
    // the same marks stay the same: drawn anew, one being typed into would be looked for again
    if (r?.ok) setFiles((had) => (JSON.stringify(had) === JSON.stringify(r.value) ? had : r.value));
  }, [notes, newest]);
  useEffect(() => {
    void load();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stop = notes.onChange(() => {
      clearTimeout(timer);
      timer = setTimeout(load, 200);
    });
    return () => {
      stop();
      clearTimeout(timer);
    };
  }, [notes, load]);
  const written = useMemo(() => new Map(files.map((f) => [f.path, f])), [files]);
  return { written, load };
}

/** What MY.UX did in a file, in words: "MY.UX added 1 line". */
export function wroteWords(file: Written): string {
  if (file.made !== null) return "MY.UX made this file";
  const { added, out, changed } = tallyOf(file);
  const did = [
    added && `added ${lines(added)}`,
    changed && `changed ${lines(changed)}`,
    out && `took out ${lines(out)}`,
  ].filter(Boolean);
  return `MY.UX ${did.length > 1 ? `${did.slice(0, -1).join(", ")} and ${did.at(-1)}` : did[0]}`;
}

/** A file's mark in a list: new, or how many lines — added +, taken out −, changed ±. */
export function WroteMark({ file }: { file: Written }) {
  const { added, out, changed } = tallyOf(file);
  const all = added + out + changed;
  const sign = all === added ? "+" : all === out ? "−" : "±";
  return (
    <span className="desk-wrote" aria-hidden="true">
      {file.made !== null ? "new" : `${sign}${all}`}
    </span>
  );
}

/** Over a file MY.UX wrote in: what it did and why, the way to each place, and "Accept changes" — over MY.UX's own files, "Mark as seen". */
export function WroteBar({
  file,
  text,
  line,
  files,
  own = false,
  onShow,
  onAccept,
}: {
  file: Written;
  text: string;
  /** The line the cursor is on, counted from 1. */
  line: number;
  /** How many files wait to be accepted, this one among them. */
  files: number;
  /** One of MY.UX's own files: what changed in it is seen, not accepted. */
  own?: boolean;
  onShow: (line: number) => void;
  onAccept: (all: boolean) => void;
}) {
  const places = useMemo(() => {
    const now = linesOf(text);
    return file.places
      .map((p: WrittenPlace) => placeOf(now, p))
      .filter((at) => at !== null)
      .map((at) => at + 1)
      .sort((a, b) => a - b);
  }, [file, text]);
  const whys = [...new Set(file.made !== null ? [file.made] : file.places.map((p) => p.why))];
  const next = places.find((at) => at > line) ?? places[0];
  return (
    <section
      className="desk-wrote-bar"
      aria-label={own ? "Changed by an update" : "Written by MY.UX"}
    >
      <p className="desk-wrote-said">
        <b>{wroteWords(file)}</b>
        <span className="desk-wrote-why" title={whys.join(" · ")}>
          {whys.join(" · ")}
          {file.made === null && !places.length && " · changed again since"}
        </span>
      </p>
      <div className="desk-wrote-do">
        {next !== undefined && (
          <Button onClick={() => onShow(next)}>{places.length > 1 ? "Next" : "Show"}</Button>
        )}
        {files > 1 && (
          <Button onClick={() => onAccept(true)}>
            {own ? `Mark all ${files} as seen` : `Accept all ${files} files`}
          </Button>
        )}
        <Button main onClick={() => onAccept(false)}>
          {own ? "Mark as seen" : "Accept changes"}
        </Button>
      </div>
    </section>
  );
}
