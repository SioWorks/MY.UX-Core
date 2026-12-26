import { Button, GITHUB_REFUSED, onGitHub, Panel, type Repository, usePart } from "@myux/kit";
import { Known } from "./Known";
import { useAbout, useKnown, useTold } from "./repositories";
import { Kind, Name, Point } from "./Stops";
import { followedNow, NOT_TOLD } from "./words";

/** A repository only followed: no files, so its one stop is out in the world, with the version that stands there. */
export function Followed({
  repository,
  busy,
  order,
  round,
  open,
  onOpen,
  onFetch,
  onForget,
  onAbout,
  onKnown,
}: {
  repository: Repository;
  /** One is on its way. */
  busy: boolean;
  order: number;
  round: number;
  open: boolean;
  onOpen: () => void;
  onFetch: () => void;
  onForget: () => void;
  onAbout: Parameters<typeof useTold>[2];
  onKnown: Parameters<typeof useKnown>[3];
}) {
  const { github: asked } = usePart();
  const { name, link } = repository;
  const { about, why } = useAbout(name, true, round, null);
  useTold(about, why, onAbout);
  useKnown(name, null, about, onKnown);
  const github = onGitHub(link);
  const at = github ? `${github.owner}/${github.name}` : link;
  const now = about && followedNow(about);
  const show = (of: "repository" | "release" | "live") => void asked?.showPage(name, of);

  return (
    <Panel as="article" aria-label={name} className="github-card" order={order} data-at="followed">
      <div className="github-top">
        <div className="github-name">
          <Name title={name} open={open} onOpen={onOpen} />
          <Kind words={about?.words} kinds={[about?.isPrivate && "private", "followed"]} />
        </div>
        <div className="github-path">
          <Point
            sign="eye"
            out=""
            state={now ? now.state : why && (NOT_TOLD[why] ?? null)}
            why={why ? GITHUB_REFUSED[why] : now?.state}
            where={now?.since ? `${at} · ${now.since}` : at}
          />
        </div>
      </div>
      {open && (
        <div className="github-open">
          {about && <Known about={{ ...about, original: null }} />}
          <div className="github-do">
            <Button disabled={busy} onClick={onFetch}>
              Fetch it
            </Button>
            <Button onClick={() => show("repository")}>Open on GitHub</Button>
            {about && about.releases.length > 0 && (
              <Button onClick={() => show("release")}>Open the release</Button>
            )}
            {about?.live && <Button onClick={() => show("live")}>Open {about.live.name}</Button>}
            <Button onClick={onForget}>Take it off the page</Button>
          </div>
        </div>
      )}
    </Panel>
  );
}
