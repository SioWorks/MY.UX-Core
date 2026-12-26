import { markdown } from "@myux/kit";
import { memo, type ReactNode } from "react";
import { Copy } from "./Copy";
import { figure, type Turn, wordsIn } from "./read";

// THE SHEET: the log as one page, turn under turn — each numbered in the margin, its prompt in a
// frame, as in the box it was written in, its answer open under a line that carries its name and
// its length, both as they read. A slot not written yet is
// hollow where it stands; the empty slots after the last turn written are small hollow boxes
// at the foot, so the session's shape shows in them, as the rules for logs say. The turn to
// write in holds the box instead of its prompt. Every prompt can be copied, as it was written.

/** How many words were said: "96 words". */
const Said = ({ text }: { text: string }) => {
  const n = wordsIn(text);
  return <small className="logs-count">{`${figure(n)} ${n === 1 ? "word" : "words"}`}</small>;
};

/** The line an answer stands under: its name, and at its end how long it is. */
const AnswerLine = ({ text }: { text?: string }) => (
  <div className="logs-line">
    <span className="logs-said answer">Answer</span>
    {text && <Said text={text} />}
  </div>
);

const Turned = memo(
  function Turned({ turn }: { turn: Turn }) {
    const empty = !turn.prompt && !turn.answer;
    return (
      <section
        className={`logs-turn${empty ? " hollow" : ""}`}
        data-turn={turn.n}
        aria-label={`Turn ${turn.n}`}
      >
        <div className="logs-turn-n">{turn.n}</div>
        {empty ? (
          <div className="logs-empty" />
        ) : (
          <div className="logs-turn-body">
            {turn.prompt ? (
              <div className="logs-asked">
                <div className="logs-over">
                  <div className="logs-said">Prompt</div>
                  <Copy text={turn.prompt} />
                  <Said text={turn.prompt} />
                </div>
                <div className="logs-prompt mx-md">{markdown(turn.prompt)}</div>
              </div>
            ) : (
              <div className="logs-empty" />
            )}
            <AnswerLine text={turn.answer} />
            {turn.answer ? (
              <div className="logs-answer mx-md">{markdown(turn.answer)}</div>
            ) : (
              <div className="logs-empty">
                <span className="mx-quiet">{`Answer ${turn.n} not written`}</span>
              </div>
            )}
          </div>
        )}
      </section>
    );
  },
  // a turn is drawn again only when its words changed: an AI writing the next answer leaves the rest still
  (a, b) =>
    a.turn.n === b.turn.n && a.turn.prompt === b.turn.prompt && a.turn.answer === b.turn.answer,
);

export function Sheet({
  turns,
  last,
  next = null,
  box,
}: {
  turns: Turn[];
  last: number;
  /** The turn the next prompt goes into, and the box it is written in. */
  next?: number | null;
  box?: ReactNode;
}) {
  const end = Math.max(last, next ?? 0);
  const after = turns.filter((t) => t.n > end);
  return (
    <>
      {turns
        .filter((t) => t.n <= last && t.n !== next)
        .map((t) => (
          <Turned key={t.n} turn={t} />
        ))}
      {next !== null && (
        <section className="logs-turn next" data-turn={next} aria-label={`Turn ${next}`}>
          <div className="logs-turn-n">{next}</div>
          <div className="logs-turn-body">
            {box}
            {next === last && (
              <>
                <AnswerLine />
                <div className="logs-empty">
                  <span className="mx-quiet">{`Answer ${next} not written`}</span>
                </div>
              </>
            )}
          </div>
        </section>
      )}
      {after.length > 0 && (
        <ol className="logs-slots" aria-label="Empty slots">
          {after.map((t) => (
            <li key={t.n}>{t.n}</li>
          ))}
        </ol>
      )}
    </>
  );
}
