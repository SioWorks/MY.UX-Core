import { AI_REFUSED, piecesBetween, TextArea, useModel, usePart } from "@myux/kit";
import { type PointerEvent, useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Copy } from "./Copy";
import { type Corrected, type Mark, marksOf, movedTo, putBack } from "./changes";
import { type Drop, drop, scrollbar } from "./drop";

// THE PROMPT BEING WRITTEN: its field, and over it Correct and Copy. Correct sends these words and
// nothing else to the AI chosen under API; what comes back stands in the field at once, and the drop
// lets it be seen. Corrected places stay underlined, the person's own words shown on pointing at
// one, until they are written over; Put mine back brings them all back. Nothing reaches the file but
// by the Desk's Save.

/** What was corrected and still stands so, by the field's key: another tab opened meanwhile loses none of it. */
const standing = new Map<string, Corrected>();

type Pointed = { was: string; x: number; y: number };

export function PromptField({
  name,
  label,
  value,
  readOnly,
  autoFocus,
  onChange,
}: {
  /** Tells this prompt from every other. */
  name: string;
  label: string;
  value: string;
  readOnly?: boolean;
  autoFocus?: boolean;
  onChange: (words: string) => void;
}) {
  const { ai } = usePart();
  const model = useModel("correct");
  const [at, setAt] = useState<"still" | "reading" | "correcting">("still");
  const [said, setSaid] = useState<string | null>(null);
  const [no, setNo] = useState<string | null>(null);
  const [corrected, setCorrected] = useState<Corrected | null>(() => {
    const had = standing.get(name);
    return had?.text === value ? had : null;
  });
  const [pointed, setPointed] = useState<Pointed | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const under = useRef<HTMLDivElement>(null);
  const falling = useRef<Drop | null>(null);
  const now = useRef(value);
  now.current = value;
  const here = useRef(true);
  const field = () => box.current?.querySelector("textarea") ?? null;

  // written on, here or from outside: the marks go along, and what was said of the old words goes
  const [seen, setSeen] = useState(value);
  if (seen !== value) {
    setSeen(value);
    setSaid(null);
    setNo(null);
    setPointed(null);
    if (corrected) setCorrected(movedTo(corrected, value));
  }
  useEffect(() => {
    if (corrected) standing.set(name, corrected);
    else standing.delete(name);
  }, [name, corrected]);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
      falling.current?.finish();
    };
  }, []);

  const follow = () => {
    const area = field();
    if (!area || !under.current) return;
    under.current.style.width = `${area.offsetWidth - scrollbar(area)}px`;
    under.current.scrollTop = area.scrollTop;
  };
  // new words may scroll the field without a scroll being told
  useLayoutEffect(follow, [value, corrected, at]);

  const finish = () => falling.current?.finish();

  const correct = async () => {
    if (!ai) return;
    if (!model) return ai.setUp();
    const sent = value;
    setNo(null);
    setSaid(null);
    setAt("reading");
    const r = await ai.correct(sent);
    if (!here.current) return;
    setAt("still");
    if (!r.ok) {
      const words = AI_REFUSED[r.why](r.ai ?? model.aiName);
      return setNo(r.why === "odd" && r.said ? `${words} It said: ${r.said}` : words);
    }
    if (now.current !== sent)
      return setNo("You went on writing meanwhile, so nothing was changed. Press Correct again.");
    const pieces = piecesBetween(sent, r.value.text);
    if (!pieces.some((p) => p.changed)) return setSaid("Nothing to correct");
    const area = field();
    if (!box.current || !area) return;
    falling.current = drop(box.current, area, pieces, () =>
      flushSync(() => {
        setSeen(r.value.text);
        setCorrected(marksOf(pieces));
        onChange(r.value.text);
      }),
    );
    if (!falling.current) return;
    setAt("correcting");
    await falling.current.done;
    falling.current = null;
    if (here.current) setAt("still");
  };

  /** The mark under the pointer: the field lies over the marks, so they are looked up by place. */
  const point = (e: PointerEvent) => {
    const marks = under.current?.querySelectorAll("mark") ?? [];
    for (const [i, mark] of [...marks].entries())
      for (const r of mark.getClientRects())
        if (
          e.clientX >= r.left - 3 &&
          e.clientX <= r.right + 3 &&
          e.clientY >= r.top - 2 &&
          e.clientY <= r.bottom + 2
        ) {
          const around = box.current?.getBoundingClientRect();
          const was = corrected?.marks[i]?.was;
          if (!around || was === undefined) return;
          const next = { was, x: r.left - around.left, y: r.top - around.top };
          return setPointed((p) => (p && p.x === next.x && p.y === next.y ? p : next));
        }
    setPointed(null);
  };

  const count = corrected?.marks.length ?? 0;
  return (
    <>
      <div className={`logs-asked writing ${at}`}>
        <div className="logs-over">
          <div className="logs-said">Prompt</div>
          {ai && (
            <button
              type="button"
              className="logs-tool fix"
              disabled={at !== "still" || readOnly || !value.trim()}
              title={
                model
                  ? `Spelling and grammar. Sends this prompt to ${model.aiName}, ${model.name}`
                  : "Spelling and grammar. Needs a key for an AI"
              }
              onClick={() => void correct()}
            >
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M4 6h13M4 11h7M4 16h5m3.5.5 3 3 5.5-7"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              {{ still: "Correct", reading: "Reading", correcting: "Correcting" }[at]}
            </button>
          )}
          <Copy text={value} />
          {at === "still" && corrected && (
            <span className="logs-corrected">
              <span>{count} corrected</span>
              <button
                type="button"
                disabled={readOnly}
                onClick={() => {
                  const mine = putBack(corrected);
                  setCorrected(null);
                  setSeen(mine);
                  setPointed(null);
                  onChange(mine);
                }}
              >
                Put mine back
              </button>
            </span>
          )}
          {at === "still" && !corrected && said && (
            <span className="logs-corrected" role="status">
              {said}
            </span>
          )}
        </div>
        <div
          className={`logs-write ${at}`}
          ref={box}
          onPointerMove={corrected ? point : undefined}
          onPointerLeave={() => setPointed(null)}
          onPointerDownCapture={finish}
          onKeyDownCapture={finish}
          onWheelCapture={finish}
        >
          <TextArea
            aria-label={label}
            aria-busy={at === "reading"}
            autoFocus={autoFocus}
            readOnly={readOnly}
            value={value}
            onScroll={follow}
            onChange={(e) => onChange(e.target.value)}
          />
          {corrected && (
            <div className="logs-marks" aria-hidden="true" ref={under}>
              <Marked {...corrected} />
            </div>
          )}
          {pointed && at === "still" && (
            <span className="logs-was" style={{ left: pointed.x, top: pointed.y }}>
              {pointed.was.trim() ? <s>{pointed.was}</s> : "added"}
            </span>
          )}
        </div>
        <div className="logs-ring" />
      </div>
      {no && (
        <p className="logs-refused" role="status">
          {no}
        </p>
      )}
    </>
  );
}

/** The words once more under the field, unseen but for the line beneath each corrected place. */
function Marked({ text, marks }: Corrected) {
  const parts: (string | Mark)[] = [];
  let at = 0;
  for (const m of marks) {
    parts.push(text.slice(at, m.from), m);
    at = m.to;
  }
  return (
    <>
      {parts.map((p) =>
        typeof p === "string" ? p : <mark key={p.from}>{text.slice(p.from, p.to)}</mark>,
      )}
      {/* a last line that is empty still has its height */}
      {`${text.slice(at)}\u200b`}
    </>
  );
}
