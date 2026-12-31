import { Button, colourOfName, type PieceOffer, type TileSize, usePart } from "@myux/kit";
import { type CSSProperties, type ReactNode, useMemo, useState } from "react";
import { useEvery } from "./every";
import {
  type Bundle,
  bundle,
  type Each,
  type Line,
  lineOf,
  type Wait,
  waitingFirst,
} from "./lines";
import { Drawn, Way } from "./Way";
import "./tile.css";

// THE REPOSITORIES ON THE DECK: the lines. Every repository is a line through the same three places,
// in the home, on GitHub, out in the world, and what waits stands where it waits: a number at a
// stop, a bead on the line, a line that is broken. A press leads to where it is done with. Small,
// all of them are one line, with their sums; or one repository alone.

/** How many lines there is room for. */
const LINES: Record<TileSize, number> = { l: 7, m: 3, s: 0 };
/** So few leave room to say what waits under them, in medium; and to add another, in large. */
const FEW = 2;

const coloured = (title: string) =>
  ({
    "--line":
      colourOfName(title)[document.documentElement.dataset.mode === "dark" ? "dark" : "light"].fill,
  }) as CSSProperties;

/** What the repositories have for the deck: all of them, and every one alone. */
export function useGitHubPieces(): PieceOffer[] | null {
  const every = useEvery();
  const names =
    every && JSON.stringify(every.map(({ name, title }) => ({ of: name, name: title })));
  return useMemo(
    () =>
      names === null
        ? null
        : [{ name: "All repositories" }, ...(JSON.parse(names) as PieceOffer[])],
    [names],
  );
}

export function GitHubTile({ size, of }: { size: TileSize; of?: string }) {
  const { card, open } = usePart();
  const every = useEvery();
  if (!every) return null;
  const all = every.filter((each) => of === undefined || each.name === of);
  if (!all.length)
    return (
      <div className="github-tile">
        <Way />
        <button type="button" aria-label={`Open ${card.name}`} onClick={() => open()} />
      </div>
    );
  return size === "s" ? <Small all={all} of={of} /> : <Lines size={size} all={all} of={of} />;
}

/** Whether it is known how every one of them that is here stands. */
const isLookedAt = (all: readonly Each[]) => all.every((each) => !each.here || each.standing);

/** Leads to where something is done with on the part's page, or to the repository itself. */
function useLead() {
  const { open } = usePart();
  return (name: string, what: Wait["what"] | "repository" = "repository") =>
    open(undefined, `${what}:${name}`);
}

const TICK = "M6 12.5l4 4 8-9";
const BANG = "M12 6v7.5M12 17.4v.1";
const Mark = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d={d}
      stroke="currentColor"
      strokeWidth="2.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/** A bead for each commit on its way, five at most: the words say the rest. */
function Beads({ many, back }: { many: number | "some"; back?: boolean }) {
  if (!many) return null;
  return (
    <span className="github-deck-beads" data-back={back || undefined} aria-hidden="true">
      {[0, 1, 2, 3, 4].slice(0, many === "some" ? 1 : many).map((n) => (
        <i key={n} style={{ "--n": n } as CSSProperties} />
      ))}
    </span>
  );
}

/** Something that waits, where it waits: pressed, it leads there. */
function Spot({
  line,
  wait,
  className,
  onAt,
  children,
}: {
  line: Line;
  wait: Wait | undefined;
  className: string;
  onAt?: (wait: Wait) => void;
  children?: ReactNode;
}) {
  const lead = useLead();
  if (!wait) return <span className={className}>{children}</span>;
  return (
    <button
      type="button"
      className={className}
      data-tone={wait.tone}
      aria-label={`${wait.say}, ${line.title}`}
      onPointerEnter={() => onAt?.(wait)}
      onFocus={() => onAt?.(wait)}
      onClick={() => lead(line.name, wait.what)}
    >
      {children}
    </button>
  );
}

const waitOf = (line: Line, ...what: Wait["what"][]) =>
  line.waits.find((w) => what.includes(w.what));

const HUB: Record<Line["hub"]["state"], (many: number) => ReactNode> = {
  failed: () => <Mark d={BANG} />,
  waits: (many) => many,
  running: () => null,
  passed: () => <Mark d={TICK} />,
  rest: () => null,
  new: () => <Mark d={TICK} />,
};

function OneLine({
  line,
  order,
  lit,
  onAt,
}: {
  line: Line;
  order: number;
  lit: boolean | null;
  onAt: (wait: Wait | undefined) => void;
}) {
  const lead = useLead();
  const { home, hub, way, out, beyond } = line;
  return (
    <li
      className="github-deck-line"
      data-lit={lit ?? undefined}
      style={{ ...coloured(line.title), "--order": order } as CSSProperties}
      onPointerEnter={() => onAt(line.waits[0])}
    >
      <button type="button" className="github-deck-name" onClick={() => lead(line.name)}>
        {line.title}
      </button>
      <span className="github-deck-at" data-from={home === null ? undefined : ""}>
        {home !== null && (
          <Spot
            line={line}
            wait={waitOf(line, "commit")}
            className={`github-deck-stop${home === "away" ? " away" : ""}`}
            onAt={onAt}
          >
            {home === "away" ? null : home || null}
          </Spot>
        )}
      </span>
      {home === null ? (
        <span />
      ) : (
        <Spot
          line={line}
          wait={waitOf(line, "push", "newest")}
          className={`github-deck-way${home === "away" ? " away" : ""}`}
          onAt={onAt}
        >
          <Beads many={line.push} />
          <Beads many={line.fresh} back />
          {way && <em data-tone={way.tone}>{way.words}</em>}
        </Spot>
      )}
      <span
        className="github-deck-at"
        data-to={home === null || home === "away" ? undefined : ""}
        data-from={out?.kind === "there" ? "" : undefined}
      >
        <Spot
          line={line}
          wait={waitOf(line, hub.state === "failed" ? "checks" : "requests", "version")}
          className={`github-deck-stop ${hub.state}`}
          onAt={onAt}
        >
          {HUB[hub.state](hub.many)}
        </Spot>
      </span>
      <Spot
        line={line}
        wait={waitOf(line, "checks", "version")}
        className={`github-deck-way ${out ? out.kind : "none"}`}
        onAt={onAt}
      >
        {beyond && <em data-tone={beyond.tone}>{beyond.words}</em>}
      </Spot>
      <span className="github-deck-out">
        {out && (
          <>
            <span className="github-deck-stop">
              <Drawn of="world" />
            </span>
            <span className="github-deck-where">
              <b>{out.name}</b>
              <small>{out.since}</small>
            </span>
          </>
        )}
      </span>
    </li>
  );
}

/** What waits there, in words, and the button that leads to it. */
function Foot({ line, wait }: { line: Line; wait: Wait }) {
  const lead = useLead();
  return (
    <div className="github-deck-foot" style={coloured(line.title)}>
      <i aria-hidden="true" />
      <b>{line.title}</b>
      <span className="github-deck-say">{wait.more ? `${wait.say}: ${wait.more}` : wait.say}</span>
      <Button main onClick={() => lead(line.name, wait.what)}>
        {wait.act}
      </Button>
    </div>
  );
}

function Lines({ size, all, of }: { size: TileSize; all: Each[]; of: string | undefined }) {
  const { open } = usePart();
  /** What the pointer is at: the line, and what waits there. */
  const [at, setAt] = useState<{ name: string; what: Wait["what"] | undefined } | null>(null);
  const lines = all.map(lineOf);
  // where not all have room, those that wait stand there
  const shown = (lines.length > LINES[size] ? waitingFirst(lines) : lines).slice(0, LINES[size]);
  const rest = lines.filter((l) => !shown.includes(l));
  const first = shown.find((l) => l.waits.length);
  const pointed = at && shown.find((l) => l.name === at.name && l.waits.length);
  const said = pointed ?? first;
  const wait = said?.waits.find((w) => pointed && w.what === at?.what) ?? said?.waits[0];
  const few = shown.length <= FEW;
  return (
    // the words under the lines stay while the pointer is on its way to their button
    <div className={`github-deck ${size}`} onPointerLeave={() => setAt(null)}>
      <div className="github-deck-field">
        <div className="github-deck-head" aria-hidden="true">
          <span />
          <span>
            <Drawn of="home" />
            <small>In my home</small>
          </span>
          <span />
          <span>
            <Drawn of="github" />
            <small>On GitHub</small>
          </span>
          <span />
          <span className="github-deck-end">
            <Drawn of="world" />
            <small>Out in the world</small>
          </span>
        </div>
        <i className="github-deck-bar" aria-hidden="true" />
        <i className="github-deck-bar hub" aria-hidden="true" />
        <ul aria-label="Repositories">
          {shown.map((line, i) => (
            <OneLine
              key={line.name}
              line={line}
              order={i}
              lit={at ? line.name === at.name : null}
              onAt={(w) => setAt({ name: line.name, what: w?.what })}
            />
          ))}
        </ul>
      </div>
      {rest.length > 0 && (
        <button type="button" className="github-deck-rest" onClick={() => open()}>
          and {rest.length} more
          {rest.some((l) => l.waits.length) && (
            <span className="now">
              something is waiting in {rest.filter((l) => l.waits.length).length} of them
            </span>
          )}
        </button>
      )}
      {(size === "l" || few) &&
        (said && wait ? (
          <Foot line={said} wait={wait} />
        ) : (
          // said only once it was looked at
          <p className="github-deck-foot good">{isLookedAt(all) && "Nothing is waiting."}</p>
        ))}
      {size === "l" && few && of === undefined && (
        <Button className="github-deck-add" onClick={() => open(undefined, "add")}>
          + Add from GitHub
        </Button>
      )}
    </div>
  );
}

/** The name of GitHub's stop for a screen reader, by what a press on it leads to. */
const LEADS_TO = {
  checks: "A check failed",
  requests: "Pull requests to look at",
  version: "A new version of what you follow",
};

/** One repository, or all of them as one, with what waits at each place and between. */
function Small({ all, of }: { all: Each[]; of: string | undefined }) {
  const { open } = usePart();
  const lead = useLead();
  const sum: Bundle = bundle(all);
  const lines = all.map(lineOf);
  const [one] = lines;
  if (!one) return null;
  const alone = of !== undefined;
  /** The first of them where that waits. */
  const go = (what: Wait["what"]) => {
    const line = lines.find((l) => waitOf(l, what));
    return line && (() => lead(line.name, what));
  };
  /** What a press on GitHub's stop leads to, the most pressing first. */
  const hub = (["checks", "requests", "version"] as const).find(go);
  const stop = (
    className: string,
    words: string,
    press: (() => void) | undefined,
    in_: ReactNode,
  ) =>
    press ? (
      <button
        type="button"
        className={`github-deck-big ${className}`}
        aria-label={words}
        onClick={press}
      >
        {in_}
      </button>
    ) : (
      <span className={`github-deck-big ${className}`}>{in_}</span>
    );
  const version = alone && one.home === null ? one.beyond?.words : undefined;
  return (
    <div className="github-deck s" style={alone ? coloured(one.title) : undefined}>
      <button
        type="button"
        className="github-deck-title"
        onClick={() => (alone ? lead(one.name) : open())}
      >
        {alone && <i aria-hidden="true" />}
        <b>{alone ? one.title : "All repositories"}</b>
      </button>
      <div className="github-deck-one">
        {stop(
          sum.commit ? "waits" : "",
          `${sum.commit} to commit`,
          go("commit"),
          sum.commit || <Drawn of="home" />,
        )}
        <span className="github-deck-between">
          <Beads many={sum.push} />
          <Beads many={sum.fresh} back />
        </span>
        {stop(
          sum.failed ? "failed" : sum.requests ? "waits" : sum.passed ? "passed" : "",
          hub ? LEADS_TO[hub] : "",
          hub && go(hub),
          sum.failed ? (
            <Mark d={BANG} />
          ) : sum.requests ? (
            sum.requests
          ) : sum.passed ? (
            <Mark d={TICK} />
          ) : (
            <Drawn of="github" />
          ),
        )}
        <span className={`github-deck-between ${alone ? (one.out?.kind ?? "none") : "there"}`} />
        {stop("", "", undefined, <Drawn of="world" />)}
      </div>
      <div className="github-deck-words">
        <span>
          {sum.commit ? (
            <span>
              <b>{sum.commit}</b> to commit
            </span>
          ) : one.home === null && alone ? (
            "followed"
          ) : (
            isLookedAt(all) && "nothing to commit"
          )}
        </span>
        <span>
          {sum.push > 0 && (
            <span>
              <b>{sum.push}</b> to push
            </span>
          )}
          {sum.fresh !== 0 && (
            <span>
              <b>{sum.fresh === "some" ? "" : sum.fresh}</b>{" "}
              {sum.fresh === "some" ? "new there" : "to get"}
            </span>
          )}
          {sum.push === 0 && sum.fresh === 0 && (
            <span>{isLookedAt(all) && one.home !== null && "nothing to push"}</span>
          )}
        </span>
        <span>
          {alone ? (
            one.out ? (
              <>
                <b>{one.out.name}</b>
                <small>{one.out.since}</small>
              </>
            ) : (
              (version ?? "")
            )
          ) : (
            <span>
              <b>{sum.live}</b> live
            </span>
          )}
        </span>
      </div>
      <p className="github-deck-state">
        {sum.failed > 0 && (
          <span className="needs">
            {alone ? waitOf(one, "checks")?.say : `checks failed in ${sum.failed}`}
          </span>
        )}
        {sum.requests > 0 && (
          <span className="now">
            {sum.requests} {sum.requests === 1 ? "pull request" : "pull requests"}
          </span>
        )}
        {sum.versions > 0 && !alone && (
          <span className="good">
            {sum.versions} new {sum.versions === 1 ? "version" : "versions"}
          </span>
        )}
        {sum.running && <span>checks running</span>}
        {sum.passed && <span className="good">checks passed</span>}
      </p>
    </div>
  );
}
