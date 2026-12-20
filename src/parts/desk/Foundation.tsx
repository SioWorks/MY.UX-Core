import { Button, type FoundationFile, type PartNotes, Pill } from "@myux/kit";
import { useCallback, useEffect, useState } from "react";
import { REFUSED } from "./words";

// THE FOUNDATION, pinned above the tree: what an AI reads before anything —
// CLAUDE.md, AGENTS.md, and every file they bring in, in the order they are
// read. Where there is none, it can be made.

/** The foundation, read again whenever anything in the home changes. Null until first read. */
export function useFoundation(notes: PartNotes): {
  files: FoundationFile[] | null;
  load: () => Promise<void>;
} {
  const [files, setFiles] = useState<FoundationFile[] | null>(null);
  const load = useCallback(async () => {
    const r = await notes.foundation();
    if (r.ok) setFiles(r.value);
  }, [notes]);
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
  shown,
  onShown,
  onOpen,
  say,
}: {
  notes: PartNotes;
  files: FoundationFile[] | null;
  load: () => Promise<void>;
  current: string | null;
  /** Whether its files are listed, or folded to its one line. */
  shown: boolean;
  onShown: () => void;
  onOpen: (path: string) => void;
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

  return (
    <section className="desk-foundation" aria-label="Foundation">
      <button
        type="button"
        className="desk-sub-row desk-always"
        aria-expanded={shown}
        onClick={onShown}
      >
        <span className="mx-label">Always read</span>
        {files.length ? (
          <Pill tone="good">{files.filter((f) => f.inside && f.there).length}</Pill>
        ) : (
          <Pill tone="now">none</Pill>
        )}
      </button>
      {!shown ? null : files.length === 0 ? (
        <Button onClick={() => void make()}>Make AGENTS.md and CLAUDE.md</Button>
      ) : (
        <ul className="desk-found">
          {files.map((f) => {
            const indent = { paddingLeft: `${10 + f.depth * 14}px` };
            const by = f.by && <small className="desk-by">brought in by {fileName(f.by)}</small>;
            return (
              <li key={f.path}>
                {f.inside && f.there && f.words !== null ? (
                  <button
                    type="button"
                    className="desk-row desk-found-row"
                    style={indent}
                    aria-label={f.path}
                    aria-current={current === f.path}
                    onClick={() => onOpen(f.path)}
                  >
                    <span className="desk-found-name">
                      <span className="desk-name">{fileName(f.path)}</span>
                      <small>{f.words} w</small>
                    </span>
                    {by}
                  </button>
                ) : (
                  <div className="desk-row desk-found-row off" style={indent}>
                    <span className="desk-found-name">
                      <span className="desk-name">{f.inside ? fileName(f.path) : f.path}</span>
                      {f.inside ? (
                        <Pill tone="needs">{f.there ? "not a note" : "not there"}</Pill>
                      ) : (
                        <small>outside the home</small>
                      )}
                    </span>
                    {by}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
