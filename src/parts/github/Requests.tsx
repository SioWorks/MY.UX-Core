import {
  type AboutGitHub,
  Button,
  GITHUB_REFUSED,
  type GitHubRefusal,
  type GitHubResult,
  markdown,
  markdownWords,
  Pill,
  type Proposal,
  type Proposals,
  type Standing,
  useNewest,
  usePart,
} from "@myux/kit";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Files, Lines } from "./Look";
import { Newest } from "./Newest";
import { checksInShort, shownAfter, some, when } from "./words";

/** What was told holds so long; and while GitHub still works something out it is asked every few seconds, so many times. */
const HOLDS_MS = 60_000;
const SOON_MS = 3000;
const SOON_TIMES = 6;

const HOLDS: Record<NonNullable<Proposal["holds"]>, string> = {
  draft: GITHUB_REFUSED.draft,
  conflict: GITHUB_REFUSED["not-fitting"],
  rules: GITHUB_REFUSED.rules,
  unknown: "GitHub is still working out whether it fits.",
};

const TONE = { passed: "good", failed: "needs", running: "now" } as const;

/** What an AI or a person proposes for a repository: each with its words, its files and their lines; taken in, or turned down. */
export function Requests({
  name,
  on,
  about,
  round,
  onStanding,
  onNews,
  onNone,
}: {
  name: string;
  /** "owner/name", on GitHub. */
  on: string;
  about: AboutGitHub | null;
  round: number;
  onStanding: (standing: GitHubResult<Standing>) => void;
  /** Something is another on GitHub now. */
  onNews: () => void;
  /** Nothing is proposed, and nothing was done here that is still to be said. */
  onNone: () => void;
}) {
  const { github: asked } = usePart();
  const newest = useNewest();
  const [now, setNow] = useState<Proposals | null>(null);
  const [no, setNo] = useState<GitHubRefusal | null>(null);
  const [chosen, setChosen] = useState<number | null>(null);
  const [busy, setBusy] = useState<"in" | "down" | null>(null);
  const [done, setDone] = useState<{ what: "in" | "down"; it: Proposal } | null>(null);
  const read = useRef({ at: 0, times: 0 });
  /**
   * Asks what is proposed now; `together` is said together with the answer, so that nothing moves
   * under the hand after it. Where a newer question overtakes this one, together with that one's.
   */
  const waits = useRef<(() => void)[]>([]);
  const look = useCallback(
    async (together?: () => void) => {
      if (!asked) return;
      if (together) waits.current.push(together);
      read.current.at = Date.now();
      const r = await newest(() => asked.proposals(name));
      if (!r) return;
      if (r.ok) setNow(r.value);
      else setNo(r.reason);
      for (const say of waits.current.splice(0)) say();
    },
    [asked, name, newest],
  );

  // when it is opened, when the way counts another number of them, and now and then
  const count = about?.requests;
  useEffect(() => {
    void count;
    void look();
  }, [look, count]);
  useEffect(() => {
    void round;
    if (Date.now() - read.current.at > HOLDS_MS) void look();
  }, [look, round]);
  const unsure = now?.all.some((p) => p.holds === "unknown") ?? false;
  useEffect(() => {
    if (!now || !unsure || read.current.times >= SOON_TIMES) return;
    const timer = setTimeout(() => {
      read.current.times++;
      void look();
    }, SOON_MS);
    return () => clearTimeout(timer);
  }, [now, unsure, look]);
  const none = now?.all.length === 0 && done === null && busy === null;
  useEffect(() => {
    if (none) onNone();
  }, [none, onNone]);
  if (!asked) return null;

  const at = now?.all.find((p) => p.number === chosen) ?? now?.all[0];
  /** Done on GitHub it is said over the others, and the way hears of it. */
  const act = async (
    what: "in" | "down",
    work: () => Promise<GitHubResult<unknown>>,
    said: { what: "in" | "down"; it: Proposal } | null,
  ) => {
    setBusy(what);
    setNo(null);
    const r = await work();
    const over = () => {
      if (r.ok) setDone(said);
      else setNo(r.reason);
      setBusy(null);
    };
    if (r.ok) onNews();
    if (r.ok || r.reason === "went-on") void look(over);
    else over();
  };
  const takeIn = (it: Proposal) =>
    act(
      "in",
      async () => {
        const r = await asked.takeIn(name, it.number);
        if (r.ok) onStanding(r);
        return r;
      },
      { what: "in", it },
    );
  const turnDown = (it: Proposal, back: boolean) =>
    act("down", () => asked.turnDown(name, it.number, back), back ? null : { what: "down", it });
  return (
    <>
      {done && (
        <div className="github-done" role="status">
          <span className="github-done-said">
            {done.what === "in"
              ? `“${done.it.title}” is part of ${on} now. Get the newest to have it here too.`
              : `“${done.it.title}” is turned down. GitHub keeps it.`}
          </span>
          {done.what === "in" ? (
            <Newest name={name} main onStanding={onStanding} onNo={setNo} />
          ) : (
            <Button disabled={busy !== null} onClick={() => void turnDown(done.it, true)}>
              Take that back
            </Button>
          )}
          <Button onClick={() => setDone(null)}>Done</Button>
        </div>
      )}
      {no && (
        <p className="github-no" role="status">
          {GITHUB_REFUSED[no]}
        </p>
      )}
      {now && at && (
        <div className="github-history github-requests">
          <section aria-label="Requests">
            <ul className="github-into github-past" aria-label="What is proposed">
              {now.all.map((p) => (
                <li
                  key={p.number}
                  className="github-request"
                  data-chosen={p.number === at.number ? "" : undefined}
                >
                  <button
                    type="button"
                    className="github-title-of"
                    aria-pressed={p.number === at.number}
                    title={p.title}
                    onClick={() => setChosen(p.number)}
                  >
                    <b>{p.title}</b>
                    <small>
                      {whose(p)}, {when(p.when)}
                    </small>
                  </button>
                </li>
              ))}
              {now.more > 0 && (
                <li className="github-rest">and {now.more.toLocaleString()} more on GitHub</li>
              )}
            </ul>
          </section>
          <One
            // something added to it is another thing to look at
            key={`${at.number} ${at.upTo}`}
            name={name}
            on={on}
            proposal={at}
            about={about}
            busy={busy}
            onTakeIn={() => void takeIn(at)}
            onTurnDown={() => void turnDown(at, false)}
          />
        </div>
      )}
    </>
  );
}

const whose = ({ who }: Proposal) =>
  who === "me" ? "from you" : who ? `from ${who}` : "from somebody who is not there any more";

/** One of them: what it says, what taking it in does, its files and their lines. */
function One({
  name,
  on,
  proposal,
  about,
  busy,
  onTakeIn,
  onTurnDown,
}: {
  name: string;
  on: string;
  proposal: Proposal;
  about: AboutGitHub | null;
  /** One is being taken in, or turned down. */
  busy: "in" | "down" | null;
  onTakeIn: () => void;
  onTurnDown: () => void;
}) {
  const { github: asked } = usePart();
  const { number, title, files, count, lines, checks, holds, branch, mayTake, mayTurnDown } =
    proposal;
  const [file, setFile] = useState(files[0]?.path ?? null);
  const said = useMemo(() => {
    const words = markdownWords(proposal.words).trim();
    return words ? markdown(words) : null;
  }, [proposal.words]);
  const live = shownAfter({ first: branch === null, count: 1 }, about, null);
  const more = count - files.length;
  return (
    <section className="github-did" aria-label={title}>
      <header>
        <div>
          <b className="github-first">{title}</b>
          <small>
            {whose(proposal)}, {when(proposal.when)}, {some(proposal.commits, "commit", "commits")},{" "}
            {some(count, "file", "files")}, {some(lines.new, "line", "lines")} new,{" "}
            {lines.gone.toLocaleString()} gone
          </small>
          {checks && <Pill tone={TONE[checks.state]}>{checksInShort(checks)}</Pill>}
        </div>
        <div className="github-asks">
          {mayTake && (
            <Button main disabled={busy !== null || holds !== null} onClick={onTakeIn}>
              {busy === "in" ? "Taking it in" : "Take it in"}
            </Button>
          )}
          {mayTurnDown && (
            <Button disabled={busy !== null} onClick={onTurnDown}>
              {busy === "down" ? "Turning it down" : "Turn it down"}
            </Button>
          )}
          <Button onClick={() => void asked?.showProposal(name, number)}>Open this request</Button>
        </div>
      </header>
      {mayTake && (
        <p className="github-then" data-holds={holds ?? undefined}>
          {holds
            ? HOLDS[holds]
            : `Taken in, it becomes part of ${on}${branch ? `, on the branch ${branch}` : ""}.${live ? ` ${live.words}` : ""}`}
        </p>
      )}
      {said && (
        // biome-ignore lint/a11y/noNoninteractiveTabindex: it scrolls, with the keys too
        <div className="mx-md github-its-words" tabIndex={0}>
          {said}
        </div>
      )}
      {files.length > 0 && (
        <div className="github-two">
          <div>
            <Files label="What it changes" files={files} chosen={file} onChoose={setFile} />
            {more > 0 && <p className="github-rest">and {more.toLocaleString()} more on GitHub</p>}
          </div>
          <Lines name={name} proposed={number} file={files.find((f) => f.path === file) ?? null} />
        </div>
      )}
    </section>
  );
}
