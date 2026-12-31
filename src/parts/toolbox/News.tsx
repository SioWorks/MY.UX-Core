import {
  Button,
  type Changed,
  changedIn,
  type LookedAt,
  linesOf,
  type News,
  piecesBetween,
  REFUSED,
  usePart,
  wroteIn,
} from "@myux/kit";
import { memo, type ReactNode, useEffect, useMemo, useState } from "react";
import { figure, plural, useToolbox } from "./box";
import type { Finder } from "./find";
import type { Part } from "./read";
import { useWaits } from "./waits";

// WHAT IS NEW in one that is held, read before it is taken: each file with what was added, changed and taken
// out, and on top what could do harm. Then it is taken, or the person stays with what they have.

type Both = { was: string | null; now: string | null };
/** One line as it is shown; `was`: it stood there in other words. A gap stands for lines that are the same. */
export type NewsLine =
  | { kind: "same" | "added" | "deleted"; text: string }
  | { kind: "changed"; text: string; was: string }
  | { kind: "gap" };

/** Lines around a change that are shown with it. */
const AROUND = 2;

/** A file as it is now, with what was there before, and only as much of the rest as one needs to find one's way. */
export function linesBetween({ was, now }: Both): NewsLine[] {
  const all = (kind: "added" | "deleted", text: string): NewsLine[] =>
    linesOf(text.replace(/\n$/, "")).map((line) => ({ kind, text: line }));
  if (was === null) return all("added", now ?? "");
  if (now === null) return all("deleted", was);
  const lines = linesOf(now);
  const places = wroteIn(null, was, now, "")?.places ?? [];
  const at = new Map<number, Changed[]>();
  for (const change of changedIn(now, places))
    at.set(change.line, [...(at.get(change.line) ?? []), change]);
  const out: NewsLine[] = [];
  /** Numbers of lines that are new or stand near something that is. */
  const near = new Set<number>();
  const mark = (line: number) => {
    for (let i = line - AROUND; i <= line + AROUND; i++) near.add(i);
  };
  const as = new Map<number, NewsLine>();
  const after = new Map<number, string[]>();
  for (const [line, changes] of at)
    for (const { kind, was, put } of changes) {
      mark(line);
      if (kind === "deleted") after.set(line, [...(after.get(line) ?? []), ...was]);
      else
        for (const [i, text] of put.entries()) {
          mark(line + i);
          as.set(
            line + i,
            kind === "changed" ? { kind, text, was: was[0] ?? "" } : { kind: "added", text },
          );
        }
    }
  const gone = (line: number) => {
    for (const text of after.get(line) ?? []) out.push({ kind: "deleted", text });
  };
  gone(0);
  for (const [i, text] of lines.entries()) {
    const line = i + 1;
    if (near.has(line)) out.push(as.get(line) ?? { kind: "same", text });
    else if (out.at(-1)?.kind !== "gap") out.push({ kind: "gap" });
    gone(line);
  }
  return out;
}

const KIND = { added: "new", changed: "changed", deleted: "deleted" };
export const newsKind = (kind: keyof typeof KIND) => KIND[kind];

/** Compared word by word once, and not again while the page around it changes. */
const Line = memo(function Line({ line }: { line: NewsLine }) {
  if (line.kind === "gap") return <li className="toolbox-diff-gap" aria-hidden="true" />;
  if (line.kind !== "changed")
    return (
      <li data-kind={line.kind}>
        {line.kind === "added" ? (
          <ins>{line.text || " "}</ins>
        ) : line.kind === "deleted" ? (
          <del>{line.text || " "}</del>
        ) : (
          line.text || " "
        )}
      </li>
    );
  return (
    <li data-kind="changed">
      {piecesBetween(line.was, line.text).map((p, i) =>
        p.changed ? (
          // the pieces of one line, in the one order they have
          <span key={i}>
            {p.was && <del>{p.was}</del>}
            {p.is && <ins>{p.is}</ins>}
          </span>
        ) : (
          p.is
        ),
      )}
    </li>
  );
});

/** One file that is another now. */
export function NewsFileRead({
  file,
  state,
  head,
}: {
  file: string;
  state: string;
  head: ReactNode;
}) {
  const { skills } = usePart();
  const [read, setRead] = useState<{ key: string; both: Both | string } | null>(null);
  const key = `${state}:${file}`;
  useEffect(() => {
    let isOver = false;
    void skills?.both(file).then((r) => {
      if (!isOver) setRead({ key, both: r.ok ? r.value : REFUSED[r.reason] });
    });
    return () => {
      isOver = true;
    };
  }, [key, skills]);
  const both = read?.key === key ? read.both : null;
  const lines = useMemo(() => (both && typeof both !== "string" ? linesBetween(both) : []), [both]);
  return (
    <>
      {head}
      <div key={file} className="toolbox-scroll toolbox-words">
        {typeof both === "string" && <p className="toolbox-no">{both}</p>}
        <ol className="toolbox-diff">
          {lines.map((line, i) => (
            // lines, in the one order they have
            <Line key={i} line={line} />
          ))}
        </ol>
      </div>
    </>
  );
}

/** Take it, or stay with what is held: under whatever is read of it. */
export function TakeOrStay({
  finder,
  news,
  held,
  onStay,
}: {
  finder: Finder;
  news: News;
  /** The version that is held. */
  held: string | null;
  onStay: () => void;
}) {
  const { skills } = usePart();
  const { again } = useToolbox();
  const waits = useWaits();
  const n = news.files.length;
  const [no, setNo] = useState<string | null>(null);
  const said = no ?? finder.no;
  return (
    <footer className="toolbox-foot">
      <span>
        <b>{figure(n)}</b> {n === 1 ? "file" : "files"} changed
        {news.gone.length > 0 && `, ${plural(news.gone.length, "part")} deleted`}
      </span>
      {said && (
        <span role="status" className="toolbox-no">
          {said}
        </span>
      )}
      <span className="toolbox-foot-end">
        <Button
          disabled={finder.taking}
          onClick={async () => {
            const r = await skills?.stay(news.box);
            if (!r) return;
            if (!r.ok) return setNo(REFUSED[r.reason]);
            again();
            waits.again();
            onStay();
          }}
        >
          {held && news.version ? `Stay with ${held}` : "Keep what I have"}
        </Button>
        <Button main disabled={finder.taking} onClick={() => void finder.takeNews()}>
          {finder.taking ? "Taking…" : news.version ? `Take ${news.version}` : "Take the new one"}
        </Button>
      </span>
    </footer>
  );
}

/** What was not so before, and wants a look first; each a sentence, with the way to where it stands. */
export function newsFacts(
  { licence }: Pick<LookedAt, "licence">,
  news: News,
  onPart: (part: Part) => void,
): { sign: "paper" | "program" | "run" | "eye" | "connector" | "box"; said: ReactNode }[] {
  const { look, gone, files } = news;
  const read = (all: string[]) => {
    const [first] = all;
    return (
      first && (
        <button type="button" onClick={() => onPart({ of: "file", file: first })}>
          {all.length === 1 ? "Read it" : "Read the first"}
        </button>
      )
    );
  };
  const elsewhere = files.filter((f) => f.file.startsWith("connector:"));
  const facts: [boolean, "paper" | "program" | "run" | "eye" | "connector" | "box", ReactNode][] = [
    [
      look.licence !== null,
      "paper",
      <>
        <b>The licence changed.</b>{" "}
        {look.licence === "No licence" ? "There was none" : `It was ${look.licence}`}, now{" "}
        {licence.name ? `it's ${licence.name}` : "there's none"}.
      </>,
    ],
    [
      look.atOnce.length > 0,
      "run",
      <>
        <b>New: a program runs as soon as an AI opens it.</b> {read(look.atOnce)}
      </>,
    ],
    [
      look.programs.length > 0,
      "program",
      <>
        <b>{plural(look.programs.length, "program")}</b> new or changed. {read(look.programs)}
      </>,
    ],
    [
      look.hides.length > 0,
      "eye",
      <>
        <b>New: a text hides something</b> you don't see when you read it. {read(look.hides)}
      </>,
    ],
    [
      elsewhere.length > 0,
      "connector",
      <>
        <b>{elsewhere.map((f) => f.file.replace("connector:", "")).join(", ")}</b> now{" "}
        {elsewhere.length === 1 ? "leads" : "lead"} somewhere else.
      </>,
    ],
    [
      gone.length > 0,
      "box",
      <>
        <b>{gone.join(", ")}</b> {gone.length === 1 ? "is" : "are"} not in it any more. If you take
        this, you lose {gone.length === 1 ? "it" : "them"}.
      </>,
    ],
  ];
  return facts.filter(([isSo]) => isSo).map(([, sign, said]) => ({ sign, said }));
}
