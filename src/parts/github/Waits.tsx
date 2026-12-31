import type { Waiting } from "./words";

/** How many repositories are named where something waits in several. */
const MOST = 3;

/** What waits, from all repositories, in one row: a press leads to where it is done with. */
export function Waits({
  all,
  onGo,
}: {
  all: Waiting[];
  onGo: (name: string, what: Waiting["what"]) => void;
}) {
  if (!all.length) return null;
  return (
    <ul className="github-waits" aria-label="What's waiting">
      {all.map(({ what, big, line, tone, where }) => {
        const [first] = where;
        return (
          <li key={what} className="mx-panel github-waiting" data-tone={tone}>
            <button
              type="button"
              className="github-wait"
              onClick={() => first && onGo(first.name, what)}
            >
              <b>{big}</b>
              <span>{line}</span>
              {where.length === 1 && <small>{first?.title}</small>}
            </button>
            {where.length > 1 && (
              <div className="github-wait-where">
                {where.slice(0, MOST).map((w) => (
                  <button
                    key={w.name}
                    type="button"
                    className="github-wait-name"
                    onClick={() => onGo(w.name, what)}
                  >
                    {w.title}
                  </button>
                ))}
                {where.length > MOST && <span>and {where.length - MOST} more</span>}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
