import {
  Button,
  type Commit,
  GITHUB_REFUSED,
  type GitHubRefusal,
  type InCommit,
  type Standing,
  type TakenBack,
  useNewest,
  usePart,
} from "@myux/kit";
import { useCallback, useEffect, useState } from "react";
import { Files, Lines } from "./Look";
import { some, when } from "./words";

/** The history of a repository: its commits, the last one first; of the one chosen all its words, its files, their lines. */
export function History({
  name,
  standing,
  onTakenBack,
}: {
  name: string;
  /** How it stands: a commit made, pushed or got meanwhile is a reason to read it anew, whoever did it. */
  standing: Standing | null;
  onTakenBack: (taken: TakenBack) => void;
}) {
  const { github: asked } = usePart();
  const newest = useNewest();
  const [from, setFrom] = useState<string>();
  const [commits, setCommits] = useState<Commit[] | null>(null);
  const [more, setMore] = useState(false);
  const [chosen, setChosen] = useState<string | null>(null);
  const [no, setNo] = useState<GitHubRefusal | null>(null);
  const last = standing?.last;
  const toPush = standing?.toPush;
  const fresh = standing?.there && !standing.there.why ? standing.there.fresh : null;

  const read = useCallback(
    async (start?: string, after = 0) => {
      if (!asked) return;
      const r = await newest(() => asked.history(name, start, after));
      if (!r) return;
      if (!r.ok) return setNo(r.reason);
      const page = r.value;
      setNo(null);
      setFrom(page.from);
      setMore(page.more);
      setCommits((had) => (after ? [...(had ?? []), ...page.commits] : page.commits));
      // one that is not there any more is chosen no more
      if (!after)
        setChosen((was) =>
          page.commits.some((c) => c.id === was) ? was : (page.commits[0]?.id ?? null),
        );
    },
    [asked, name, newest],
  );
  useEffect(() => {
    // made and pushed at once, nothing waits before it and nothing after: only the last one is another
    void last;
    void toPush;
    void fresh;
    void read();
  }, [read, last, toPush, fresh]);
  if (!asked) return null;

  const takeBack = async (id: string) => {
    const r = await asked.takeBack(name, id);
    if (r.ok) onTakenBack(r.value);
    else setNo(r.reason);
  };
  const [newestOne] = commits ?? [];
  const at = commits?.find((c) => c.id === chosen);
  return (
    <div className="github-history">
      <section aria-label="Commits">
        <ul className="github-commits github-into github-past" aria-label="History">
          {commits?.map((c) => (
            <li
              key={c.id}
              className="github-commit"
              data-waits={c.waits ? "" : undefined}
              data-chosen={c.id === chosen ? "" : undefined}
            >
              <button
                type="button"
                className="github-path-of"
                title={c.words}
                aria-pressed={c.id === chosen}
                onClick={() => setChosen(c.id)}
              >
                {c.words}
              </button>
              <time dateTime={c.when}>{when(c.when)}</time>
            </li>
          ))}
        </ul>
        {more && (
          <div className="github-do">
            <Button onClick={() => void read(from, commits?.length)}>Earlier commits</Button>
          </div>
        )}
        {no && <p role="status">{GITHUB_REFUSED[no]}</p>}
      </section>
      {at && (
        <Chosen
          key={at.id}
          name={name}
          commit={at}
          onTakeBack={at.id === newestOne?.id && at.waits ? () => void takeBack(at.id) : undefined}
        />
      )}
    </div>
  );
}

/** One commit: its words, whose it is, what it did. */
function Chosen({
  name,
  commit,
  onTakeBack,
}: {
  name: string;
  commit: Commit;
  /** Given for the last one, while GitHub does not have it. */
  onTakeBack?: () => void;
}) {
  const { github: asked } = usePart();
  const [inside, setInside] = useState<InCommit | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  useEffect(() => {
    let gone = false;
    void asked?.inCommit(name, commit.id).then((r) => {
      if (gone || !r.ok) return;
      setInside(r.value);
      setChosen(r.value.files[0]?.path ?? null);
    });
    return () => {
      gone = true;
    };
  }, [asked, name, commit.id]);
  const [first = commit.words, ...rest] = inside?.words.split("\n") ?? [];
  const body = rest.join("\n").trim();
  return (
    <section className="github-did" aria-label={commit.words}>
      <header>
        <div>
          <b className="github-first">{first}</b>
          {body && <p className="github-more">{body}</p>}
          <small>
            {commit.who}, {when(commit.when)}
            {inside && `, ${some(inside.files.length, "file", "files")}`}
            {commit.waits && ", not pushed yet"}
          </small>
        </div>
        {onTakeBack && (
          <Button
            title="Its files are waiting again as before, and its message is ready to use again"
            onClick={onTakeBack}
          >
            Undo this commit
          </Button>
        )}
      </header>
      {inside && inside.files.length > 0 && (
        <div className="github-two">
          <Files
            label="What it changed"
            files={inside.files}
            chosen={chosen}
            onChoose={setChosen}
          />
          <Lines
            name={name}
            commit={commit.id}
            file={inside.files.find((f) => f.path === chosen) ?? null}
          />
        </div>
      )}
    </section>
  );
}
