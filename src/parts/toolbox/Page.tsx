import { AI_REFUSED, Button, useAsked, useModel, usePart } from "@myux/kit";
import { useEffect, useRef, useState } from "react";
import { AgainButton, useAgain } from "./Again";
import { type Known, type Shown, sentences, shelvesOf, shownAt, useToolbox } from "./box";
import { Shelves } from "./Shelves";
import { Side } from "./Side";
import { findSkill } from "./Skill";
import { Sign } from "./signs";

// THE PAGE: the shelves (take A of the overview), what is looked at beside them, and on top a sentence to
// try: the person's own AI says which skill it would open, and that one is looked at.

/** What was looked at last, kept while other pages are. */
let lastShown: { home: string; shown: Shown | null } | null = null;

/** What is there still: a skill or a plugin taken away while it was looked at makes way for the whole. */
function still(box: Known, shown: Shown | null): Shown | null {
  if (shown?.of === "skill") return findSkill(box, shown.set, shown.name) ? shown : null;
  if (shown?.of === "shelf") return shelvesOf(box).some((s) => s.id === shown.id) ? shown : null;
  return shown;
}

export function ToolboxPage() {
  const { box, again } = useToolbox();
  const news = useAgain();
  const { home, ai } = usePart();
  const model = useModel("skill");
  const [wanted, setWanted] = useState<Shown | null>(
    lastShown?.home === home.key ? lastShown.shown : null,
  );
  const [sentence, setSentence] = useState("");
  /** The sentence tried last opens nothing. */
  const [none, setNone] = useState(false);
  const [asking, setAsking] = useState(false);
  const [no, setNo] = useState<string | null>(null);
  const side = useRef<HTMLElement>(null);
  const show = (shown: Shown | null) => {
    setWanted(shown);
    setNone(false);
    setNo(null);
    lastShown = { home: home.key, shown };
    // in a narrow window it stands under the shelves: the page goes to it
    if (shown && shown.of !== "shelf")
      requestAnimationFrame(() => {
        const top = side.current?.getBoundingClientRect().top ?? 0;
        if (top > window.innerHeight * 0.5)
          side.current?.scrollIntoView({ block: "start", behavior: "smooth" });
      });
  };
  // asked for by the menu at the tab or on the deck
  const asked = useAsked();
  const reached = useRef<number | null>(null);
  useEffect(() => {
    if (!asked || reached.current === asked.at) return;
    reached.current = asked.at;
    const shown = shownAt(asked.place);
    if (shown) {
      setWanted(shown);
      setNone(false);
      lastShown = { home: home.key, shown };
    }
  }, [asked, home.key]);
  if (!box) return null;

  const ask = async (words: string) => {
    if (!ai || !words.trim() || asking) return;
    if (!model) return ai.setUp();
    setAsking(true);
    setNo(null);
    const r = await ai.opens(words);
    setAsking(false);
    if (!r.ok) return setNo(AI_REFUSED[r.why](r.ai ?? model.aiName));
    show(r.value && { of: "skill", ...r.value });
    setNone(r.value === null);
  };
  const shown = none ? null : still(box, wanted);
  return (
    <div className="toolbox-page">
      <div className="toolbox-top">
        <form
          className="toolbox-say"
          onSubmit={(e) => {
            e.preventDefault();
            void ask(sentence);
          }}
        >
          <Sign of="go" size={21} />
          <input
            type="text"
            spellCheck={false}
            aria-label="What would you say?"
            placeholder="What would you say?"
            value={sentence}
            onChange={(e) => {
              setSentence(e.target.value);
              setNo(null);
            }}
          />
          {no && (
            <small role="status" className="toolbox-no">
              {no}
            </small>
          )}
          {!no && !sentence && news.said && (
            <small role="status" className="toolbox-news">
              {news.said}
            </small>
          )}
          {!no &&
            !sentence &&
            !news.said &&
            sentences(box).map((words) => (
              <button
                key={words}
                type="button"
                className="toolbox-try"
                disabled={asking}
                onClick={() => {
                  setSentence(words);
                  void ask(words);
                }}
              >
                {words}
              </button>
            ))}
          {sentence && (
            <Button
              main
              type="submit"
              disabled={asking || !sentence.trim()}
              title={
                model
                  ? `${model.aiName}, ${model.name}, is sent the sentence and every line`
                  : undefined
              }
            >
              {asking ? "Asking…" : "Which one opens?"}
            </Button>
          )}
        </form>
        <AgainButton busy={news.busy} onPress={() => void news.look()} />
      </div>
      <div
        className="toolbox-ground"
        data-wide={shown?.of === "skill" || shown?.of === "new" || undefined}
      >
        <Shelves box={box} shown={shown} asking={asking} onShow={show} />
        <aside ref={side} className="toolbox-side" aria-label="Looked at">
          <Side
            box={box}
            shown={shown}
            none={none}
            onShow={show}
            onMade={(folder) => {
              again();
              show({ of: "skill", set: null, name: folder });
            }}
          />
        </aside>
      </div>
    </div>
  );
}
