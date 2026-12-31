import {
  AI_REFUSED,
  Button,
  GITHUB_REFUSED,
  type GitHubRefusal,
  type Held,
  type Standing,
  type ToCommit,
  useModel,
  usePart,
  Writing,
} from "@myux/kit";
import { useEffect, useRef, useState } from "react";
import { HeldBack } from "./Held";
import { Files, Lines, Undo } from "./Look";
import { some } from "./words";

/** Words begun for a commit, by the home and the repository: they wait while its tray is shut. */
const begun = new Map<string, string>();
const draftOf = (home: string, name: string) => `${home} ${name}`;

/** Words for the next commit, laid ready: those of one taken back. What was begun already stays. */
export function layReady(home: string, name: string, words: string): void {
  const draft = draftOf(home, name);
  if (!begun.get(draft)?.trim()) begun.set(draft, words);
}

/** The commit, opened from the stop at home: what goes into it, and what it is, in the person's words. */
export function Commit({
  name,
  standing,
  round,
  onDone,
  onStanding,
  onClose,
}: {
  name: string;
  standing: Standing | null;
  /** Looked at again at every round, for someone may be at work in it. */
  round: number;
  onDone: (standing: Standing) => void;
  /** Told how it stands after a file was undone. */
  onStanding: (standing: Standing) => void;
  onClose: () => void;
}) {
  const { github: asked, ai, home } = usePart();
  const model = useModel("commit");
  const draft = draftOf(home.key, name);
  const [waits, setWaits] = useState<ToCommit | null>(null);
  // what stood here when the tray opened is ticked; what comes later is seen, and waits for a hand
  const [on, setOn] = useState<ReadonlySet<string> | null>(null);
  const [words, setWords] = useState(begun.get(draft) ?? "");
  const [busy, setBusy] = useState<"committing" | "writing" | null>(null);
  const [held, setHeld] = useState<Held | null>(null);
  const [no, setNo] = useState<string | null>(null);
  /** Why it could not be looked at. */
  const [unseen, setUnseen] = useState<GitHubRefusal | null>(null);
  /** The file looked into; the first one, until another is chosen. */
  const [looked, setLooked] = useState<string | null>(null);
  const here = useRef(true);

  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);
  // a round, or files changed, is a reason to look again
  useEffect(() => {
    let gone = false;
    void asked?.changes(name).then((r) => {
      if (gone) return;
      setUnseen(r.ok ? null : r.reason);
      if (!r.ok) return;
      setWaits(r.value);
      setOn((was) => was ?? new Set(r.value.files.flatMap((f) => (f.itsOwn ? [] : [f.path]))));
    });
    return () => {
      gone = true;
    };
  }, [asked, name, round, standing]);
  if (!asked) return null;

  const say = (next: string) => {
    setWords(next);
    begun.set(draft, next);
  };
  const files = waits?.files.filter((f) => !f.itsOwn) ?? [];
  const into = files.filter((f) => on?.has(f.path)).map((f) => f.path);
  const tick = (paths: string[], to: boolean) => {
    const next = new Set(on);
    for (const path of paths) next[to ? "add" : "delete"](path);
    setOn(next);
    setHeld(null);
    setNo(null);
  };

  const at = files.find((f) => f.path === looked) ?? files[0] ?? null;
  const undo = async (path: string) => {
    setNo(null);
    const r = await asked.undo(name, path);
    if (!here.current) return;
    if (r.ok) onStanding(r.value);
    else refused(r.reason);
  };
  const refused = (why: GitHubRefusal) => setNo(GITHUB_REFUSED[why]);
  const commit = async (seen?: string) => {
    setBusy("committing");
    setNo(null);
    setHeld(null);
    const r = await asked.commit(name, into, words, seen);
    if (r.ok && !r.value.held) begun.delete(draft);
    if (!here.current) return;
    setBusy(null);
    if (!r.ok) return refused(r.reason);
    if (r.value.held) setHeld(r.value.held);
    else onDone(r.value.standing);
  };
  /** Git is told whose commits these are, as GitHub knows the person; then the commit goes on. */
  const nameMe = async () => {
    const r = await asked.nameMe();
    if (!here.current) return;
    if (r.ok) await commit();
    else refused(r.reason);
  };
  const write = async () => {
    if (!ai) return;
    if (!model) return ai.setUp();
    setBusy("writing");
    setNo(null);
    const r = await ai.describe(name, into);
    if (!here.current) return;
    setBusy(null);
    if (r.ok) say(r.value.text);
    else setNo(AI_REFUSED[r.why](r.ai ?? model.aiName));
  };

  const said = no ?? (unseen && GITHUB_REFUSED[unseen]);
  return (
    <form
      className="github-tray whole"
      aria-label="Commit"
      onSubmit={(e) => {
        e.preventDefault();
        void commit();
      }}
    >
      <div className="github-two">
        <section aria-label="What goes into it">
          <h3>
            What goes into it{" "}
            {files.length > 1 && (
              <label className="github-all">
                all
                <input
                  type="checkbox"
                  aria-label="All of them"
                  checked={into.length === files.length}
                  onChange={(e) =>
                    tick(
                      files.map((f) => f.path),
                      e.target.checked,
                    )
                  }
                />
              </label>
            )}
          </h3>
          <Files
            label="Files waiting"
            files={waits?.files ?? []}
            chosen={at?.path ?? null}
            onChoose={setLooked}
            ticks={{ on: on ?? new Set(), set: (path, to) => tick([path], to) }}
          />
        </section>
        <Lines
          name={name}
          file={at}
          round={waits}
          head={at && <Undo key={at.path} file={at} onUndo={() => undo(at.path)} />}
        />
      </div>
      <section className="github-foot">
        <Writing
          name={`commit:${draft}`}
          autoFocus
          label="What you did, in a sentence"
          placeholder="What you did, in a sentence"
          rows={1}
          value={words}
          readOnly={busy !== null}
          onChange={say}
        />
        {held ? (
          <HeldBack
            held={held}
            said="Once something is on GitHub, it's out for good, even if you remove it later."
            out={{
              words: "Leave these files out",
              go: () =>
                tick(
                  held.finds.map((f) => f.path),
                  false,
                ),
            }}
            through={{ words: "It's not a key, commit it", go: () => void commit(held.mark) }}
          />
        ) : (
          <div className="github-do">
            <Button main type="submit" disabled={busy !== null || !into.length || !words.trim()}>
              {busy === "committing"
                ? "Committing"
                : `Commit ${some(into.length, "file", "files")}`}
            </Button>
            <Button
              disabled={busy !== null || !into.length}
              title={
                model
                  ? `Sends what these files change to ${model.aiName}, ${model.name}`
                  : "Needs a key for an AI"
              }
              onClick={() => void write()}
            >
              {busy === "writing" ? "Writing" : "Write it for me"}
            </Button>
            <Button onClick={onClose}>Not now</Button>
          </div>
        )}
        {said && (
          <p role="status">
            {said}
            {no === GITHUB_REFUSED.who && (
              <Button className="github-quiet" onClick={() => void nameMe()}>
                Use my name from GitHub
              </Button>
            )}
          </p>
        )}
        {waits?.checks && (
          <p className="github-aside">
            This repository has its own checks for commits. MY.UX doesn't run them.
          </p>
        )}
      </section>
    </form>
  );
}
