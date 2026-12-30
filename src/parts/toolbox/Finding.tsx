import { Button, type LookedAt, SKILL_AIS } from "@myux/kit";
import { type ClipboardEvent, type ReactNode, useEffect, useId, useRef } from "react";
import { figure, type Known, plural } from "./box";
import type { Finder } from "./find";
import { newsFacts } from "./News";
import type { Part } from "./read";
import { Toggle } from "./Switch";
import { Sign, type SignOf } from "./signs";

// ADD ONE, in the second layer: by its link from GitHub, by a word in the list Claude keeps, or one's own. And
// in the last layer what is to be known of a thing before any of it is in the home.

const BY = { anthropic: "Anthropic", partner: "a partner" };

export function Add({
  finder,
  what,
  onBack,
  onOwn,
}: {
  finder: Finder;
  /** "skill" or "plugin". */
  what: string;
  onBack: () => void;
  /** The way to one of one's own, where there is such. */
  onOwn?: () => void;
}) {
  const id = useId();
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => field.current?.focus({ preventScroll: true }), []);
  const { link, words, finds, looking } = finder;
  const now = looking.state === "none" ? "" : looking.key;
  const isLink = now === `link:${link.trim()}`;
  const isBusy = looking.state === "busy";
  const rest = (finds?.many ?? 0) - (finds?.offers.length ?? 0);
  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    if (finder.paste(e.clipboardData.getData("text"))) e.preventDefault();
  };
  return (
    <section className="toolbox-find" aria-label={`Add a ${what}`}>
      <button type="button" className="toolbox-back" onClick={onBack}>
        <Sign of="back" size={17} />
        Add a {what}
      </button>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (link.trim()) void finder.lookAt({ link: link.trim() });
        }}
      >
        <label className="toolbox-find-name" htmlFor={`${id}-link`}>
          Paste its link
        </label>
        <div
          className="toolbox-find-field"
          data-main
          data-now={(isLink && looking.state === "here") || undefined}
        >
          <input
            ref={field}
            id={`${id}-link`}
            type="text"
            spellCheck={false}
            placeholder="github.com/"
            value={link}
            onPaste={onPaste}
            onChange={(e) => finder.sayLink(e.target.value)}
          />
          {link.trim() !== "" && (!isLink || looking.state !== "here") && (
            <Button main type="submit" disabled={isLink && isBusy}>
              {isLink && isBusy ? "Looking…" : "Look"}
            </Button>
          )}
        </div>
      </form>
      {finds?.of !== 0 && (
        <form
          className="toolbox-find-word"
          onSubmit={(e) => {
            e.preventDefault();
            const [first] = finds?.offers ?? [];
            if (first) void finder.lookAt({ offer: first.id });
          }}
        >
          <label className="toolbox-find-name" htmlFor={`${id}-word`}>
            or find one
          </label>
          <div className="toolbox-find-field">
            <Sign of="find" size={17} />
            <input
              id={`${id}-word`}
              type="text"
              spellCheck={false}
              placeholder="A word"
              value={words}
              onPaste={onPaste}
              onChange={(e) => finder.say(e.target.value)}
            />
            {finds && (
              <small>
                {words.trim()
                  ? `${figure(finds.many)} of ${figure(finds.of)}`
                  : plural(finds.of, "plugin")}
              </small>
            )}
          </div>
        </form>
      )}
      <ul className="toolbox-rows">
        {finds?.offers.map((o) => (
          <Hit
            key={o.id}
            name={o.name}
            line={o.from}
            title={o.line}
            by={o.review ? BY[o.review] : null}
            now={now === `offer:${o.id}`}
            busy={isBusy && now === `offer:${o.id}`}
            onPress={() => void finder.lookAt({ offer: o.id })}
          />
        ))}
      </ul>
      {rest > 0 && <p className="toolbox-find-no">and {figure(rest)} more</p>}
      {onOwn && !words.trim() && (
        <>
          <p className="toolbox-find-name">or write my own</p>
          <Button className="toolbox-find-own" onClick={onOwn}>
            + New {what}
          </Button>
        </>
      )}
    </section>
  );
}

function Hit({
  name,
  line,
  title,
  by,
  now,
  busy,
  onPress,
}: {
  name: string;
  line: string;
  title?: string;
  /** Who looked at it; null, nobody. */
  by: string | null;
  now: boolean;
  busy: boolean;
  onPress: () => void;
}) {
  return (
    <li
      className="toolbox-row toolbox-hit"
      data-now={now || undefined}
      data-busy={busy || undefined}
    >
      <button
        type="button"
        className="toolbox-row-go"
        aria-current={now || undefined}
        title={title}
        onClick={onPress}
      >
        <span className="toolbox-row-name">
          {name}
          <small>{line}</small>
        </span>
        <small className="toolbox-hit-by" data-by={by ? "" : undefined}>
          {by ? `✓ ${by}` : "not reviewed"}
        </small>
      </button>
    </li>
  );
}

const NUMBERS = "it two three four five six seven eight nine ten eleven twelve".split(" ");
/** "it", "these three", "these 14". */
const these = (n: number) => (n < 2 ? "it" : `these ${NUMBERS[n - 1] ?? n}`);

/** Under the parts of what is looked at: what the chosen ones cost, and the way into the home. */
export function Take({ finder, looked }: { finder: Finder; looked: LookedAt }) {
  const { set } = looked;
  if (!set) return null;
  const cost = set.skills.filter((s) => finder.has(s.at)).reduce((n, s) => n + s.lineWords, 0);
  const skills = set.skills.map((s) => s.at);
  const hasAll = skills.every(finder.has);
  const n = finder.parts.length;
  return (
    <footer className="toolbox-take">
      {finder.no && (
        <p role="status" className="toolbox-no">
          {finder.no}
        </p>
      )}
      <span>
        <b>{figure(cost)}</b> words at every start
      </span>
      {skills.length > 1 && (
        <Button
          onClick={() =>
            finder.choose(
              hasAll
                ? finder.parts.filter((p) => !skills.includes(p))
                : [...new Set([...finder.parts, ...skills])],
            )
          }
        >
          {hasAll ? "No skill" : "All skills"}
        </Button>
      )}
      <Button main disabled={n === 0 || finder.taking} onClick={() => void finder.take()}>
        {finder.taking ? "Taking…" : looked.held ? "Take it anew" : `Take ${these(n)}`}
      </Button>
    </footer>
  );
}
/** The switch that chooses a part of what is looked at. */
export const Choose = ({ finder, part, name }: { finder: Finder; part: string; name: string }) => (
  <Toggle
    on={finder.has(part)}
    name={`Take ${name}`}
    onPress={async () => {
      finder.turn(part);
      return null;
    }}
  />
);

const LICENCE = {
  free: "You may use it and change it.",
  same: "You may use it and change it. What you hand on has to stay under the same licence.",
  own: "A licence of its own: read it first.",
  none: "Its maker has not said what you may do with it.",
};

function Fact({ sign, look, children }: { sign: SignOf; look?: boolean; children: ReactNode }) {
  return (
    <li className="toolbox-fact" data-look={look || undefined}>
      <Sign of={sign} size={19} />
      <span>{children}</span>
    </li>
  );
}

/** What is to be known before it is in the home. Amber is what wants a look of one's own. */
export function Before({
  box,
  looked,
  onPart,
}: {
  box: Known;
  looked: LookedAt;
  onPart: (part: Part) => void;
}) {
  const { set, licence, review, hides, atOnce, held, twice } = looked;
  if (!set) return null;
  const { skills, connectors, runs } = set;
  const wanting = skills.filter((s) => s.wants.length).length;
  const helpers = skills.reduce((n, s) => n + s.beside.filter((b) => b.helper).length, 0);
  const all = skills.reduce((n, s) => n + s.lineWords, 0);
  const { news } = looked;
  const [first] = hides;
  const [opened] = atOnce;
  return (
    <ul className="toolbox-facts">
      {news &&
        newsFacts(looked, news, onPart).map(({ sign, said }, i) => (
          // facts, in the one order they have
          <Fact key={i} sign={sign} look>
            {said}
          </Fact>
        ))}
      {held && !news && (
        <Fact sign="pin">
          <b>It is in your home already,</b> in <code>borrowed/{held.box}</code>. Taken anew, that
          one goes into the bin.
        </Fact>
      )}
      {twice && !news && (
        <Fact sign="lock" look>
          <b>{twice} is on in Claude already.</b> Switch it off there, or what you take here is
          there twice.
        </Fact>
      )}
      {review ? (
        <Fact sign="ok">
          <b>Reviewed by {BY[review]}</b> in just this state, says Claude's own list.
        </Fact>
      ) : (
        <Fact sign="eye" look>
          <b>Nobody reviewed it,</b> as far as Claude's own list says. Read it before you take it.
        </Fact>
      )}
      <Fact sign="paper" look={licence.kind === "own" || licence.kind === "none"}>
        <b>{licence.name || "No licence"}.</b> {LICENCE[licence.kind]}
      </Fact>
      {skills.length > 0 && (
        <Fact sign="skill">
          <b>{plural(skills.length, "skill")},</b> {figure(all)} words at every start
          {skills.length > 1 && " if you take them all"}.
        </Fact>
      )}
      {connectors.length > 0 && (
        <Fact sign="connector">
          <b>{plural(connectors.length, "connector")}.</b>
          {wanting > 0 &&
            ` ${wanting} of the ${skills.length} skills could use ${connectors.length === 1 ? "it" : "one"}.`}
        </Fact>
      )}
      {helpers > 0 && (
        <Fact sign="program" look>
          <b>{plural(helpers, "program")}</b> beside its skills, which an AI may run when it uses
          them.
        </Fact>
      )}
      {runs.length > 0 ? (
        <Fact sign="run" look>
          <b>It would run {plural(runs.length, "program")} by itself.</b> MY.UX leaves{" "}
          {runs.length === 1 ? "it" : "them"} out.{" "}
          <button type="button" onClick={() => onPart({ of: "runs" })}>
            See what
          </button>
        </Fact>
      ) : (
        !opened && (
          <Fact sign="ok">
            <b>Nothing in it runs by itself.</b>
          </Fact>
        )
      )}
      {opened && (
        <Fact sign="run" look>
          <b>
            {atOnce.length === 1 ? "One text has" : `${atOnce.length} texts have`} a program run
          </b>{" "}
          as soon as an AI opens {atOnce.length === 1 ? "it" : "one of them"}. Taken, that stays.{" "}
          <button type="button" onClick={() => onPart({ of: "file", file: opened })}>
            {atOnce.length === 1 ? "Read it" : "Read the first"}
          </button>
        </Fact>
      )}
      {first && (
        <Fact sign="eye" look>
          <b>{hides.length === 1 ? "One text hides" : `${hides.length} texts hide`} something</b>{" "}
          one does not see when reading. <i>Source</i> shows it.{" "}
          <button type="button" onClick={() => onPart({ of: "file", file: first })}>
            {hides.length === 1 ? "Read it" : "Read the first"}
          </button>
        </Fact>
      )}
      {box.here.includes("claude") && !news && (
        <Fact sign="go">
          Taken, it lies in <code>borrowed/{set.called}</code>, and Claude finds it by a shortcut at{" "}
          <code>
            ~/{SKILL_AIS[0]?.place}/{set.called}
          </code>
          .
        </Fact>
      )}
    </ul>
  );
}
