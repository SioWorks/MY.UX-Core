import { HOME_ITSELF, type Repository, usePart } from "@myux/kit";
import { useAbout, useRepositories, useStanding } from "./repositories";
import { Way } from "./Way";
import { allThatWaits, followedNow } from "./words";

/** How many repositories the tile names. */
const MOST = 4;

function Row({
  repository,
  title,
  round,
}: {
  repository: Repository;
  title: string;
  round: number;
}) {
  const { standing } = useStanding(repository.name, repository.here, round);
  const { about } = useAbout(repository.name, true, round, standing);
  const waits = standing && allThatWaits(standing, about);
  return (
    <li data-waits={waits ? "" : undefined}>
      <b>{title}</b>
      <small>
        {repository.followed
          ? ((about && followedNow(about).state) ?? "followed")
          : repository.here
            ? (waits ?? (standing && "nothing waits"))
            : "not on this computer"}
      </small>
    </li>
  );
}

/** The tile: the home itself, where it is on GitHub, and the repositories added last, and what waits in each, those only followed after them; without any, the way, small. A press opens the page. */
export function GitHubTile() {
  const { card, open } = usePart();
  const { now, round } = useRepositories();
  const itself = now?.home;
  const added = now?.repositories.toReversed() ?? [];
  const repositories = [
    ...(itself ? [{ name: HOME_ITSELF, link: itself.link, here: true, followed: false }] : []),
    ...added.filter((p) => !p.followed),
    ...added.filter((p) => p.followed),
  ];
  return (
    <div className="github-tile">
      {repositories.length > 0 ? (
        <ul className="github-few" aria-label="Repositories">
          {repositories.slice(0, MOST).map((repository) => (
            <Row
              key={repository.name}
              repository={repository}
              title={repository.name === HOME_ITSELF ? (itself?.name ?? "") : repository.name}
              round={round}
            />
          ))}
          {repositories.length > MOST && <li>and {repositories.length - MOST} more</li>}
        </ul>
      ) : (
        <Way />
      )}
      <button type="button" aria-label={`Open ${card.name}`} onClick={() => open()} />
    </div>
  );
}
