import {
  Button,
  type FoundationFile,
  type PartNotes,
  REFUSED,
  useColoured,
  useNewest,
  type Written,
} from "@myux/kit";
import { type CSSProperties, useCallback, useEffect, useState } from "react";
import { WroteMark, wroteWords } from "./Wrote";

// THE FOUNDATION: what an AI reads before anything — CLAUDE.md, AGENTS.md, and every file they
// bring in. It belongs to the home and to no brain, so it stands above them in a frame of its
// own, in the ring's green, beside the ring that stands for it on the spine: numbered in the
// order an AI reads it, a line from each file to those it brings in, and how many words that
// is at the start of every session. Where there is none, it can be made.

/** The foundation, read again whenever anything in the home changes. Null until first read. */
export function useFoundation(notes: PartNotes): {
  files: FoundationFile[] | null;
  load: () => Promise<void>;
} {
  const [files, setFiles] = useState<FoundationFile[] | null>(null);
  const newest = useNewest();
  const load = useCallback(async () => {
    const r = await newest(() => notes.foundation());
    if (r?.ok) setFiles(r.value);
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
  return { files, load };
}

const fileName = (path: string) => path.slice(path.lastIndexOf("/") + 1);

export function Foundation({
  notes,
  files,
  load,
  current,
  written,
  shown,
  onShown,
  onOpen,
  onForget,
  say,
}: {
  notes: PartNotes;
  files: FoundationFile[] | null;
  load: () => Promise<void>;
  current: string | null;
  /** What MY.UX wrote by itself and is not accepted yet, by file. */
  written: ReadonlyMap<string, Written>;
  /** Whether its files are listed, or folded to its one line. */
  shown: boolean;
  onShown: () => void;
  onOpen: (path: string) => void;
  /** Takes the line that asks for a file that is not there out of the file that holds it. */
  onForget: (file: FoundationFile) => void;
  say: (text: string) => void;
}) {
  if (files === null) return null;

  async function make() {
    const r = await notes.makeFoundation();
    if (!r.ok) {
      say(REFUSED[r.reason]);
      return;
    }
    await load();
    onOpen("AGENTS.md");
  }

  const there = files.filter((f) => f.inside && f.there);
  const words = there.reduce((n, f) => n + (f.words ?? 0), 0);
  return (
    <section className="desk-foundation" aria-label="Foundation">
      <button
        type="button"
        className="desk-always"
        aria-expanded={shown}
        title="An AI reads these at the start of every session, in this order"
        onClick={onShown}
      >
        <span className="desk-always-name">Always read</span>
        <span className="desk-always-sum">
          {there.length
            ? `${there.length} ${there.length === 1 ? "file" : "files"} · ${words} words`
            : "none"}
        </span>
      </button>
      {!shown ? null : files.length === 0 ? (
        <Button onClick={() => void make()}>Make AGENTS.md and CLAUDE.md</Button>
      ) : (
        <ol className="desk-found">
          {files.map((f, i) => (
            <Read
              key={f.path}
              file={f}
              // its place among those that are read; what is not there, or out of sight, has none
              n={there.includes(f) ? there.indexOf(f) + 1 : null}
              // how many rows up the file that brings it in stands
              up={f.by === null ? 0 : i - files.findIndex((g) => g.path === f.by)}
              current={current === f.path}
              wrote={written.get(f.path)}
              onOpen={onOpen}
              onForget={onForget}
            />
          ))}
        </ol>
      )}
    </section>
  );
}

/** One file of the foundation: its place in the order, a line from the file that brings it in, its name, its words. */
function Read({
  file: f,
  n,
  up,
  current,
  wrote,
  onOpen,
  onForget,
}: {
  file: FoundationFile;
  n: number | null;
  up: number;
  current: boolean;
  wrote: Written | undefined;
  onOpen: (path: string) => void;
  onForget: (file: FoundationFile) => void;
}) {
  const coloured = useColoured();
  const by = f.by && `pulled in by ${fileName(f.by)}`;
  const opens = f.inside && f.there && f.words !== null;
  const inner = (
    <>
      <span className={n === null ? "desk-found-n none" : "desk-found-n"}>{n}</span>
      <span className="desk-name">{f.inside ? fileName(f.path) : f.path}</span>
      {wrote && <WroteMark file={wrote} />}
      {!f.inside ? (
        <small className="desk-found-words">outside the home</small>
      ) : opens ? (
        <small className="desk-found-words">{f.words}</small>
      ) : (
        <small className="desk-found-words needs">{f.there ? "not a note" : "missing"}</small>
      )}
      {by && <span className="mx-quiet">{by}</span>}
    </>
  );
  return (
    <li style={{ "--depth": f.depth, "--up": up } as CSSProperties} data-in={up > 0 || undefined}>
      {opens ? (
        <button
          type="button"
          className="desk-found-row"
          {...coloured(f.path, current)}
          aria-label={f.path}
          aria-current={current}
          title={[f.path, by, wrote && wroteWords(wrote)].filter(Boolean).join(" — ")}
          onClick={() => onOpen(f.path)}
        >
          {inner}
        </button>
      ) : (
        <div className="desk-found-row off" title={by ? `${f.path} — ${by}` : f.path}>
          {inner}
          {f.inside && !f.there && f.by && (
            <button
              type="button"
              className="desk-found-forget"
              aria-label={`Remove ${fileName(f.path)} from ${fileName(f.by)}`}
              title={`Remove its line from ${fileName(f.by)}`}
              onClick={() => onForget(f)}
            >
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M7 7l10 10M17 7L7 17"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          )}
        </div>
      )}
    </li>
  );
}
