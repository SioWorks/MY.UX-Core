import { Button, Count, Entry, Heading, HOME_ITSELF, type Repository, usePart } from "@myux/kit";
import { useAbout, useRepositories, useStanding, useWaiting } from "./repositories";
import { allThatWaits, followedNow, some } from "./words";

// GITHUB'S MENU, at its place in the bar: every repository with what waits in it, a press leads to
// it on the page; and the way to add one. Beside its name, in how many of them something waits.

/** How many repositories it names. */
const MOST = 5;

function One({
  repository,
  title,
  round,
}: {
  repository: Repository;
  title: string;
  round: number;
}) {
  const { open } = usePart();
  const { standing } = useStanding(repository.name, repository.here, round);
  const { about } = useAbout(repository.name, true, round, standing);
  const waits = standing && allThatWaits(standing, about);
  return (
    <Entry
      tone={waits ? "now" : undefined}
      end={
        repository.followed
          ? ((about && followedNow(about).state) ?? "followed")
          : repository.here
            ? (waits ?? (standing && "nothing waits"))
            : "not on this computer"
      }
      onClick={() => open(undefined, `repository:${repository.name}`)}
    >
      {title}
    </Entry>
  );
}

export function GitHubMenu() {
  const { open } = usePart();
  const { now, round } = useRepositories();
  if (!now) return null;
  const itself = now.home;
  const added = now.repositories.toReversed();
  const all = [
    ...(itself ? [{ name: HOME_ITSELF, link: itself.link, here: true, followed: false }] : []),
    ...added.filter((p) => !p.followed),
    ...added.filter((p) => p.followed),
  ];
  return (
    <>
      <Heading action={<Button onClick={() => open(undefined, "add")}>+ Add from GitHub</Button>}>
        Repositories
      </Heading>
      {all.slice(0, MOST).map((repository) => (
        <One
          key={repository.name}
          repository={repository}
          title={repository.name === HOME_ITSELF ? (itself?.name ?? "") : repository.name}
          round={round}
        />
      ))}
      {all.length > MOST && <Entry onClick={() => open()}>and {all.length - MOST} more</Entry>}
    </>
  );
}

/** In how many repositories something waits, as far as this computer knows. */
export function GitHubBadge() {
  const waiting = useWaiting();
  return waiting?.where ? <Count key={waiting.where}>{waiting.where}</Count> : null;
}

/** The same in a few words. */
export function GitHubNow() {
  const waiting = useWaiting();
  if (!waiting) return null;
  const { files, commits, fresh } = waiting;
  const words = [
    files && `${some(files, "file", "files")} to commit`,
    commits && `${commits.toLocaleString()} to push`,
    fresh && "new on GitHub",
  ].filter(Boolean);
  return words.join(", ") || "nothing waits";
}
