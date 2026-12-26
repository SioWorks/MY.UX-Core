import {
  type AboutGitHub,
  Button,
  type Check,
  type Checks as ChecksOf,
  GITHUB_REFUSED,
  type GitHubRefusal,
  useCopied,
  useNewest,
  usePart,
  type WhyFailed,
} from "@myux/kit";
import { useCallback, useEffect, useRef, useState } from "react";
import { CHECK, forAnAi, long, some, when } from "./words";

/** How often GitHub is asked whether one that was run again has begun, and how many times. */
const BEGINS_MS = 3000;
const BEGINS_TIMES = 7;

/** How the checks stand, in one word to hold against another: whoever told it. */
const inOne = (all: { name: string; state: string }[]) =>
  all
    .map((c) => `${c.name} ${c.state}`)
    .sort()
    .join("\n");

/** The checks of a repository: each as it went, the failed ones first; of the one chosen why it failed, ready to be handed to an AI, or its steps. */
export function Checks({
  name,
  on,
  where,
  about,
  round,
  onNews,
}: {
  name: string;
  /** "owner/name", on GitHub. */
  on: string;
  /** Where it lies here, in words. */
  where: string;
  about: AboutGitHub | null;
  round: number;
  /** Something is another than the repository's way says. */
  onNews: () => void;
}) {
  const { github: asked } = usePart();
  const newest = useNewest();
  const [now, setNow] = useState<ChecksOf | null>(null);
  const [no, setNo] = useState<GitHubRefusal | null>(null);
  const [chosen, setChosen] = useState<{ id: string; name: string } | null>(null);
  const [again, setAgain] = useState<{ id: string; times: number } | null>(null);
  const read = useCallback(async () => {
    if (!asked) return;
    const r = await newest(() => asked.checks(name));
    if (!r) return;
    if (r.ok) setNow(r.value);
    setNo(r.ok ? null : r.reason);
  }, [asked, name, newest]);

  // read when it is opened, and when the way tells of something else; while one runs, at every round
  const told = about?.checks ? inOne(about.checks.all) : "";
  const runs = useRef(false);
  runs.current = now?.all.some((c) => c.state === "running") ?? false;
  useEffect(() => {
    void told;
    void read();
  }, [read, told]);
  useEffect(() => {
    void round;
    if (runs.current) void read();
  }, [read, round]);
  // and what is new here is told the way, once
  const here = now ? inOne(now.all) : null;
  const handed = useRef<string | null>(null);
  useEffect(() => {
    if (here === null || here === told || handed.current === here) return;
    handed.current = here;
    onNews();
  }, [here, told, onNews]);

  // one that runs again gets a new number: until the old one is gone GitHub is asked every few seconds
  const waits = again !== null && now?.all.some((c) => c.id === again.id) === true;
  useEffect(() => {
    if (!again) return;
    if (!waits || again.times >= BEGINS_TIMES) return setAgain(null);
    const timer = setTimeout(() => {
      void read().then(() => setAgain((was) => was && { ...was, times: was.times + 1 }));
    }, BEGINS_MS);
    return () => clearTimeout(timer);
  }, [again, waits, read]);
  if (!asked) return null;

  const at =
    now?.all.find((c) => c.id === chosen?.id) ??
    now?.all.find((c) => c.name === chosen?.name) ??
    now?.all[0];
  const runAgain = async (check: Check) => {
    // it is looked at until it is done, wherever it then stands among the others
    setChosen(check);
    const r = await asked.runAgain(name, check.id);
    setNo(r.ok ? null : r.reason);
    if (r.ok) setAgain({ id: check.id, times: 0 });
  };
  return (
    <div className="github-history github-checks">
      <section aria-label="Checks">
        {now && (
          <h3>
            <span title={now.commit.words}>{now.commit.words}</span>
            <time dateTime={now.commit.when}>{when(now.commit.when)}</time>
          </h3>
        )}
        <ul className="github-into github-past" aria-label="The checks">
          {now?.all.map((c) => (
            <li
              key={c.id}
              className="github-check"
              data-check={again?.id === c.id ? "running" : c.state}
              data-chosen={c.id === at?.id ? "" : undefined}
            >
              <button
                type="button"
                className="github-path-of"
                title={c.of ? `${c.name}, of ${c.of}` : c.name}
                aria-pressed={c.id === at?.id}
                onClick={() => setChosen(c)}
              >
                {c.name}
              </button>
              <small>{again?.id === c.id ? "begins again" : went(c)}</small>
            </li>
          ))}
        </ul>
        {now?.all.length === 0 && <p role="note">This version has no checks.</p>}
        {no && <p role="status">{GITHUB_REFUSED[no]}</p>}
      </section>
      {now && at && (
        <One
          key={at.id}
          name={name}
          check={at}
          again={again?.id === at.id}
          onAgain={() => void runAgain(at)}
          said={(why) => forAnAi({ on, where, commit: now.commit, check: at, why })}
        />
      )}
    </div>
  );
}

/** How one went, and how long it took. */
const went = ({ state, took }: Check) =>
  state === "left-out" || took === null ? CHECK[state] : `${CHECK[state]} after ${long(took)}`;

/** One check: when it was, and why it failed; or its steps. */
function One({
  name,
  check,
  again,
  onAgain,
  said,
}: {
  name: string;
  check: Check;
  /** GitHub was asked to run it again, and has not begun. */
  again: boolean;
  onAgain: () => void;
  /** It put into words for an AI, with why it failed where that is known. */
  said: (why: WhyFailed | null) => string;
}) {
  const { github: asked } = usePart();
  const [why, setWhy] = useState<WhyFailed | null>(null);
  const [no, setNo] = useState<GitHubRefusal | null>(null);
  const [copied, copy] = useCopied();
  const { id, state, of, words, steps } = check;
  const failed = state === "failed";
  const reads = failed && of !== null;
  useEffect(() => {
    if (!reads) return;
    let gone = false;
    void asked?.whyFailed(name, id).then((r) => {
      if (gone) return;
      if (r.ok) setWhy(r.value);
      else setNo(r.reason);
    });
    return () => {
      gone = true;
    };
  }, [asked, name, id, reads]);
  // told by itself, the step is known before its lines are
  const step = why?.step ?? steps.find((s) => s.state === "failed")?.name;
  return (
    <section className="github-did" aria-label={check.name}>
      <header>
        <div>
          <b className="github-first">
            {failed && step ? `${check.name} failed at: ${step}` : `${check.name} ${CHECK[state]}`}
          </b>
          <small>
            {check.when && when(check.when)}
            {why?.ran && (
              <>
                , it ran <code>{why.ran}</code>
              </>
            )}
          </small>
        </div>
        <div className="github-asks">
          {failed && (why || no || !reads) && (
            <Button main onClick={() => copy(said(why))}>
              {copied === null ? "Copy for an AI" : copied ? "Copied" : "Not copied"}
            </Button>
          )}
          {reads && (
            <Button
              disabled={again}
              title="GitHub runs it once more. For a private repository that takes from the minutes GitHub gives you."
              onClick={onAgain}
            >
              Run it again
            </Button>
          )}
          <Button onClick={() => void asked?.showCheck(name, id)}>Open this check</Button>
        </div>
      </header>
      {words.length > 0 && (
        <ul className="github-says" aria-label="What it says">
          {words.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      )}
      {reads && !why && !no && <p role="status">Getting what it wrote</p>}
      {no && <p role="note">{GITHUB_REFUSED[no]}</p>}
      {why && (
        // biome-ignore lint/a11y/noNoninteractiveTabindex: it scrolls, with the keys too
        <ol className="github-lines github-wrote" aria-label="What it wrote" tabIndex={0}>
          {why.lines.map((line, i) =>
            "out" in line ? (
              <li key={i} className="github-between">
                {some(line.out, "line", "lines")} left out
              </li>
            ) : (
              <li key={i} className="github-text" data-tells={line.tells ? "" : undefined}>
                {line.text}
              </li>
            ),
          )}
        </ol>
      )}
      {!failed && steps.length > 0 && (
        <ol className="github-steps" aria-label="Its steps">
          {steps.map((s, i) => (
            <li key={i} data-check={s.state}>
              {s.name}{" "}
              <small>{s.took ? long(s.took) : s.state === "passed" ? "" : CHECK[s.state]}</small>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
