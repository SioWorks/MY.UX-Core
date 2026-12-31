import { type Jump, Pill, type ToldChange, useColoured, wordsIn } from "@myux/kit";
import {
  type CSSProperties,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { firstInTurns } from "./changed";
import { tint } from "./colour";
import { useInfo } from "./info";
import { PromptField } from "./PromptField";
import { made, notTaken, seen, way } from "./place";
import { lastWritten, logKey, parseLog, trimBlank } from "./read";
import { Sheet } from "./Sheet";
import { Start } from "./Start";
import { HIDES, openTurn, writePrompt } from "./write";

// A LOG, SHOWN AS A LOG in the Desk: its name over it, turn under turn in the middle, its turns
// listed beside. The next prompt is written on the page, in its own slot; the Desk keeps the
// text, so its one Save writes it, and its guard holds when the file changed meanwhile.

export function LogHead({ path, text }: { path: string; text: string }) {
  const info = useInfo(path, text);
  const coloured = useColoured();
  return (
    <div className="logs-head">
      {info.session && (
        <span
          className="logs-session"
          style={{ "--series": tint(info.seriesName).fill } as CSSProperties}
        >
          {info.session}
        </span>
      )}
      <div className="logs-head-text">
        <h2 {...coloured(path)}>{info.title}</h2>
        <small className="logs-head-meta">
          {[info.date, info.model].filter(Boolean).join(" · ")}
        </small>
      </div>
      {info.finished !== null && (
        <Pill tone={info.finished ? "good" : "now"}>{info.finished ? "Finished" : "Ongoing"}</Pill>
      )}
    </div>
  );
}

export function LogView({
  path,
  text,
  changed,
  jump,
  onText,
  onWhere,
}: {
  path: string;
  text: string;
  changed?: readonly ToldChange[];
  jump?: Jump;
  onText: (text: string) => void;
  onWhere: (words: string) => void;
}) {
  const info = useInfo(path, text);
  const { turns, front } = useMemo(() => parseLog(text), [text]);
  const own = Boolean(front.read);
  const last = lastWritten(turns);
  // a finished log, or one put away, is read and no longer written; nor is one before that is known
  const next = info.finished !== false || info.archived ? null : openTurn(turns);
  const justMade = made.use();
  const sheet = useRef<HTMLDivElement>(null);
  const placed = useRef(false);

  const go = useCallback((n: number, smooth = true) => {
    const root = sheet.current;
    const at = root?.querySelector<HTMLElement>(`[data-turn="${n}"]`);
    if (!root || !at) return;
    const still = !smooth || matchMedia("(prefers-reduced-motion: reduce)").matches;
    root.scrollTo({ top: at.offsetTop - 16, behavior: still ? "auto" : "smooth" });
  }, []);
  useEffect(() => {
    way.set({ go });
    return () => way.set(null);
  }, [go]);

  /** To the turn that holds a line; to its answer, where that is meant and stands far below. */
  const goToLine = (line: number, smooth = false) => {
    const at = turns.filter((t) => (t.promptLine ?? t.answerLine ?? 0) <= line).at(-1);
    if (!at) return;
    go(at.n, smooth);
    const root = sheet.current;
    const turn = root?.querySelector<HTMLElement>(`[data-turn="${at.n}"]`);
    const answer = turn?.querySelector<HTMLElement>(".logs-line");
    if (!root || !turn || !answer || at.answerLine === null || line < at.answerLine) return;
    const below = answer.getBoundingClientRect().top - turn.getBoundingClientRect().top;
    if (below > root.clientHeight * 0.6) root.scrollTo({ top: turn.offsetTop + below - 16 });
  };

  // opened: where the first change is, else the last turn written, at the top; after that the
  // reader's place stands
  useLayoutEffect(() => {
    if (placed.current) return;
    placed.current = true;
    const first = firstInTurns(turns, changed ?? []);
    if (first !== null && !jump) goToLine(first);
    else go(last, false);
  }, [go, last]);

  // sent to a line — a search's finding: the turn that holds it
  // only a new ask moves the page, never the typing
  useEffect(() => {
    if (jump) goToLine(jump.line);
  }, [jump]);

  // the turns on screen; a turn more on the page is watched too
  useEffect(() => {
    const root = sheet.current;
    if (!root) return;
    const now = new Set<number>();
    const watch = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const n = Number((e.target as HTMLElement).dataset.turn);
          if (e.isIntersecting) now.add(n);
          else now.delete(n);
        }
        seen.set(new Set(now));
      },
      { root },
    );
    for (const el of root.querySelectorAll("[data-turn]")) watch.observe(el);
    return () => {
      watch.disconnect();
      seen.set(new Set());
    };
  }, [last, next, path]);

  const words = next === null ? 0 : wordsIn(turns.find((t) => t.n === next)?.prompt ?? "");
  useEffect(
    () => onWhere(next === null ? "" : `turn ${next} · ${words} ${words === 1 ? "word" : "words"}`),
    [onWhere, next, words],
  );

  return (
    <>
      {justMade?.path === path && (
        <Start path={path} series={info.series} own={own} said={justMade.said} />
      )}
      <div className="logs-sheet" ref={sheet}>
        <Sheet
          turns={turns}
          last={last}
          next={next}
          changed={changed}
          box={
            next !== null && (
              <PromptBox key={next} path={path} n={next} text={text} onText={onText} />
            )
          }
        />
      </div>
    </>
  );
}

/** The next prompt, written in its slot: every letter goes into the log's text, unless it would break the log. */
function PromptBox({
  path,
  n,
  text,
  onText,
}: {
  path: string;
  n: number;
  text: string;
  onText: (text: string) => void;
}) {
  const inLog = useMemo(() => parseLog(text).turns.find((t) => t.n === n)?.prompt ?? "", [text, n]);
  const key = `${logKey(path)}#${n}`;
  const [typed, setTyped] = useState(() => notTaken.get(key) ?? inLog);
  const [broken, setBroken] = useState(() => notTaken.has(key));
  /** What this box put into the log last: anything else there came from outside, and is taken in. */
  const sent = useRef(inLog);
  useEffect(() => {
    if (inLog === sent.current) return;
    sent.current = inLog;
    notTaken.delete(key);
    setTyped(inLog);
    setBroken(false);
  }, [inLog, key]);

  return (
    <>
      <PromptField
        name={key}
        label={`Prompt ${n}`}
        value={typed}
        onChange={(words) => {
          setTyped(words);
          const now = writePrompt(text, n, words);
          setBroken(now === null);
          if (now === null) {
            notTaken.set(key, words);
            return;
          }
          notTaken.delete(key);
          sent.current = trimBlank(words.split("\n"));
          if (now !== text) onText(now);
        }}
      />
      {broken && (
        <p className="logs-refused" role="status">
          Not in the log yet: {HIDES}
        </p>
      )}
    </>
  );
}
