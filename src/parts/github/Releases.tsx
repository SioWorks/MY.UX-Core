import {
  type AboutGitHub,
  AI_REFUSED,
  Button,
  Field,
  GITHUB_REFUSED,
  type GitHubRefusal,
  markdown,
  markdownWords,
  type Release,
  type Releases as ReleasesOf,
  type Standing,
  useModel,
  useNewest,
  usePart,
  Writing,
} from "@myux/kit";
import { type FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { some, when } from "./words";

/** A version begun and not published yet, by the home, the repository and the draft: it waits while something else is looked at. */
const begun = new Map<string, { tag?: string; words?: string }>();

/** The versions of a repository: the next one, to be published, and those before it. */
export function Releases({
  name,
  on,
  about,
  standing,
  onNews,
}: {
  name: string;
  /** "owner/name", on GitHub. */
  on: string;
  about: AboutGitHub | null;
  standing: Standing | null;
  /** Something is another on GitHub now. */
  onNews: () => void;
}) {
  const { github: asked } = usePart();
  const newest = useNewest();
  const [now, setNow] = useState<ReleasesOf | null>(null);
  const [no, setNo] = useState<GitHubRefusal | null>(null);
  const [chosen, setChosen] = useState<number | "next" | null>(null);
  const [done, setDone] = useState<{ tag: string; draft: boolean } | null>(null);
  const read = useCallback(async () => {
    if (!asked) return;
    const r = await newest(() => asked.releases(name));
    if (!r) return;
    if (r.ok) setNow(r.value);
    setNo(r.ok ? null : r.reason);
  }, [asked, name, newest]);
  // when it is opened, and when the way tells of another last one, or something was pushed
  const last = about?.releases[0]?.name;
  const toPush = standing?.toPush;
  useEffect(() => {
    void last;
    void toPush;
    void read();
  }, [read, last, toPush]);
  if (!asked) return null;

  // with nothing new since the last one there is nothing a next one would be
  const next = now?.mayPublish && now.upTo && now.count !== 0 ? now : null;
  const at = now?.all.find((r) => r.id === chosen);
  const isNext = next !== null && !at;
  const shown = at ?? (isNext ? null : (now?.all[0] ?? null));
  const out = async (tag: string, draft: boolean) => {
    setDone({ tag, draft });
    setChosen(null);
    onNews();
    await read();
  };
  return (
    <>
      {done && (
        <div className="github-done" role="status">
          <span className="github-done-said">
            {done.draft
              ? `${done.tag} lies ready as a draft. Only those who run ${on} see it.`
              : `${done.tag} is published.`}
          </span>
          <Button onClick={() => setDone(null)}>Done</Button>
        </div>
      )}
      {no && (
        <p className="github-no" role="status">
          {GITHUB_REFUSED[no]}
        </p>
      )}
      {now && (next || now.all.length > 0) && (
        <div className="github-history github-requests">
          <section aria-label="Versions">
            <ul className="github-into github-past" aria-label="The versions">
              {next && (
                <Row
                  title="The next version"
                  note={
                    next.count === null
                      ? `after ${next.after}`
                      : `${some(next.count, "commit", "commits")}${next.after ? ` since ${next.after}` : ""}`
                  }
                  on={isNext}
                  onChoose={() => setChosen("next")}
                />
              )}
              {now.all.map((r) => (
                <Row
                  key={r.id}
                  title={r.name}
                  note={`${r.draft ? "a draft, " : r.early ? "a first look, " : ""}${when(r.when)}`}
                  on={r.id === shown?.id}
                  onChoose={() => setChosen(r.id)}
                />
              ))}
              {now.more > 0 && (
                <li className="github-rest">and {now.more.toLocaleString()} more on GitHub</li>
              )}
            </ul>
          </section>
          {isNext || (shown?.draft && next) ? (
            <Next
              key={shown?.id ?? "next"}
              name={name}
              on={on}
              now={now}
              draft={shown}
              isPrivate={about?.isPrivate ?? null}
              waits={standing?.toPush ?? 0}
              onOut={(tag, draft) => void out(tag, draft)}
            />
          ) : (
            shown && <One key={shown.id} name={name} release={shown} />
          )}
        </div>
      )}
    </>
  );
}

function Row({
  title,
  note,
  on,
  onChoose,
}: {
  title: string;
  note: string;
  on: boolean;
  onChoose: () => void;
}) {
  return (
    <li className="github-request" data-chosen={on ? "" : undefined}>
      <button
        type="button"
        className="github-title-of"
        aria-pressed={on}
        title={title}
        onClick={onChoose}
      >
        <b>{title}</b>
        <small>{note}</small>
      </button>
    </li>
  );
}

/** One that is out: when it was published, and what was new in it. */
function One({ name, release }: { name: string; release: Release }) {
  const { github: asked } = usePart();
  const words = useMemo(() => {
    const said = markdownWords(release.words).trim();
    return said ? markdown(said) : null;
  }, [release.words]);
  return (
    <section className="github-did" aria-label={release.name}>
      <header>
        <div>
          <b className="github-first">{release.name}</b>
          <small>
            {release.draft
              ? "a draft of "
              : release.early
                ? "a first look, published "
                : "published "}
            {when(release.when)}
            {release.name !== release.tag && `, ${release.tag}`}
          </small>
        </div>
        <div className="github-asks">
          <Button onClick={() => void asked?.showRelease(name, release.id)}>
            Open this version
          </Button>
        </div>
      </header>
      {words && (
        // biome-ignore lint/a11y/noNoninteractiveTabindex: it scrolls, with the keys too
        <div className="mx-md github-its-words long" tabIndex={0}>
          {words}
        </div>
      )}
    </section>
  );
}

/** The next one, or a draft: its number, what is new in it, what it is made of; published by one press. */
function Next({
  name,
  on,
  now,
  draft,
  isPrivate,
  waits,
  onOut,
}: {
  name: string;
  on: string;
  now: ReleasesOf;
  draft: Release | null;
  /** Null, where it is not known. */
  isPrivate: boolean | null;
  /** So many commits are here and not on GitHub: they would not be in it. */
  waits: number;
  onOut: (tag: string, draft: boolean) => void;
}) {
  const { github: asked, ai, home } = usePart();
  const model = useModel("commit");
  const key = `${home.key} ${name} ${draft?.id ?? "next"}`;
  const [tag, setTag] = useState(begun.get(key)?.tag ?? draft?.tag ?? now.next);
  const [words, setWords] = useState(begun.get(key)?.words ?? draft?.words ?? "");
  const [busy, setBusy] = useState<"out" | "draft" | "writing" | null>(null);
  const [no, setNo] = useState<string | null>(null);
  if (!asked) return null;
  const say = (change: { tag?: string; words?: string }) => {
    begun.set(key, { ...begun.get(key), ...change });
    if (change.tag !== undefined) setTag(change.tag);
    if (change.words !== undefined) setWords(change.words);
    setNo(null);
  };
  const publish = async (asDraft: boolean) => {
    setBusy(asDraft ? "draft" : "out");
    setNo(null);
    const r = await asked.publish(name, { id: draft?.id ?? null, tag, words, draft: asDraft });
    setBusy(null);
    if (!r.ok) return setNo(GITHUB_REFUSED[r.reason]);
    begun.delete(key);
    onOut(tag.trim(), asDraft);
  };
  const write = async () => {
    if (!ai) return;
    if (!model) return ai.setUp();
    setBusy("writing");
    setNo(null);
    const r = await ai.release(name);
    setBusy(null);
    if (r.ok) say({ words: r.value.text });
    else setNo(AI_REFUSED[r.why](r.ai ?? model.aiName));
  };
  const more = (now.count ?? 0) - now.commits.length;
  const it = tag.trim();
  return (
    <form
      className="github-did github-next"
      aria-label={draft ? `The draft ${draft.name}` : "The next version"}
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        if (it && busy === null) void publish(false);
      }}
    >
      <header>
        <div className="github-its-number">
          {draft ? "A draft" : "The next version"}
          {now.after && `, after ${now.after}`}
          <Field
            aria-label="Its number"
            placeholder="Its number"
            value={tag}
            readOnly={busy !== null}
            onChange={(e) => say({ tag: e.target.value })}
          />
        </div>
        <div className="github-asks">
          <Button main type="submit" disabled={busy !== null || !it}>
            {busy === "out" ? "Publishing" : `Publish ${it}`}
          </Button>
          <Button disabled={busy !== null || !it} onClick={() => void publish(true)}>
            {busy === "draft" ? "Keeping" : draft ? "Keep it so" : "Keep it as a draft"}
          </Button>
          <Button
            disabled={busy !== null || now.commits.length === 0}
            title={
              model
                ? `Sends the words of these commits to ${model.aiName}, ${model.name}`
                : "Needs a key for an AI"
            }
            onClick={() => void write()}
          >
            {busy === "writing" ? "Writing" : "Write it for me"}
          </Button>
        </div>
      </header>
      <p className="github-then">
        {isPrivate === false
          ? "Published, everybody can see it and get it."
          : `Published, everybody who may see ${on} can see it and get it.`}{" "}
        It is made of what stands on GitHub now
        {now.upTo && (
          <>
            , up to <q>{now.upTo.words}</q>
          </>
        )}
        .
        {waits > 0 && (
          <b>
            {" "}
            {some(waits, "commit is", "commits are")} here and not pushed, and would not be in it.
          </b>
        )}
      </p>
      {no && <p role="status">{no}</p>}
      <div className="github-two">
        <section aria-label="What came since">
          <h3>What came since</h3>
          <ul className="github-commits github-into" aria-label="Commits since">
            {now.commits.map((c, i) => (
              <li key={i} className="github-commit">
                <span title={c.words}>{c.words}</span>
              </li>
            ))}
            {more > 0 && <li className="github-rest">and {more.toLocaleString()} more</li>}
          </ul>
        </section>
        <section aria-label="What is new in it">
          <h3>What is new in it</h3>
          <Writing
            name={`version:${key}`}
            label="What is new in it, in your words"
            placeholder="What is new in it, in your words"
            value={words}
            readOnly={busy !== null}
            onChange={(next) => say({ words: next })}
          />
        </section>
      </div>
    </form>
  );
}
