import {
  Button,
  type Coming,
  GITHUB_REFUSED,
  type GitHubRefusal,
  onGitHub,
  Panel,
  type Repository,
  type Standing,
  type TakenBack,
  usePart,
} from "@myux/kit";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { Commit, layReady } from "./Commit";
import { Open, type View } from "./Open";
import { Original } from "./Original";
import { Push } from "./Push";
import { useAbout, useKnown, useStanding, useTold } from "./repositories";
import { Kind, Name, Point } from "./Stops";
import {
  atHome,
  checksInShort,
  endsAtOriginal,
  newThere,
  onGitHubNow,
  onTheLine,
  outThere,
  some,
} from "./words";

const STEP: Record<Coming["step"], (percent: number) => string> = {
  asking: () => "asking GitHub",
  receiving: (percent) => `${percent} %`,
  unpacking: () => "unpacking",
};

/** What can be opened under the way. */
export type Tray = "commit" | "push" | "original";

/** A repository as its way: the stop at home, GitHub's, the one out in the world — a fork's original — and the lines between, with what waits at each. A press on its name opens it; on what waits, the way to be done with it. */
export function Card({
  repository,
  home,
  coming,
  busy,
  order,
  round,
  open,
  view,
  go,
  onOpen,
  onView,
  onFetch,
  onStop,
  onForget,
  onOut,
  onAbout,
  onKnown,
}: {
  repository: Repository;
  /** Given for the home itself: its name. */
  home?: string;
  coming: Coming | null;
  /** One is on its way, this or another. */
  busy: boolean;
  order: number;
  round: number;
  open: boolean;
  /** What of it is shown while it is open. */
  view: View;
  /** The tray that is asked for from the page's top; another object, whenever it is asked for again. */
  go: { tray: Tray } | null;
  onOpen: () => void;
  onView: (view: View) => void;
  onFetch: () => void;
  onStop: () => void;
  onForget: () => void;
  /** Told when it was taken out of the home. */
  onOut: () => void;
  /** Told whether GitHub said what it knows, or why not. */
  onAbout: (why: GitHubRefusal | null) => void;
  onKnown: Parameters<typeof useKnown>[3];
}) {
  const { home: mine } = usePart();
  const { name, link, here } = repository;
  const title = home ?? name;
  const where = home === undefined ? `github/${name}` : "the home itself";
  const at = coming ? "coming" : here ? "here" : "away";
  // seen to arrive, its stop at home lights up; one that was here all along does not
  const came = useRef(false);
  if (coming) came.current = true;
  const github = onGitHub(link);
  const { standing, why, take } = useStanding(name, at === "here", round);
  const told = standing && onGitHubNow(standing);
  const { about, why: untold, again } = useAbout(name, !coming, round, standing);
  useTold(about, untold, onAbout);
  useKnown(name, standing, about, onKnown);
  // the tray under the way: the commit from the stop at home, the push from the line, what is new in
  // the original from the line to it; one at a time
  const [tray, setTray] = useState<Tray | null>(null);
  useEffect(() => {
    if (go) setTray(go.tray);
  }, [go]);
  const done = (value: Standing) => {
    take({ ok: true, value });
    setTray(null);
  };
  /** A commit taken back: what was in it waits, and its words stand ready where they are written. */
  const takenBack = ({ standing: value, words }: TakenBack) => {
    layReady(mine.key, name, words);
    take({ ok: true, value });
    setTray("commit");
  };
  const original = about?.original;
  const forked = about !== null && endsAtOriginal(about);
  const world = about && outThere(about);
  const checks = about?.checks;

  return (
    <Panel
      as="article"
      aria-label={title}
      className="github-card"
      order={order}
      data-at={at}
      data-came={came.current && at === "here" ? "" : undefined}
    >
      <div className="github-top">
        <div className="github-name">
          <Name title={title} open={open} onOpen={at === "here" ? onOpen : undefined} />
          {standing?.branch && <small className="github-branch">on {standing.branch}</small>}
          <Kind
            words={about?.words}
            kinds={[
              about?.isPrivate && "private",
              original && (forked ? "forked" : `forked from ${original.name}`),
              // where the way ends elsewhere, what is new there is said here
              !forked && original?.fresh ? newThere(original.fresh) : undefined,
              // of somebody else's repository they are somebody else's business
              about?.isMine &&
                about.requests > 0 &&
                some(about.requests, "pull request", "pull requests"),
            ]}
          />
          {at === "coming" && <Button onClick={onStop}>Stop</Button>}
          {at === "away" && (
            <>
              <Button main disabled={busy} onClick={onFetch}>
                Download
              </Button>
              <Button onClick={onForget}>Remove from the list</Button>
            </>
          )}
        </div>
        <div className="github-path">
          <Point
            sign="home"
            waits={Boolean(standing?.toCommit)}
            press={
              standing?.toCommit
                ? {
                    words: `Commit in ${title}`,
                    open: tray === "commit",
                    go: () => setTray(tray === "commit" ? null : "commit"),
                  }
                : undefined
            }
            {...(at === "here"
              ? {
                  state: why
                    ? why === "no-history"
                      ? "Not a git repository"
                      : "Couldn't look"
                    : standing && atHome(standing),
                  why: why ? GITHUB_REFUSED[why] : undefined,
                  where,
                }
              : { state: at === "coming" ? "Downloading" : "Not on this computer" })}
          />
          <Point
            sign={original ? "fork" : "github"}
            {...(at === "here" && {
              // what waits between the two is said on the line; whose it is, only here
              state: original && about?.isMine && !standing?.there?.why ? "My copy" : told,
              why: standing?.there?.why ? GITHUB_REFUSED[standing.there.why] : (told ?? undefined),
            })}
            where={github ? `${github.owner}/${github.name}` : link}
            whole={link}
          />
          {forked && original ? (
            <Point sign="world" out="" state="The original" where={original.name} />
          ) : (
            world && (
              <Point
                sign="world"
                out={world.tone ?? ""}
                state={world.name}
                why={world.name}
                where={world.since}
              />
            )
          )}
          <div
            className="github-run"
            style={{ "--come": coming ? coming.percent / 100 : 0 } as CSSProperties}
            data-waits={standing?.toPush ? "" : undefined}
            {...(coming && {
              role: "progressbar",
              "aria-label": `Downloading ${name}`,
              "aria-valuenow": coming.percent,
              "aria-valuetext": STEP[coming.step](coming.percent),
              "data-step": coming.step,
            })}
          >
            <i className="github-come" />
            {standing !== null && standing.toPush > 0 && (
              // a bead for each commit that waits, three at most: the number says the rest
              <span className="github-beads" aria-hidden="true">
                {[1, 2, 3].slice(0, standing.toPush).map((n) => (
                  <i key={n} className="github-bead" />
                ))}
              </span>
            )}
            {coming && <span className="github-pill">{STEP[coming.step](coming.percent)}</span>}
            {standing &&
              !coming &&
              (standing.toPush > 0 ? (
                <button
                  type="button"
                  className="github-pill"
                  aria-expanded={tray === "push"}
                  onClick={() => setTray(tray === "push" ? null : "push")}
                >
                  {onTheLine(standing)}
                </button>
              ) : (
                <span className="github-pill">{onTheLine(standing)}</span>
              ))}
          </div>
          {forked ? (
            <div className="github-run out">
              <i className="github-come" />
              {newThere(original?.fresh) &&
                (at === "here" && original?.fresh && original.brings ? (
                  <button
                    type="button"
                    className="github-pill"
                    aria-expanded={tray === "original"}
                    onClick={() => setTray(tray === "original" ? null : "original")}
                  >
                    {newThere(original.fresh)}
                  </button>
                ) : (
                  <span className="github-pill">{newThere(original?.fresh)}</span>
                ))}
            </div>
          ) : (
            (world || checks) && (
              <div
                className="github-run out"
                data-check={checks?.state}
                data-end={world ? undefined : "open"}
              >
                <i className="github-come" />
                {checks &&
                  (at === "here" ? (
                    <button
                      type="button"
                      className="github-pill"
                      aria-expanded={open && view === "checks"}
                      onClick={() => {
                        // pressed again it closes what it opened
                        if (!open || view === "checks") onOpen();
                        onView("checks");
                      }}
                    >
                      {checksInShort(checks)}
                    </button>
                  ) : (
                    <span className="github-pill">{checksInShort(checks)}</span>
                  ))}
              </div>
            )
          )}
        </div>
      </div>
      {tray && at === "here" && (
        <>
          <div className="github-tip" data-of={tray} aria-hidden="true">
            <i className="github-point-up" />
          </div>
          {tray === "commit" ? (
            <Commit
              name={name}
              standing={standing}
              round={round}
              onDone={done}
              onStanding={(value) => take({ ok: true, value })}
              onClose={() => setTray(null)}
            />
          ) : tray === "original" ? (
            about && (
              <Original
                name={name}
                on={github ? `${github.owner}/${github.name}` : link}
                about={about}
                onStanding={take}
                onNews={again}
                onClose={() => setTray(null)}
              />
            )
          ) : (
            <Push
              name={name}
              standing={standing}
              about={about}
              untold={untold}
              onDone={done}
              onStanding={(value) => take({ ok: true, value })}
              onTakenBack={takenBack}
              onClose={() => setTray(null)}
            />
          )}
        </>
      )}
      {open && at === "here" && (
        <Open
          name={name}
          on={github ? `${github.owner}/${github.name}` : link}
          where={home === undefined ? `github/${name}, in my home` : "my home itself"}
          standing={standing}
          about={about}
          round={round}
          view={view}
          onView={onView}
          onStanding={take}
          onTakenBack={takenBack}
          onNews={again}
          onOriginal={() => setTray("original")}
          onOut={home === undefined ? onOut : undefined}
        />
      )}
    </Panel>
  );
}
