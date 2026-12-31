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
  unknown: "GitHub is still checking whether it fits.",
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
  /** The one being read. It stays, whatever comes before it: a newer one put in its place would be under the hand that accepts. */
  const [chosen, setChosen] = useState<number | null>(null);
  /** The one dealt with here last: the next takes its place. */
  const dealt = useRef<number | null>(null);
  /** What of the one being read was there when it was opened: only that is accepted. */
  const seen = useRef<{ number: number; upTo: string } | null>(null);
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
      if (r.ok) {
        const { all } = r.value;
        setNow(r.value);
        setChosen((was) => {
          const stays = was !== null && was !== dealt.current;
          return stays || all.some((p) => p.number === was) ? was : (all[0]?.number ?? null);
        });
      } else setNo(r.reason);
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

  const at = now?.all.find((p) => p.number === chosen);
  if (at && seen.current?.number !== at.number) seen.current = { number: at.number, upTo: at.upTo };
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
      // refused and looked at anew, it is what stands there now that is seen
      if (!r.ok) seen.current = null;
      setBusy(null);
    };
    if (r.ok) {
      dealt.current = said?.it.number ?? null;
      onNews();
    }
    if (r.ok || r.reason === "went-on") void look(over);
    else over();
  };
  const takeIn = (it: Proposal) =>
    act(
      "in",
      async () => {
        const r = await asked.takeIn(name, it.number, seen.current?.upTo ?? it.upTo);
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
              ? `“${done.it.title}” is part of ${on} now. Get the latest to have it here too.`
              : `You turned down “${done.it.title}”. It stays on GitHub.`}
          </span>
          {done.what === "in" ? (
            <Newest name={name} main onStanding={onStanding} onNo={setNo} />
          ) : (
            <Button disabled={busy !== null} onClick={() => void turnDown(done.it, true)}>
              Undo that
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
      {now && now.all.length > 0 && (
        <div className="github-history github-requests">
          <section aria-label="Pull requests">
            <ul className="github-into github-past" aria-label="Open pull requests">
              {now.all.map((p) => (
                <li
                  key={p.number}
                  className="github-request"
                  data-chosen={p.number === chosen ? "" : undefined}
                >
                  <button
                    type="button"
                    className="github-title-of"
                    aria-pressed={p.number === chosen}
                    title={p.title}
                    onClick={() => {
                      seen.current = null;
                      setChosen(p.number);
                    }}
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
          {at ? (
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
          ) : (
            <section className="github-did" aria-label="Not on this list any more">
              <p role="status">
                The pull request you were reading isn't on this list any more. Somebody accepted it
                or turned it down on GitHub, or newer ones took its place.
              </p>
            </section>
          )}
        </div>
      )}
    </>
  );
}

const whose = ({ who }: Proposal) =>
  who === "me" ? "from you" : who ? `from ${who}` : "from a deleted account";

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
            {some(count, "file", "files")}, {some(lines.new, "line", "lines")} added,{" "}
            {lines.gone.toLocaleString()} deleted
          </small>
          {checks && <Pill tone={TONE[checks.state]}>{checksInShort(checks)}</Pill>}
        </div>
        <div className="github-asks">
          {mayTake && (
            <Button main disabled={busy !== null || holds !== null} onClick={onTakeIn}>
              {busy === "in" ? "Accepting it" : "Accept it"}
            </Button>
          )}
          {mayTurnDown && (
            <Button disabled={busy !== null} onClick={onTurnDown}>
              {busy === "down" ? "Turning it down" : "Turn it down"}
            </Button>
          )}
          <Button onClick={() => void asked?.showProposal(name, number)}>
            Open this pull request
          </Button>
        </div>
      </header>
      {mayTake && (
        <p className="github-then" data-holds={holds ?? undefined}>
          {holds
            ? HOLDS[holds]
            : `If you accept it, it becomes part of ${on}${branch ? `, on the branch ${branch}` : ""}.${live ? ` ${live.words}` : ""}`}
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
