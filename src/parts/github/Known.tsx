import type { AboutGitHub } from "@myux/kit";
import { outThere, when } from "./words";

/** What GitHub knows of a repository, opened: what is live, its releases, what is new in its original. */
export function Known({ about }: { about: AboutGitHub }) {
  const { live, releases, original } = about;
  const news = original?.commits ?? [];
  if (!live?.since && !releases.length && !news.length) return null;
  return (
    <section aria-label="What GitHub knows" className="github-known">
      {live?.since && (
        <div>
          <h3>Live</h3>
          <p>
            {live.name} <small>{outThere(about)?.since}</small>
          </p>
        </div>
      )}
      {releases.length > 0 && (
        <div>
          <h3>Releases</h3>
          <ul className="github-knows" aria-label="Releases">
            {releases.map((r) => (
              <li key={`${r.name} ${r.when}`}>
                {r.name} <small>{when(r.when)}</small>
              </li>
            ))}
          </ul>
        </div>
      )}
      {news.length > 0 && (
        <div>
          <h3>New in the original</h3>
          <ul className="github-knows" aria-label="New in the original">
            {news.map((c, i) => (
              <li key={i}>
                {c.words} <small>{when(c.when)}</small>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
