import {
  type AboutGitHub,
  Button,
  GITHUB_REFUSED,
  type GitHubRefusal,
  type Held,
  type Standing,
  type TakenBack,
  type ToPush,
  usePart,
} from "@myux/kit";
import { useEffect, useRef, useState } from "react";
import { HeldBack } from "./Held";
import { Drawn } from "./Way";
import { shownAfter, some, when } from "./words";

/** The push, opened from the line to GitHub: where it goes, what goes along, and what it sets off out there. */
export function Push({
  name,
  standing,
  about,
  untold,
  onDone,
  onStanding,
  onTakenBack,
  onClose,
}: {
  name: string;
  standing: Standing | null;
  about: AboutGitHub | null;
  /** Why GitHub did not say what it knows of the repository. */
  untold: GitHubRefusal | null;
  onDone: (standing: Standing) => void;
  /** Told how it stands after something was got. */
  onStanding: (standing: Standing) => void;
  onTakenBack: (taken: TakenBack) => void;
  onClose: () => void;
}) {
  const { github: asked } = usePart();
  const [goes, setGoes] = useState<ToPush | null>(null);
  const [busy, setBusy] = useState<"pushing" | "getting" | null>(null);
  const [held, setHeld] = useState<Held | null>(null);
  const [no, setNo] = useState<GitHubRefusal | null>(null);
  const here = useRef(true);
  const toPush = standing?.toPush;

  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);
  // something committed meanwhile is a reason to look again
  useEffect(() => {
    let gone = false;
    void asked?.outgoing(name).then((r) => {
      if (gone) return;
      if (r.ok) setGoes(r.value);
      else setNo(r.reason);
    });
    return () => {
      gone = true;
    };
  }, [asked, name, toPush]);
  if (!asked) return null;

  const push = async (seen?: string) => {
    if (!goes) return;
    setBusy("pushing");
    setNo(null);
    setHeld(null);
    const r = await asked.push(name, goes.upTo, seen);
    if (!here.current) return;
    setBusy(null);
    if (!r.ok) setNo(r.reason);
    else if (r.value.held) setHeld(r.value.held);
    else onDone(r.value.standing);
  };
  const newest = async () => {
    setBusy("getting");
    const r = await asked.newest(name);
    if (!here.current) return;
    setBusy(null);
    setNo(r.ok ? null : r.reason);
    if (r.ok) onStanding(r.value);
  };

  const takeBack = async (id: string) => {
    const r = await asked.takeBack(name, id);
    if (!here.current) return;
    if (r.ok) onTakenBack(r.value);
    else setNo(r.reason);
  };
  const count = goes?.count ?? 0;
  const more = goes ? count - goes.commits.length : 0;
  const live = goes && shownAfter(goes, about, untold);
  return (
    <section className="github-tray" aria-label="Push">
      <div>
        {goes && (
          <>
            <h3>
              Goes to {goes.to}
              {!goes.first && `, on the branch ${goes.branch}`}
              {!goes.known && ", which is new there"}
            </h3>
            <ul className="github-commits github-into" aria-label="What goes along">
              {goes.commits.map((c, i) => (
                <li key={c.id} className="github-commit" data-waits="">
                  <span title={c.words}>{c.words}</span>
                  <time dateTime={c.when}>{when(c.when)}</time>
                  {i === 0 && (
                    <Button
                      className="github-quiet"
                      title="Its files wait again as before, and its words stand ready"
                      onClick={() => void takeBack(c.id)}
                    >
                      Take it back
                    </Button>
                  )}
                </li>
              ))}
              {more > 0 && <li className="github-rest">and {more.toLocaleString()} more</li>}
            </ul>
            {goes.others > 0 && (
              <p className="github-aside">
                {some(goes.others, "commit waits", "commits wait")} on another branch and
                {goes.others === 1 ? " stays" : " stay"} here.
              </p>
            )}
          </>
        )}
      </div>
      <div>
        {live && count > 0 && (
          <p className="github-live" data-sure={live.sure ? "" : undefined}>
            <Drawn of="world" />
            <span>{live.words}</span>
          </p>
        )}
        {held ? (
          <HeldBack
            held={held}
            said="It is in a commit already, and taking it out of the file does not take it out of there. If it is one, do not push: get a new key where it came from, and ask an AI to take this one out of the commits."
            out={{ words: "Do not push", go: onClose }}
            through={{ words: "It is no key, push it", go: () => void push(held.mark) }}
          />
        ) : (
          <div className="github-do">
            {count > 0 && (
              <Button main disabled={busy !== null} onClick={() => void push()}>
                {busy === "pushing" ? "Pushing" : `Push ${some(count, "commit", "commits")}`}
              </Button>
            )}
            {no === "behind" && (
              <Button disabled={busy !== null} onClick={() => void newest()}>
                Get the newest
              </Button>
            )}
            <Button onClick={onClose}>Not now</Button>
          </div>
        )}
        {no && <p role="status">{GITHUB_REFUSED[no]}</p>}
        {goes?.checks && (
          <p className="github-aside">
            This repository has checks of its own at a push. MY.UX does not run them.
          </p>
        )}
      </div>
    </section>
  );
}
