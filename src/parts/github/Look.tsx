import {
  Button,
  type FileChange,
  type FileLines,
  GITHUB_REFUSED,
  type GitHubRefusal,
  type Line,
  type Place,
  piecesBetween,
  type Room,
  useNewest,
  usePart,
} from "@myux/kit";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { kept } from "./stood";
import { size, some } from "./words";

// A LOOK INSIDE: the files something changed in, and the lines of the one chosen — red goes, green
// comes, and in a line written anew the words that are other. For a commit to be, and for one that
// was.

/** How many lines of a file come and go; its kind, where that says more. */
function Count({ file }: { file: FileChange }) {
  const { kind, lines } = file;
  return (
    <small>
      {kind !== "changed" || !lines ? kind : null}
      {lines && lines.new > 0 && kind !== "gone" && <ins> +{lines.new.toLocaleString()}</ins>}
      {lines && lines.gone > 0 && kind !== "new" && <del> −{lines.gone.toLocaleString()}</del>}
    </small>
  );
}

/** The files, one chosen to be looked into. With `ticks` each has a box: ticked, it goes into a commit. */
export function Files({
  label,
  files,
  chosen,
  onChoose,
  ticks,
}: {
  label: string;
  files: FileChange[];
  chosen: string | null;
  onChoose: (path: string) => void;
  ticks?: { on: ReadonlySet<string>; set: (path: string, to: boolean) => void };
}) {
  return (
    <ul className="github-into" aria-label={label}>
      {files.map((file) => (
        <li
          key={file.path}
          className="github-file"
          data-chosen={file.path === chosen ? "" : undefined}
        >
          {ticks && !file.itsOwn && (
            <input
              type="checkbox"
              aria-label={file.path}
              checked={ticks.on.has(file.path)}
              onChange={(e) => ticks.set(file.path, e.target.checked)}
            />
          )}
          {file.itsOwn ? (
            <span className="github-path-of" title={file.path}>
              {file.path}
            </span>
          ) : (
            <button
              type="button"
              className="github-path-of"
              title={file.path}
              aria-pressed={file.path === chosen}
              onClick={() => onChoose(file.path)}
            >
              {file.path}
            </button>
          )}
          {file.itsOwn ? <small>has its own git</small> : <Count file={file} />}
        </li>
      ))}
    </ul>
  );
}

type Row = { line: Line; at: number; text: ReactNode };

/** So much of the shorter line must stand in the other, or they are two lines and not one written anew. */
const STILL_THE_SAME = 0.5;
/** How much is compared word by word in one file: enough for a note's paragraphs, and never so long that the window stands still. A built script or a table of numbers has more, in lines nobody reads. */
const MOST_COMPARED = 8_000_000;

/** A line that went and the one that came in its place, the words marked that are other, while there is `room` for it. */
function apart(gone: string, come: string, room: Room): [ReactNode, ReactNode] {
  if (room.left <= 0) return [gone, come];
  const pieces = piecesBetween(gone, come, room);
  const stands = pieces.reduce((n, p) => n + (p.changed ? 0 : p.is.length), 0);
  if (stands < Math.min(gone.length, come.length) * STILL_THE_SAME) return [gone, come];
  const side = (of: "was" | "is") =>
    pieces.map((p, i) => (p.changed && p[of] ? <mark key={i}>{p[of]}</mark> : p[of]));
  return [side("was"), side("is")];
}

/** The lines of a place, numbered as the file has them; what went stands before what came. */
function rowsOf({ was, now, lines }: Place, room: Room): Row[] {
  const rows: Row[] = [];
  let before = was;
  let after = now;
  let open: { gone: Row[]; come: Row[] } = { gone: [], come: [] };
  const close = () => {
    // the first that went and the first that came are the same one written anew, or they are not
    // alike at all, and stay as they are; so with the next
    open.gone.forEach((g, i) => {
      const c = open.come[i];
      if (c) [g.text, c.text] = apart(g.line.text, c.line.text, room);
    });
    open = { gone: [], come: [] };
  };
  for (const line of lines) {
    if (line.kind === "same") close();
    const row: Row = { line, at: line.kind === "gone" ? before : after, text: line.text };
    if (line.kind !== "new") before++;
    if (line.kind !== "gone") after++;
    if (line.kind === "gone") open.gone.push(row);
    if (line.kind === "new") open.come.push(row);
    rows.push(row);
  }
  close();
  return rows;
}

const SIGN: Record<Line["kind"], string> = { same: " ", new: "+", gone: "−" };

/** The lines of a file, those written anew with the words marked that are other. */
export function Text({ file, said }: { file: string; said: Extract<FileLines, { what: "text" }> }) {
  const places = useMemo(() => {
    const room = { left: MOST_COMPARED };
    return said.places.map((place, i) => {
      const last = said.places[i - 1];
      const from = last
        ? last.now + last.lines.filter((l) => l.kind !== "gone").length
        : Math.min(1, place.now);
      return { rows: rowsOf(place, room), between: Math.max(0, place.now - from) };
    });
  }, [said]);
  return (
    <ol className="github-lines" aria-label={`The lines of ${file}`}>
      {places.flatMap(({ rows, between }, i) => [
        between > 0 && (
          <li key={`${i} between`} className="github-between">
            {some(between, "line", "lines")} unchanged
          </li>
        ),
        ...rows.map(({ line, at, text }, n) => (
          <li key={`${i} ${n}`} className="github-line" data-kind={line.kind}>
            <i>{at}</i>
            <b>{SIGN[line.kind]}</b>
            <span className="github-text">{text}</span>
          </li>
        )),
      ])}
      {said.more > 0 && (
        <li className="github-between">and {some(said.more, "more line", "more lines")}</li>
      )}
    </ol>
  );
}

/** What changed in the file chosen; `head` stands over it, beside its name. */
export function Lines({
  name,
  file,
  commit,
  proposed,
  round,
  head,
}: {
  name: string;
  file: FileChange | null;
  /** The commit it is looked at in; none, for a file that waits. */
  commit?: string;
  /** The number of the request that would change it. */
  proposed?: number;
  /** Looked at again at every round, for someone may be at work in it. */
  round?: unknown;
  head?: ReactNode;
}) {
  const { github: asked } = usePart();
  const newest = useNewest();
  const [said, setSaid] = useState<{ of: string; lines: FileLines | GitHubRefusal } | null>(null);
  const path = file?.path;
  const of = `${commit ?? proposed ?? ""} ${path ?? ""}`;
  // a round is a reason to look again
  useEffect(() => {
    void round;
    if (!asked || !path) return;
    void newest(() =>
      proposed === undefined
        ? asked.lines(name, path, commit)
        : asked.proposedLines(name, proposed, path),
    ).then((r) => {
      if (r) setSaid((was) => kept(was, { of, lines: r.ok ? r.value : r.reason }));
    });
  }, [asked, name, path, commit, proposed, of, round, newest]);
  if (!file) return null;
  const lines = said?.of === of ? said.lines : null;
  return (
    <section className="github-look" aria-label={file.path}>
      <h3>
        <span className="github-of" title={file.path}>
          {file.path}
        </span>
        {head}
      </h3>
      {typeof lines === "string" && <p role="note">{GITHUB_REFUSED[lines]}</p>}
      {lines && typeof lines !== "string" && lines.what !== "text" && (
        <p role="note">
          {lines.what === "no-text" ? "Not a text file" : "Too large to show"}
          {lines.was !== null && `, ${size(lines.was)}${lines.now === null ? "" : " before"}`}
          {lines.now !== null && `, ${size(lines.now)}${lines.was === null ? "" : " now"}`}
        </p>
      )}
      {lines && typeof lines !== "string" && lines.what === "text" && lines.places.length > 0 && (
        <Text file={file.path} said={lines} />
      )}
      {lines && typeof lines !== "string" && lines.what === "text" && !lines.places.length && (
        <p role="note">{file.kind === "changed" ? "The text is the same" : "An empty file"}</p>
      )}
    </section>
  );
}

/** What becomes of a file that is undone, by its kind. */
const UNDONE: Record<FileChange["kind"], string> = {
  changed: "It goes back to the last commit. What's there now goes into the bin.",
  new: "It goes into the bin.",
  gone: "It comes back the way it was in the last commit.",
};

/** Undo, asked first: over the lines of the file it is about. */
export function Undo({ file, onUndo }: { file: FileChange; onUndo: () => Promise<void> }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!asking)
    return (
      <Button className="github-quiet" onClick={() => setAsking(true)}>
        Undo this file
      </Button>
    );
  return (
    <span className="github-asks" role="alertdialog" aria-label={`Undo ${file.path}`}>
      {UNDONE[file.kind]}
      <Button
        main
        disabled={busy}
        onClick={() => {
          setBusy(true);
          void onUndo().finally(() => setBusy(false));
        }}
      >
        Undo it
      </Button>
      <Button onClick={() => setAsking(false)}>Keep it</Button>
    </span>
  );
}
