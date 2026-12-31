import {
  type PointerEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import type { ModelUsed } from "../shared/ai";
import { type Piece, piecesBetween, tokensIn } from "../shared/pieces";
import { type Corrected, type Mark, markedAgain, movedTo, putBack } from "./changes";
import { type Drop, drop, placesIn, wear } from "./drop";
import { useModel, usePart } from "./part";
import { TextArea } from "./pieces";
import { fieldOwner, ownText } from "./texts";
import { AI_REFUSED } from "./words";

// WHERE A TEXT IS WRITTEN, with Correct: a prompt, the words for a commit or a version. Correct
// sends the words it is asked for, all of them or some, and nothing else, to the AI chosen under
// API; what comes back stands in the field at once, and the drop lets it be seen. Corrected places
// stay underlined, the person's own words shown on pointing at one, until they are written over;
// Put mine back brings them all back.

/** What was corrected and still stands so, by the field's name: another tab opened meanwhile loses none of it. */
const standing = new Map<string, Corrected>();

type Pointed = { was: string; x: number; y: number };

export type WritingState = {
  /** The field itself, to be placed. */
  area: ReactNode;
  /** Still, waiting for the AI, or letting the correction be seen. */
  at: "still" | "reading" | "correcting";
  /** How many places were corrected and stand so; the way back to the person's own words. */
  corrected: number;
  putBack: () => void;
  /** What is to be said of the last correction, and why there was none. */
  said: string | null;
  no: string | null;
  /** Whether this part may ask an AI at all, and the model it asks; none without a key. */
  asks: boolean;
  model: ModelUsed | null;
  correct: () => void;
};

export function useWriting({
  name,
  label,
  value,
  onChange,
  readOnly,
  ...field
}: {
  /** Tells this text from every other. */
  name: string;
  label: string;
  value: string;
  onChange: (words: string) => void;
  readOnly?: boolean;
  autoFocus?: boolean;
  placeholder?: string;
  rows?: number;
}): WritingState {
  const { ai } = usePart();
  const model = useModel("correct");
  const [at, setAt] = useState<WritingState["at"]>("still");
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
  // an answer comes later than it was asked for: by then the page may lay the words into another text
  const change = useRef(onChange);
  change.current = onChange;
  const here = useRef(true);
  const area = () => box.current?.querySelector("textarea") ?? null;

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
    const text = area();
    if (!text || !under.current) return;
    wear(under.current, text);
    under.current.scrollTop = text.scrollTop;
  };
  // new words may scroll the field without a scroll being told
  // biome-ignore lint/correctness/useExhaustiveDependencies: followed when the words, the marks or the state change, whatever else the page draws anew
  useLayoutEffect(follow, [value, corrected, at]);

  const finish = () => falling.current?.finish();

  const correct = async (from = 0, to = value.length) => {
    if (!ai) return;
    if (!model) return ai.setUp();
    const sent = value;
    setNo(null);
    setSaid(null);
    setAt("reading");
    const r = await ai.correct(sent.slice(from, to));
    if (!here.current) return;
    setAt("still");
    if (!r.ok) {
      const words = AI_REFUSED[r.why](r.ai ?? model.aiName);
      return setNo(r.why === "odd" && r.said ? `${words} It said: ${r.said}` : words);
    }
    if (now.current !== sent)
      return setNo("You kept writing, so nothing was changed. Click Correct again.");
    const stands = (words: string): Piece[] =>
      tokensIn(words).map((t) => ({ was: t, is: t, changed: false }));
    const pieces = [
      ...stands(sent.slice(0, from)),
      ...piecesBetween(sent.slice(from, to), r.value.text),
      ...stands(sent.slice(to)),
    ];
    if (!pieces.some((p) => p.changed)) return setSaid("Nothing to correct");
    const text = area();
    if (!box.current || !text) return;
    const next = markedAgain(corrected, pieces);
    falling.current = drop(box.current, text, pieces, () =>
      flushSync(() => {
        setSeen(next.text);
        setCorrected(next);
        change.current(next.text);
      }),
    );
    if (!falling.current) return;
    setAt("correcting");
    await falling.current.done;
    falling.current = null;
    if (here.current) setAt("still");
  };

  // a right-click on it, or on a part of it (TextMenu.tsx)
  const correctRef = useRef(correct);
  correctRef.current = correct;
  const busy = useRef(false);
  busy.current = at !== "still";
  const asks = Boolean(ai);
  useEffect(() => {
    const text = box.current?.querySelector("textarea");
    if (!text) return;
    return ownText(text, {
      ...fieldOwner(text),
      places: (from, to) => (box.current ? placesIn(box.current, text, from, to) : []),
      correct: asks
        ? (from, to) => {
            if (!busy.current) void correctRef.current(from, to);
          }
        : undefined,
    });
  }, [asks]);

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

  return {
    at,
    said,
    no,
    asks,
    model,
    corrected: corrected?.marks.length ?? 0,
    correct: () => void correct(),
    putBack: () => {
      if (!corrected) return;
      const mine = putBack(corrected);
      setCorrected(null);
      setSeen(mine);
      setPointed(null);
      onChange(mine);
    },
    area: (
      <div
        className={`mx-writing ${at}`}
        ref={box}
        onPointerMove={corrected ? point : undefined}
        onPointerLeave={() => setPointed(null)}
        onPointerDownCapture={finish}
        onKeyDownCapture={finish}
        onWheelCapture={finish}
      >
        <TextArea
          {...field}
          aria-label={label}
          aria-busy={at === "reading"}
          readOnly={readOnly}
          value={value}
          onScroll={follow}
          onChange={(e) => onChange(e.target.value)}
        />
        {corrected && (
          <div className="mx-marks" aria-hidden="true" ref={under}>
            <Marked {...corrected} />
          </div>
        )}
        {pointed && at === "still" && (
          <span className="mx-was" style={{ left: pointed.x, top: pointed.y }}>
            {pointed.was.trim() ? <s>{pointed.was}</s> : "added"}
          </span>
        )}
      </div>
    ),
  };
}

/** What stands of the last correction, and the way back to one's own words. */
export function CorrectedWords({
  of,
  disabled,
}: {
  of: Pick<WritingState, "at" | "corrected" | "putBack" | "said">;
  disabled?: boolean;
}) {
  if (of.at === "still" && of.corrected > 0)
    return (
      <span className="mx-corrected">
        <span>{of.corrected} corrected</span>
        <button
          type="button"
          className="mx-corrected-back"
          disabled={disabled}
          onClick={of.putBack}
        >
          Put mine back
        </button>
      </span>
    );
  if (of.at === "still" && of.said)
    return (
      <span className="mx-corrected" role="status">
        {of.said}
      </span>
    );
  return null;
}

/** A field on its own: a light runs round it while the AI reads, and what stands of a correction is said under it. */
export function Writing(props: Parameters<typeof useWriting>[0]) {
  const writing = useWriting(props);
  return (
    <div className={`mx-writing-box ${writing.at}`}>
      <div className="mx-writing-field">
        {writing.area}
        <div className="mx-ring" />
      </div>
      <CorrectedWords of={writing} disabled={props.readOnly} />
      {writing.no && (
        <p className="mx-refused" role="status">
          {writing.no}
        </p>
      )}
    </div>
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
