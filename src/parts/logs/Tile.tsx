import {
  Button,
  markdown,
  type PieceOffer,
  type TileSize,
  Title,
  useColoured,
  usePart,
  when,
} from "@myux/kit";
import { type CSSProperties, useMemo, useState } from "react";
import { tint } from "./colour";
import { begin } from "./Draft";
import { type Fresh, useFresh } from "./fresh";
import { type Library, useLogs } from "./library";
import { figure, type LogInfo, newestFirst, type Said } from "./read";
import { Bars, Wave } from "./Wave";
import "./tile.css";

// THE LOGS ON THE DECK: the talk — what was asked last, in the person's own words, each with how long
// its answer is; a question pressed, its answer opens under it. Beside it the logs still being worked
// in, each as a wave. Medium, one log and its last questions; small, one log as a wave, turn by turn.
// An answer written since the log was last opened is told. Only what there is.

const plural = (n: number, one: string, many = `${one}s`) => `${figure(n)} ${n === 1 ? one : many}`;

/** How many of the last turns are named, by the tile's size. */
const TURNS: Record<TileSize, number> = { l: 8, m: 4, s: 0 };

/** The logs that count here: none put away; of one series, where it stands alone. */
const those = (library: Library, of: string | undefined) =>
  library.logs.filter((l) => !l.archived && (of === undefined || l.series === of));

/** What the logs have for the deck: all of them, and every series alone. */
export function useLogPieces(): PieceOffer[] | null {
  const library = useLogs();
  return useMemo(
    () =>
      library && [
        { name: "All logs" },
        ...library.brains
          .flatMap((b) => b.series)
          .filter((s) => !s.archived)
          .map((s) => ({ of: s.path, name: s.name })),
      ],
    [library],
  );
}

/** A log's session in its series' colour. */
const Chip = ({ log }: { log: LogInfo }) =>
  log.session && (
    <span className="logs-chip" style={{ "--series": tint(log.seriesName).fill } as CSSProperties}>
      {log.session}
    </span>
  );

const howFar = (log: LogInfo) =>
  log.finished ? plural(log.filled, "turn") : `${log.filled} of ${log.words.length}`;
const News = ({ log, fresh }: { log: LogInfo; fresh: Fresh }) => {
  const many = fresh.get(log.path)?.length;
  return many ? <em className="good">{plural(many, "answer")} new</em> : null;
};

export function LogsTile({ size, of }: { size: TileSize; of?: string }) {
  const { showNote, modules } = usePart();
  const library = useLogs();
  const fresh = useFresh(library);
  if (!library) return null;
  const logs = those(library, of);
  if (logs.length === 0) {
    return (
      <div className="logs-tile-first">
        <Title>{library.rules ? "No logs yet." : "Its brain isn't there any more."}</Title>
        {!library.rules && modules && (
          <div>
            <Button onClick={modules}>Open Modules</Button>
          </div>
        )}
        {showNote && library.rules && (
          <div>
            <Button main onClick={() => library.rules && showNote.open(library.rules)}>
              Open the {showNote.where}
            </Button>
          </div>
        )}
      </div>
    );
  }
  const ongoing = library.ongoing.filter((l) => logs.includes(l));
  const finished = logs.filter((l) => !ongoing.includes(l)).sort(byChange);
  // the one worked in last
  const last = [...ongoing].sort(byChange)[0] ?? finished[0];
  if (!last) return null;
  if (size === "s") return <Small key={last.path} log={last} fresh={fresh} />;
  if (size === "m") return <Medium log={last} fresh={fresh} />;
  return (
    <Large library={library} ongoing={ongoing} finished={finished} last={last} fresh={fresh} />
  );
}
const byChange = (a: LogInfo, b: LogInfo) => b.changed - a.changed || newestFirst(a, b);

/** One turn: its number, what was asked, how long the answer is; or that it still waits for one. */
function Turn({
  log,
  said,
  longest,
  fresh,
  open,
  onPress,
}: {
  log: LogInfo;
  said: Said;
  /** The longest answer of the log, in words. */
  longest: number;
  fresh: Fresh;
  open?: boolean;
  onPress: () => void;
}) {
  const answered = log.words[said.slot]?.[1] ?? 0;
  const isNew = fresh.get(log.path)?.includes(said.n);
  const isLast = said === log.said.at(-1);
  return (
    <button
      type="button"
      className={`logs-deck-turn${isLast ? " last" : ""}${isNew ? " new" : ""}`}
      aria-expanded={open}
      onClick={onPress}
    >
      <small>{said.n}</small>
      <b>{said.ask || "—"}</b>
      {answered ? (
        <>
          <span className="length" aria-hidden="true">
            <i style={{ width: `${8 + (answered / longest) * 92}%` }} />
          </span>
          <small className="words">
            {figure(answered)}
            <span className="mx-quiet">{isNew ? " words, new" : " words"}</span>
          </small>
        </>
      ) : (
        <small className="now">no answer yet</small>
      )}
    </button>
  );
}
const longestIn = (log: LogInfo) => Math.max(1, ...log.words.map(([, answered]) => answered));
const seriesOf = (log: LogInfo) => ({ "--series": tint(log.seriesName).fill }) as CSSProperties;

function Medium({ log, fresh }: { log: LogInfo; fresh: Fresh }) {
  const { showNote } = usePart();
  const coloured = useColoured();
  return (
    <div className="logs-talk m" style={seriesOf(log)}>
      <button
        type="button"
        className="logs-talk-head"
        disabled={!showNote}
        onClick={() => showNote?.open(log.path)}
      >
        <Chip log={log} />
        <b {...coloured(log.path)}>{log.title}</b>
        <News log={log} fresh={fresh} />
        <Wave log={log} />
        <small>{when(log.changed, Date.now())}</small>
      </button>
      <div className="logs-deck-turns">
        {log.said.slice(-TURNS.m).map((said) => (
          <Turn
            key={said.n}
            log={log}
            said={said}
            longest={longestIn(log)}
            fresh={fresh}
            onPress={() => showNote?.open(log.path, said.line)}
          />
        ))}
      </div>
    </div>
  );
}

function Small({ log, fresh }: { log: LogInfo; fresh: Fresh }) {
  const { showNote } = usePart();
  const coloured = useColoured();
  const [at, setAt] = useState<Said | null>(null);
  const answers = log.words.reduce((n, [, answered]) => n + answered, 0);
  return (
    <div className="logs-talk s" style={seriesOf(log)}>
      <button
        type="button"
        className="logs-talk-head"
        disabled={!showNote}
        onClick={() => showNote?.open(log.path)}
      >
        <Chip log={log} />
        <b {...coloured(log.path)}>{log.title}</b>
      </button>
      <Bars log={log} at={at} onAt={setAt} onOpen={(s) => showNote?.open(log.path, s.line)} />
      <p>
        {at ? (
          <span className="ask">
            {at.n} · {at.ask || "—"}
          </span>
        ) : (
          <>
            <span className="ask">{howFar(log)}</span>
            <News log={log} fresh={fresh} />
            <span className="words">{plural(answers, "word")}</span>
            <span>{when(log.changed, Date.now())}</span>
          </>
        )}
      </p>
    </div>
  );
}

function Large({
  library,
  ongoing,
  finished,
  last,
  fresh,
}: {
  library: Library;
  ongoing: LogInfo[];
  finished: LogInfo[];
  last: LogInfo;
  fresh: Fresh;
}) {
  const { home, showNote } = usePart();
  const coloured = useColoured();
  /** The log chosen, by its path; the turn opened; whether the finished ones are listed. */
  const [chosen, setChosen] = useState<string | null>(null);
  const [opened, setOpened] = useState<number | null>(null);
  const [past, setPast] = useState(false);
  const list = past || !ongoing.length ? finished : ongoing;
  // what is listed is what stands beside it: the one pressed, or the one worked in last
  const log =
    list.find((l) => l.path === chosen) ?? (list.includes(last) ? last : (list[0] ?? last));
  const turns = log.said.slice(-TURNS.l);
  const lastSaid = log.said.at(-1);
  const open = turns.find((s) => s.n === opened) ?? lastSaid;
  const now = Date.now();
  return (
    <div className="logs-talk l" style={seriesOf(log)}>
      <div className="logs-talk-side">
        <fieldset aria-label={list === finished ? "Finished logs" : "Ongoing logs"}>
          {list.map((l) => (
            <button
              key={l.path}
              type="button"
              className="logs-card"
              style={seriesOf(l)}
              aria-pressed={l === log}
              onClick={() => {
                setChosen(l.path);
                setOpened(null);
              }}
            >
              <Chip log={l} />
              <b {...coloured(l.path)}>{l.title}</b>
              <small>
                {howFar(l)} · {when(l.changed, now)}
              </small>
              <News log={l} fresh={fresh} />
              <Wave log={l} />
            </button>
          ))}
        </fieldset>
        {finished.length > 0 && ongoing.length > 0 && (
          <button
            type="button"
            className="logs-past"
            aria-pressed={past}
            onClick={() => {
              setPast(!past);
              setChosen(null);
              setOpened(null);
            }}
          >
            {past ? `${ongoing.length} ongoing` : `${finished.length} finished`}
          </button>
        )}
        {showNote && (
          <Button
            onClick={() => {
              begin(home.key, library, log.brain, null);
              showNote.page(log.brain);
            }}
          >
            + New log
          </Button>
        )}
      </div>
      <div className="logs-talk-turns">
        {turns.map((said) => (
          <div key={said.n}>
            <Turn
              log={log}
              said={said}
              longest={longestIn(log)}
              fresh={fresh}
              open={said === open}
              onPress={() => setOpened(said.n)}
            />
            {said === open && said.tell && (
              <div className="logs-tell">
                <div>{markdown(said.tell)}</div>
              </div>
            )}
          </div>
        ))}
        {showNote && (
          <Button
            main
            onClick={() =>
              open && open !== lastSaid
                ? showNote.open(log.path, open.line)
                : showNote.open(log.path)
            }
          >
            {open && open !== lastSaid
              ? `Open at turn ${open.n}`
              : log.finished
                ? "Open"
                : "Continue"}
          </Button>
        )}
      </div>
    </div>
  );
}
