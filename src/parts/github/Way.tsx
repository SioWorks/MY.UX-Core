// THE WAY: where a repository can be — in the home, on GitHub, out in the world — as three stops on
// one line, a light travelling along it. Drawn as large as its place is wide.

const SIGNS = {
  home: "M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z",
  github:
    "M4.7 6a2.3 2.3 0 1 0 4.6 0 2.3 2.3 0 1 0-4.6 0M4.7 18a2.3 2.3 0 1 0 4.6 0 2.3 2.3 0 1 0-4.6 0M14.7 9a2.3 2.3 0 1 0 4.6 0 2.3 2.3 0 1 0-4.6 0M7 8.3v7.4M17 11.3c0 3.2-4.5 2.6-8 4.9",
  world:
    "M3.5 12a8.5 8.5 0 1 0 17 0 8.5 8.5 0 1 0-17 0M3.5 12h17M12 3.5c3 2.6 3 14.4 0 17M12 3.5c-3 2.6-3 14.4 0 17",
  // a copy of another, joined to it; and one only looked at
  fork: "M5 5.5a2.2 2.2 0 1 0 4.4 0 2.2 2.2 0 1 0-4.4 0M14.6 5.5a2.2 2.2 0 1 0 4.4 0 2.2 2.2 0 1 0-4.4 0M9.8 18.5a2.2 2.2 0 1 0 4.4 0 2.2 2.2 0 1 0-4.4 0M7.2 7.7c0 4 4.8 3 4.8 8.6M16.8 7.7c0 4-4.8 3-4.8 8.6",
  eye: "M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0",
};
export type Stop = keyof typeof SIGNS;

const STOPS: { of: Stop; name: string }[] = [
  { of: "home", name: "In my home" },
  { of: "github", name: "On my GitHub" },
  { of: "world", name: "Out in the world" },
];

/** A stop's sign, as a line drawing. */
export function Drawn({ of }: { of: Stop }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d={SIGNS[of]}
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** The same, round, as it stands on the way. */
export function Sign({ of }: { of: Stop }) {
  return (
    <span className="github-sign">
      <Drawn of={of} />
    </span>
  );
}

/** The way as the module's picture: in the middle of its frame. */
export function WayPicture() {
  return (
    <div className="github-picture">
      <Way />
    </div>
  );
}

export function Way() {
  return (
    <div className="github-room">
      <ol className="github-way" aria-label="The way of a repository">
        {STOPS.map(({ of, name }) => (
          <li key={name} className="github-stop">
            <Sign of={of} />
            {name}
          </li>
        ))}
        <li className="github-light" aria-hidden="true" />
      </ol>
    </div>
  );
}
