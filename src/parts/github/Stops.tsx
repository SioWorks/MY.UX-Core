import type { ReactNode } from "react";
import { Sign, type Stop } from "./Way";

// WHAT EVERY REPOSITORY'S CARD IS MADE OF, whether its files are here or it is only followed.

/** A stop of a repository's way: its sign, how it stands there, and where that is. */
export function Point({
  sign,
  state,
  why,
  where,
  whole,
  waits,
  out,
  press,
}: {
  sign: Stop;
  state?: ReactNode;
  /** Said in full, where the state is only a few words. */
  why?: string;
  where?: string;
  whole?: string;
  /** Something waits here. */
  waits?: boolean;
  /** The last stop, and its tone. */
  out?: string;
  /** What a press on its sign, or on how it stands, does, where something can be done here. */
  press?: { words: string; open: boolean; go: () => void };
}) {
  const stands = (
    <>
      <Sign of={sign} />
      {state !== undefined && (
        <b className="github-state" title={why}>
          {state}
        </b>
      )}
    </>
  );
  return (
    <div className="github-point" data-waits={waits ? "" : undefined} data-out={out}>
      {press ? (
        <button
          type="button"
          className="github-press"
          aria-label={press.words}
          aria-expanded={press.open}
          onClick={press.go}
        >
          {stands}
        </button>
      ) : (
        stands
      )}
      {where !== undefined && (
        <span className="github-where" title={whole ?? where}>
          {where}
        </span>
      )}
    </div>
  );
}

/** A repository's name; pressed, it opens. */
export function Name({
  title,
  open,
  onOpen,
}: {
  title: string;
  open: boolean;
  /** Not given for one there is nothing to open of. */
  onOpen?: () => void;
}) {
  return (
    <h2 title={title}>
      {onOpen ? (
        <button type="button" aria-expanded={open} onClick={onOpen}>
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M9 6l6 6-6 6"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="github-title">{title}</span>
        </button>
      ) : (
        title
      )}
    </h2>
  );
}

/** What a repository is in its own words, and what kind of one. */
export function Kind({
  words,
  kinds,
}: {
  words?: string;
  kinds: (string | false | null | undefined)[];
}) {
  const said = kinds.filter((kind) => typeof kind === "string");
  return (
    <>
      {words && (
        <p className="github-words" title={words}>
          {words}
        </p>
      )}
      {said.length > 0 && (
        <p className="github-kind">
          {said.map((kind) => (
            <span key={kind}>{kind}</span>
          ))}
        </p>
      )}
    </>
  );
}
