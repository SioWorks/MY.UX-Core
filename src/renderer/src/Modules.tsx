import { Button, Field, type Module, Panel, Pill, REFUSED, type Refusal } from "@myux/kit";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import type { Choices } from "../../shared/bridge";
import { relativeImport } from "../../shared/links";
import "./modules.css";
import { type Standing, standingOf, unwriteModule, writeModule } from "./adding";
import type { Part } from "./plug/cards";
import { Quiet } from "./plug/PartFrame";

// THE MODULES PAGE: one list of what this MY.UX holds — what is built in, what may be added to
// the Desk, what does not fit and why — and beside it the one chosen. A module says what it is,
// what it adds to the home, and how it is used, before "+ Add to home" writes anything. What is
// switched off or added is kept in my.ux.json, and travels with the home.

type Fitting = Extract<Part, { fits: true }>;
type Done = { ok: true } | { ok: false; reason: Refusal };
type Pressed = {
  onSwitch: (id: string, on: boolean) => void;
  onAdded: (id: string, added: boolean) => Promise<Done>;
  /** Opens a note where notes are shown; absent while no part that shows notes is on. */
  onShow?: (path: string) => void;
};

const line = {
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};
const sign = (d: string) => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d={d} {...line} />
  </svg>
);
const BRAIN = sign(
  "M3.5 7A1.5 1.5 0 0 1 5 5.5h4l2 2h8A1.5 1.5 0 0 1 20.5 9v8.5A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5z",
);
const NOTE = sign("M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6");
const READ = sign("M4.5 12a7.5 7.5 0 1 0 15 0 7.5 7.5 0 1 0-15 0M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0");

export function Modules({
  parts,
  choices,
  ...pressed
}: { parts: Part[]; choices: Choices } & Pressed) {
  const fitting = parts.filter((p): p is Fitting => p.fits);
  const builtIn = fitting.filter((p) => !p.definition.module);
  const offered = fitting.filter((p) => p.definition.module);
  const others = parts.filter((p) => !p.fits);
  const isOn = (p: Fitting) =>
    p.definition.module ? choices.added.includes(p.card.id) : !choices.off.includes(p.card.id);
  const [chosen, setChosen] = useState(
    () => (offered.find((p) => !isOn(p)) ?? offered[0] ?? builtIn[0])?.card.id,
  );
  const open = fitting.find((p) => p.card.id === chosen);

  const row = (p: Fitting) => (
    <li key={p.card.id} data-part={p.card.id}>
      <button
        type="button"
        className="shell-module"
        aria-pressed={p === open}
        onClick={() => setChosen(p.card.id)}
      >
        <span className="shell-module-sign">{p.definition.icon ?? p.card.name.slice(0, 1)}</span>
        <span className="shell-module-name">
          <b className="shell-module-title">{p.card.name}</b>
          <small className="shell-module-line">{p.definition.module?.what ?? p.card.what}</small>
        </span>
        {isOn(p) && (
          <span className="shell-module-on">
            <span className="mx-quiet">{p.definition.module ? "added" : "on"}</span>
          </span>
        )}
      </button>
    </li>
  );

  return (
    <div className="shell-modules">
      <Panel aria-label="Modules" className="shell-modules-list">
        <h2 className="shell-modules-title">Modules</h2>
        <h3 className="shell-modules-group">Built in</h3>
        <ul>{builtIn.map(row)}</ul>
        {offered.length > 0 && (
          <>
            <h3 className="shell-modules-group">For the Desk</h3>
            <ul>{offered.map(row)}</ul>
          </>
        )}
        {others.length > 0 && (
          <ul className="shell-modules-others">
            {others.map(
              (p) =>
                !p.fits && (
                  <li key={p.name}>
                    {p.name} does not fit: {p.why}
                  </li>
                ),
            )}
          </ul>
        )}
      </Panel>
      {open?.definition.module ? (
        <ModulePage
          key={open.card.id}
          part={open}
          module={open.definition.module}
          added={isOn(open)}
          {...pressed}
        />
      ) : (
        open && (
          <Panel aria-label={open.card.name} className="shell-module-page" order={1}>
            <Top part={open} what={open.card.what}>
              <label className="shell-switch">
                <input
                  type="checkbox"
                  aria-label={open.card.name}
                  checked={isOn(open)}
                  onChange={(e) => pressed.onSwitch(open.card.id, e.target.checked)}
                />
                {isOn(open) ? "On" : "Off"}
              </label>
            </Top>
            <p className="shell-module-stays">
              Version {open.card.version} · needs {open.card.needs.join(", ") || "nothing"} · runs
              on {open.card.runs.join(" and ")}
            </p>
          </Panel>
        )
      )}
    </div>
  );
}

function Top({ part, what, children }: { part: Fitting; what: string; children: ReactNode }) {
  return (
    <header className="shell-module-top">
      <span className="shell-module-big">{part.definition.icon ?? part.card.name.slice(0, 1)}</span>
      <div>
        <h1>{part.card.name}</h1>
        <p>{what}</p>
      </div>
      <div className="shell-module-do">{children}</div>
    </header>
  );
}

/** The module's line as it will stand in AGENTS.md: its own words, so a module that breaks here takes nothing else with it. */
function Line({ module, rules }: { module: Module; rules: string }) {
  return <code>{module.line(`@${relativeImport("AGENTS.md", rules)}`)}</code>;
}

/** One module: what it is, what it adds, how it is used; added to the home, and taken out. */
function ModulePage({
  part,
  module,
  added: chosen,
  onAdded,
  onShow,
}: { part: Fitting; module: Module; added: boolean } & Pressed) {
  const [standing, setStanding] = useState<Standing | null>(null);
  const [brain, setBrain] = useState(module.brain);
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  const look = useCallback(() => standingOf(module).then(setStanding), [module]);
  useEffect(() => void look(), [look]);
  if (!standing) return <Panel className="shell-module-page" order={1} />;

  const there = standing.rules;
  // its brain deleted, there is nothing of it left in the home: it is offered anew
  const added = chosen && there !== null;
  const rules = there ?? `brains/${brain.trim() || module.brain}/${module.rules.name}`;
  const holder = rules.split("/")[1] ?? "";

  const act = async (what: () => Promise<Done>, to: boolean) => {
    setBusy(true);
    setRefused(null);
    try {
      const wrote = await what();
      const r = wrote.ok ? await onAdded(part.card.id, to) : wrote;
      if (!r.ok) setRefused(REFUSED[r.reason]);
      await look();
    } catch {
      setRefused(REFUSED.computer);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel aria-label={part.card.name} className="shell-module-page" order={1}>
      <Top part={part} what={module.what}>
        {added ? (
          <>
            <Pill tone="good">Added</Pill>
            <Button
              disabled={busy}
              onClick={() => void act(() => unwriteModule(module, part.card.name), false)}
            >
              Take it out
            </Button>
            {there && onShow && (
              <Button main onClick={() => onShow(there)}>
                Open in the Desk
              </Button>
            )}
          </>
        ) : (
          <Button
            main
            disabled={busy || !(there || brain.trim())}
            onClick={() => void act(() => writeModule(module, part.card.name, brain.trim()), true)}
          >
            + Add to home
          </Button>
        )}
      </Top>
      {refused && (
        <p className="shell-module-refused" role="status">
          {refused}
        </p>
      )}
      <div className="shell-module-two">
        <section aria-label="What it adds to your home">
          <h2>{added ? "What it added to your home" : "What it adds to your home"}</h2>
          <ul className="shell-module-adds">
            <li>
              <span>{BRAIN}</span>
              <div>
                <b>{module.brainFor}</b>
                {there ? (
                  <small>{added ? holder : `${holder}, there already`}</small>
                ) : (
                  <Field
                    aria-label="The brain's name"
                    value={brain}
                    onChange={(e) => {
                      setBrain(e.target.value);
                      setRefused(null);
                    }}
                  />
                )}
              </div>
            </li>
            <li>
              <span>{NOTE}</span>
              <div>
                <b>{module.rules.name}</b>
                <small>{there && !added ? "there already" : module.rules.what}</small>
              </div>
            </li>
            <li>
              <span>{READ}</span>
              <div>
                <b>One line in AGENTS.md</b>
                <small>
                  {standing.line && !added ? "there already" : "so that any AI knows those rules"}
                </small>
                <Quiet>
                  <Line module={module} rules={rules} />
                </Quiet>
              </div>
            </li>
          </ul>
        </section>
        {module.Picture && (
          <div className="shell-module-picture" aria-hidden="true" inert>
            <Quiet>
              <module.Picture />
            </Quiet>
          </div>
        )}
      </div>
      <section aria-label="How it works">
        <h2>How it works</h2>
        <ol className="shell-module-guide">
          {module.guide.map((step, i) => (
            <li key={step.title}>
              <i>{i + 1}</i>
              <b className="shell-module-step">{step.title}</b>
              <p className="shell-module-said">{step.text}</p>
            </li>
          ))}
        </ol>
        <p className="shell-module-stays">{module.stays}</p>
      </section>
    </Panel>
  );
}
