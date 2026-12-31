import {
  type AboutGitHub,
  Button,
  GITHUB_REFUSED,
  type GitHubRefusal,
  type GitHubResult,
  type Standing,
  usePart,
} from "@myux/kit";
import { useState } from "react";
import { Newest } from "./Newest";
import { Drawn } from "./Way";
import { shownAfter, some, when } from "./words";

/** What is new in a fork's original, opened from the line between: brought into the person's copy on GitHub, and from there to here. */
export function Original({
  name,
  on,
  about,
  onStanding,
  onNews,
  onClose,
}: {
  name: string;
  /** The person's copy, "owner/name". */
  on: string;
  about: AboutGitHub;
  onStanding: (standing: GitHubResult<Standing>) => void;
  /** The copy on GitHub is another now. */
  onNews: () => void;
  onClose: () => void;
}) {
  const { github: asked } = usePart();
  const [step, setStep] = useState<"asked" | "bringing" | "there">("asked");
  const [no, setNo] = useState<GitHubRefusal | null>(null);
  // what it was when it was opened: once it is there, GitHub counts it no more
  const [{ original, live }] = useState({
    original: about.original,
    live: shownAfter({ first: true, count: about.original?.fresh ?? 0 }, about, null),
  });
  if (!asked || !original) return null;
  const fresh = original.fresh ?? 0;
  const more = fresh - original.commits.length;
  const bring = async () => {
    setStep("bringing");
    setNo(null);
    const r = await asked.fromOriginal(name);
    if (!r.ok) {
      setNo(r.reason);
      return setStep("asked");
    }
    setStep("there");
    onStanding(r);
    onNews();
  };
  return (
    <section className="github-tray" aria-label="From the original">
      <div>
        <h3>New in {original.name}</h3>
        <ul className="github-commits github-into" aria-label="What comes in">
          {original.commits.map((c, i) => (
            <li key={i} className="github-commit">
              <span title={c.words}>{c.words}</span>
              <time dateTime={c.when}>{when(c.when)}</time>
            </li>
          ))}
          {more > 0 && <li className="github-rest">and {more.toLocaleString()} more</li>}
        </ul>
      </div>
      <div>
        {live && step !== "there" && (
          <p className="github-live" data-sure={live.sure ? "" : undefined}>
            <Drawn of="world" />
            <span>{live.words}</span>
          </p>
        )}
        <div className="github-do">
          {step === "there" ? (
            <Newest name={name} main onStanding={onStanding} onNo={setNo} />
          ) : (
            <>
              <Button main disabled={step === "bringing"} onClick={() => void bring()}>
                {step === "bringing"
                  ? "Bringing them in"
                  : `Bring in ${some(fresh, "commit", "commits")}`}
              </Button>
              <Button onClick={() => void asked.showPage(name, "news")}>See them on GitHub</Button>
            </>
          )}
          <Button onClick={onClose}>{step === "there" ? "Done" : "Not now"}</Button>
        </div>
        <p>
          {step === "there"
            ? `They're in ${on} now. Get the latest to have them here too.`
            : `They go into ${on}, your copy on GitHub. If it has its own commits, GitHub adds one more that joins the two.`}
        </p>
        {no && <p role="status">{GITHUB_REFUSED[no]}</p>}
      </div>
    </section>
  );
}
