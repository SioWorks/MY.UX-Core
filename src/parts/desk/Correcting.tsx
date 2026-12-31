import type { EditorView } from "@codemirror/view";
import { AI_REFUSED, CorrectedWords, piecesBetween, useModel, usePart } from "@myux/kit";
import { useCallback, useEffect, useRef, useState } from "react";
import { correctIn, putMineBack, read, wasRead } from "./editor/corrected";

// CORRECT IN A NOTE, asked for by a right-click: the words chosen, or the paragraph, go to the AI
// under API, and nothing else of the note does. What came of it stands at the note's foot. Nothing
// reaches the file but by Save.

export function useCorrecting(view: EditorView | null, path: string | null) {
  const { ai } = usePart();
  const model = useModel("correct");
  /** The editor whose words are read; shown while it is the one on screen, for its light goes with it. */
  const [reading, setReading] = useState<EditorView | null>(null);
  const [count, setCount] = useState(0);
  const [said, setSaid] = useState<{ words: string; no: boolean } | null>(null);
  const now = useRef(view);
  now.current = view;
  /** The editor whose words are read now: one correction at a time. */
  const busy = useRef<EditorView | null>(null);
  useEffect(() => {
    void path;
    setSaid(null);
  }, [path]);

  const correct = useCallback(
    async (from: number, to: number) => {
      const asked = now.current;
      if (!ai || !asked || busy.current === asked) return;
      if (!model) return ai.setUp();
      const words = asked.state.doc.sliceString(from, to);
      setSaid(null);
      setReading(asked);
      busy.current = asked;
      read(asked, from, to);
      const r = await ai.correct(words);
      if (busy.current === asked) busy.current = null;
      // another note, or another tab, opened meanwhile: nothing of this one is written there
      setReading((r) => (r === asked ? null : r));
      if (now.current !== asked) return;
      const place = wasRead(asked);
      const no = (why: string) => setSaid({ words: why, no: true });
      if (!r.ok) {
        const why = AI_REFUSED[r.why](r.ai ?? model.aiName);
        return no(r.why === "odd" && r.said ? `${why} It said: ${r.said}` : why);
      }
      if (!place) return no("You kept writing there, so nothing was changed.");
      const pieces = piecesBetween(words, r.value.text);
      if (!pieces.some((p) => p.changed))
        return setSaid({ words: "Nothing to correct", no: false });
      correctIn(asked, place.from, pieces);
    },
    [ai, model],
  );
  /** Told by the editor whenever it changes; what was said of the last correction goes with the next word written. */
  const onCorrected = useCallback((places: number, typed: boolean) => {
    setCount(places);
    if (typed) setSaid(null);
  }, []);
  const isReading = reading !== null && reading === view;
  return { asks: Boolean(ai), reading: isReading, count, said, correct, onCorrected };
}

export function CorrectedFoot({
  of: { reading, count, said },
  view,
}: {
  of: ReturnType<typeof useCorrecting>;
  view: EditorView | null;
}) {
  if (reading) return <span className="desk-reading">Reading</span>;
  if (said?.no)
    return (
      <span className="mx-corrected desk-no" role="status">
        {said.words}
      </span>
    );
  return (
    <CorrectedWords
      of={{
        at: "still",
        corrected: count,
        said: said?.words ?? null,
        putBack: () => view && putMineBack(view),
      }}
    />
  );
}
