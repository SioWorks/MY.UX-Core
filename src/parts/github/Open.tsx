import {
  type AboutGitHub,
  Button,
  GITHUB_REFUSED,
  type GitHubRefusal,
  type GitHubResult,
  type Inside,
  markdown,
  markdownWords,
  Segments,
  type Standing,
  type StartRead,
  type TakenBack,
  usePart,
} from "@myux/kit";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Checks } from "./Checks";
import { History } from "./History";
import { Known } from "./Known";
import { Newest } from "./Newest";
import { Releases } from "./Releases";
import { Requests } from "./Requests";
import { TakeOut } from "./TakeOut";
import { when } from "./words";

const READ_BY: Record<StartRead["by"], string> = {
  claude: "Claude",
  every: "every AI",
  "not-claude": "not Claude",
};

export type View = "about" | "history" | "checks" | "requests" | "releases";

/** A repository, opened under its way: what changed last, what an AI reads that starts there, its README. */
export function Open({
  name,
  on,
  where,
  standing,
  about,
  round,
  view: asks,
  onView,
  onStanding,
  onTakenBack,
  onNews,
  onOriginal,
  onOut,
}: {
  name: string;
  /** "owner/name", on GitHub; and where it lies here, in words. */
  on: string;
  where: string;
  standing: Standing | null;
  about: AboutGitHub | null;
  /** Looked at again at every round, for someone may be at work in it. */
  round: number;
  view: View;
  onView: (view: View) => void;
  onStanding: (standing: GitHubResult<Standing>) => void;
  onTakenBack: (taken: TakenBack) => void;
  /** Something on GitHub is another than the way says. */
  onNews: () => void;
  /** Asked for what is new in the original, to have it brought in. */
  onOriginal: () => void;
  /** Given for one that can be taken out of the home, and told when it was: the home itself cannot. */
  onOut?: () => void;
}) {
  const { github: asked, home } = usePart();
  const [inside, setInside] = useState<Inside | null>(null);
  const [refused, setRefused] = useState<GitHubRefusal | null>(null);
  useEffect(() => {
    let gone = false;
    void asked?.inside(name).then((r) => !gone && r.ok && setInside(r.value));
    return () => {
      gone = true;
    };
  }, [asked, name, round, standing]);
  const readme = inside?.readme?.text;
  const words = useMemo(() => (readme ? markdown(markdownWords(readme)) : null), [readme]);
  const toAbout = useCallback(() => onView("about"), [onView]);
  if (!asked) return null;

  const more = standing ? standing.toCommit - standing.files.length : 0;
  let read = 0;
  const live = about?.live;
  const checks = about?.checks;
  // whoever runs it can publish one, whoever does not can read those there are
  const releases = about !== null && (about.isMine || about.releases.length > 0);
  // one without them has no such page
  const view =
    about && ((asks === "checks" && !checks) || (asks === "releases" && !releases))
      ? "about"
      : asks;
  const requests = about?.requests ?? 0;
  const failed = checks?.all.filter((c) => c.state === "failed").length ?? 0;

  return (
    <div className="github-open">
      <Segments
        label="What is shown"
        options={[
          { value: "about", name: "About" },
          { value: "history", name: "History" },
          ...(checks || view === "checks"
            ? [
                {
                  value: "checks" as const,
                  name: "Checks",
                  note: failed ? { words: `${failed} failed`, tone: "needs" as const } : undefined,
                },
              ]
            : []),
          ...(requests > 0 || view === "requests"
            ? [
                {
                  value: "requests" as const,
                  name: "Pull requests",
                  note: requests
                    ? { words: requests.toLocaleString(), tone: "now" as const }
                    : undefined,
                },
              ]
            : []),
          ...(releases || view === "releases"
            ? [{ value: "releases" as const, name: "Releases" }]
            : []),
        ]}
        value={view}
        onChange={onView}
      />
      {view === "releases" && (
        <Releases name={name} on={on} about={about} standing={standing} onNews={onNews} />
      )}
      {view === "checks" && (
        <Checks name={name} on={on} where={where} about={about} round={round} onNews={onNews} />
      )}
      {view === "requests" && (
        <Requests
          name={name}
          on={on}
          about={about}
          round={round}
          onStanding={onStanding}
          onNews={onNews}
          onNone={toAbout}
        />
      )}
      {view === "history" && <History name={name} standing={standing} onTakenBack={onTakenBack} />}
      {view === "about" && inside && (
        <div className="github-inside" data-readme={inside.readme ? "" : undefined}>
          <section aria-label="Last changes">
            <h3>
              Last changes <span>{inside.count.toLocaleString()}</span>
            </h3>
            {standing !== null && standing.toCommit > 0 && (
              <ul className="github-files" aria-label="Not committed">
                {standing.files.map((file) => (
                  <li key={file}>
                    <span title={file}>{file}</span>
                    <small>not committed</small>
                  </li>
                ))}
                {more > 0 && (
                  <li>
                    <span>and {more.toLocaleString()} more</span>
                  </li>
                )}
              </ul>
            )}
            <ul className="github-commits" aria-label="Commits">
              {inside.commits.map((c) => (
                <li key={c.id} className="github-commit" data-waits={c.waits ? "" : undefined}>
                  <span title={c.words}>{c.words}</span>
                  {c.waits && <small>to push</small>}
                  <time dateTime={c.when}>{when(c.when)}</time>
                </li>
              ))}
            </ul>
          </section>
          <section aria-label="What an AI reads when it starts here">
            <h3>What an AI reads when it starts here</h3>
            <ul className="github-reads">
              {inside.home.length > 0 && (
                <li title={inside.home.join("\n")}>
                  <i>{++read}</i>
                  <b>My home's rules</b>
                  <small>{home.name} · Claude</small>
                </li>
              )}
              {inside.reads.map((file) => (
                <li key={file.path} data-by={file.there ? file.by : "gone"}>
                  <i>{file.by === "not-claude" || !file.there ? "–" : ++read}</i>
                  <b title={file.path}>{file.path}</b>
                  <small>{file.there ? READ_BY[file.by] : "missing"}</small>
                </li>
              ))}
            </ul>
            {inside.reads.some((f) => f.path === "AGENTS.md" && f.by === "not-claude") && (
              <p>
                Claude Code skips an AGENTS.md if there's a CLAUDE.md next to it or in a folder
                above, like in your home. To bring it in, add a CLAUDE.md here with the line{" "}
                <code>@AGENTS.md</code>.
              </p>
            )}
          </section>
          {inside.readme && (
            <section aria-label={inside.readme.name} className="github-readme">
              <h3>{inside.readme.name}</h3>
              {/* biome-ignore lint/a11y/noNoninteractiveTabindex: it scrolls, with the keys too */}
              <div className="mx-md" tabIndex={0}>
                {words}
              </div>
            </section>
          )}
        </div>
      )}
      {view === "about" && about && <Known about={about} />}
      <div className="github-do">
        <Newest name={name} onStanding={onStanding} onNo={setRefused} />
        <Button onClick={() => void asked.showFolder(name)}>Show the folder</Button>
        <Button onClick={() => void asked.showPage(name, "repository")}>Open on GitHub</Button>
        {about && about.releases.length > 0 && (
          <Button onClick={() => void asked.showPage(name, "release")}>Open the release</Button>
        )}
        {live && (
          <Button onClick={() => void asked.showPage(name, "live")}>Open {live.name}</Button>
        )}
        {about?.original && (
          <Button onClick={() => void asked.showPage(name, "original")}>Open the original</Button>
        )}
        {about?.original?.fresh && about.original.brings ? (
          <Button onClick={onOriginal}>Bring in what's new there</Button>
        ) : null}
        {about?.original?.fresh ? (
          <Button onClick={() => void asked.showPage(name, "news")}>See what's new there</Button>
        ) : null}
        {onOut && <TakeOut name={name} on={on} standing={standing} onOut={onOut} />}
        {refused && <p role="status">{GITHUB_REFUSED[refused]}</p>}
      </div>
    </div>
  );
}
