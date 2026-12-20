import type { Look, PartContext } from "@myux/kit";
import { applyLook, Count, hueOfPicture, onSystemMode, Panel } from "@myux/kit";
import { parts as listed } from "@myux/parts";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { PartReact } from "../../kit/part";
import type { Choices } from "../../shared/bridge";
import { LookMenu, type Pictured } from "./LookMenu";
import { myux } from "./myux";
import { type Part, partsOf } from "./plug/cards";
import { PartFrame, Quiet } from "./plug/PartFrame";
import { PageHead, TopBar, useGreeting } from "./TopBar";

// THE SHELL, with a home: the top bar with a tab for the deck, for every part
// that is on, and for the parts page; the rail with the look; the deck with a
// greeting and a tile for every part that is on; each part's pages; the parts
// page with their switches.

type Where = { to: "deck" } | { to: "parts" } | { to: "part"; id: string; page: string };
type Fitting = Extract<Part, { fits: true }>;

const line = {
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};
/** The shell's own places' icons. */
const ICONS = {
  deck: (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" {...line} />
    </svg>
  ),
  parts: (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="4" y="4" width="7" height="7" rx="2" {...line} />
      <rect x="13" y="13" width="7" height="7" rx="2" {...line} />
      <path d="M13 7.5h7M7.5 13v7" {...line} />
    </svg>
  ),
};

const PARTS = partsOf(listed);
const FITTING = PARTS.filter((p): p is Fitting => p.fits);

function contextOf(part: Fitting, home: string, go: (where: Where) => void): PartContext {
  const { card, definition } = part;
  const first = definition.pages[0]?.id ?? "";
  return {
    card,
    home: { name: home },
    notes: card.needs.includes("notes")
      ? { ...myux.notes, brains: myux.brains, onChange: myux.onChange }
      : undefined,
    open: (page) => go({ to: "part", id: card.id, page: page ?? first }),
    leave: () => go({ to: "deck" }),
  };
}

/** Where the pointer last pressed: a new look washes out from there. */
const pointer = { x: 0, y: 0 };
window.addEventListener(
  "pointerdown",
  (e) => Object.assign(pointer, { x: e.clientX, y: e.clientY }),
  {
    capture: true,
  },
);
const washes = () =>
  Boolean(document.startViewTransition) && !matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A move between places keeps its place: the browser carries the change across, unless motion is reduced. */
function moving(change: () => void): void {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!reduced && document.startViewTransition) document.startViewTransition(change);
  else change();
}

export function Workbench({ home }: { home: string }) {
  const [choices, setChoices] = useState<Choices | null>(null);
  const [where, setWhere] = useState<Where>({ to: "deck" });
  const go = useCallback((next: Where) => moving(() => setWhere(next)), []);

  useEffect(() => {
    void myux.choices.read().then((r) => r.ok && setChoices(r.value));
  }, []);

  // The look is laid on the page as it is chosen; left to the computer, it follows the computer.
  const look = choices?.look;

  // The picture behind, read from the home; Auto takes its colour from it.
  const [pictured, setPictured] = useState<Pictured | null>(null);
  const picturePath = look?.picture ?? null;
  useEffect(() => {
    if (!picturePath) {
      setPictured(null);
      return;
    }
    let gone = false;
    void myux.look.picture(picturePath).then((r) => {
      if (!r.ok || gone) return;
      const image = new Image();
      image.onload = () =>
        !gone && setPictured({ path: picturePath, url: r.value, hue: hueOfPicture(image) });
      image.src = r.value;
    });
    return () => {
      gone = true;
    };
  }, [picturePath]);

  const hue = pictured?.path === picturePath ? (pictured?.hue ?? null) : null;
  const hueRef = useRef(hue);
  hueRef.current = hue;
  useEffect(() => {
    if (!look) return;
    applyLook(look, hue);
    return look.mode === "system" ? onSystemMode(() => applyLook(look, hue)) : undefined;
  }, [look, hue]);

  // Each choice builds on the one before it, even before that one is saved; only the last answer stands.
  const lookNow = useRef<Look | null>(null);
  lookNow.current ??= look ?? null;
  const asked = useRef(0);
  const choose = useCallback(async (change: Partial<Look>) => {
    if (!lookNow.current) return;
    const next = { ...lookNow.current, ...change };
    lookNow.current = next;
    const mine = ++asked.current;
    const show = () => setChoices((c) => (c ? { ...c, look: next } : c));
    // a new colour, or light and dark, washes across the window from where it was chosen
    if (("palette" in change || "mode" in change) && washes()) {
      const root = document.documentElement;
      root.style.setProperty("--mx-x", `${pointer.x}px`);
      root.style.setProperty("--mx-y", `${pointer.y}px`);
      root.classList.add("mx-reveal");
      const wash = document.startViewTransition(() => {
        flushSync(show);
        applyLook(next, hueRef.current);
      });
      void wash.finished.finally(() => root.classList.remove("mx-reveal"));
    } else {
      show();
    }
    const r = await myux.choices.setLook(next);
    if (r.ok && mine === asked.current) setChoices(r.value);
  }, []);
  const greeting = useGreeting();

  // The switch moves at once; what the engine wrote into my.ux.json then stands.
  const switchPart = useCallback(async (id: string, on: boolean) => {
    setChoices((c) =>
      c
        ? { ...c, off: on ? c.off.filter((o) => o !== id) : [...new Set([...c.off, id])].sort() }
        : c,
    );
    const r = await myux.choices.switchPart(id, on);
    if (r.ok) setChoices(r.value);
    else void myux.choices.read().then((back) => back.ok && setChoices(back.value));
  }, []);

  const on = useMemo(() => FITTING.filter((p) => !choices?.off.includes(p.card.id)), [choices]);
  const contexts = useMemo(
    () => new Map(on.map((p) => [p.card.id, contextOf(p, home, go)])),
    [on, home, go],
  );

  if (!choices) return null;

  const current = where.to === "part" ? on.find((p) => p.card.id === where.id) : undefined;
  const page =
    current && where.to === "part"
      ? current.definition.pages.find((pg) => pg.id === where.page)
      : undefined;

  const tabs = [
    {
      id: "deck",
      name: "Deck",
      icon: ICONS.deck,
      current: where.to === "deck",
      open: () => go({ to: "deck" }),
    },
    ...on.map(({ card, definition }) => ({
      id: card.id,
      name: card.name,
      icon: definition.icon,
      current: where.to === "part" && where.id === card.id,
      open: () => go({ to: "part", id: card.id, page: definition.pages[0]?.id ?? "" }),
      count: definition.Badge && (
        <Quiet>
          <PartReact.Provider value={contexts.get(card.id) ?? null}>
            <definition.Badge />
          </PartReact.Provider>
        </Quiet>
      ),
    })),
    {
      id: "parts",
      name: "Parts",
      icon: ICONS.parts,
      current: where.to === "parts",
      open: () => go({ to: "parts" }),
      count: <Count>{FITTING.length}</Count>,
    },
  ];

  return (
    <>
      {pictured && (
        <>
          <div
            className="shell-picture"
            aria-hidden="true"
            style={{
              backgroundImage: `url("${pictured.url}")`,
              filter: `blur(${choices.look.soft * 24}px)`,
            }}
          />
          <div
            className="shell-quiet"
            aria-hidden="true"
            style={{ opacity: choices.look.quiet * 0.9 }}
          />
        </>
      )}
      <div className="shell-frame" data-pictured={pictured?.path}>
        <TopBar
          home={home}
          tabs={tabs}
          look={
            <LookMenu
              look={choices.look}
              pictured={pictured}
              onLook={(change) => void choose(change)}
              onChoosePicture={() => {
                void myux.look.choosePicture().then((r) => {
                  if (r.ok && r.value) void choose({ picture: r.value });
                });
              }}
            />
          }
        />
        <div className="shell-page">
          {where.to === "deck" && (
            <>
              <PageHead title={greeting}>
                {home} · {on.length} {on.length === 1 ? "part" : "parts"} on
              </PageHead>
              <section className="shell-deck" aria-label="Deck">
                {on.map(({ card, definition: { Tile, wide } }, i) => (
                  <Panel
                    key={card.id}
                    as="article"
                    aria-label={card.name}
                    data-part={card.id}
                    className={wide ? "wide" : undefined}
                    title={card.name}
                    order={i}
                  >
                    <PartFrame name={card.name} onSwitchOff={() => switchPart(card.id, false)}>
                      <PartReact.Provider value={contexts.get(card.id) ?? null}>
                        <Tile />
                      </PartReact.Provider>
                    </PartFrame>
                  </Panel>
                ))}
              </section>
            </>
          )}

          {where.to === "part" && current && page && (
            <>
              <h1 className="mx-quiet">{`${current.card.name} — ${page.title}`}</h1>
              <section
                className="shell-part"
                aria-label={current.card.name}
                data-part={current.card.id}
              >
                <PartFrame
                  key={`${current.card.id}/${page.id}`}
                  name={current.card.name}
                  onSwitchOff={() => {
                    go({ to: "deck" });
                    void switchPart(current.card.id, false);
                  }}
                >
                  <PartReact.Provider value={contexts.get(current.card.id) ?? null}>
                    <page.Page />
                  </PartReact.Provider>
                </PartFrame>
              </section>
            </>
          )}

          {where.to === "parts" && (
            <>
              <PageHead label="Parts" title="What this MY.UX holds">
                What is switched off is written into my.ux.json, and travels with the home.
              </PageHead>
              <Panel
                aria-label="Parts"
                label="Every part"
                title={`${PARTS.length} found, ${FITTING.length} fit`}
              >
                <ul className="shell-parts">
                  {PARTS.map((part) =>
                    part.fits ? (
                      <li key={part.card.id} data-part={part.card.id}>
                        <label className="shell-switch">
                          <input
                            type="checkbox"
                            checked={!choices.off.includes(part.card.id)}
                            onChange={(e) => switchPart(part.card.id, e.target.checked)}
                          />
                          {part.card.name}
                        </label>
                        <span className="version">{part.card.version}</span>
                        <span className="why">
                          needs {part.card.needs.join(", ") || "nothing"} · runs on{" "}
                          {part.card.runs.join(" and ")}
                        </span>
                        <span
                          className={`mx-pill ${choices.off.includes(part.card.id) ? "" : "good"}`}
                        >
                          {choices.off.includes(part.card.id) ? "off" : "on"}
                        </span>
                      </li>
                    ) : (
                      <li key={part.name}>
                        <span style={{ gridColumn: "1 / 4" }}>
                          {part.name} does not fit: {part.why}
                        </span>
                        <span className="mx-pill needs">not loaded</span>
                      </li>
                    ),
                  )}
                </ul>
              </Panel>
            </>
          )}
        </div>
      </div>
    </>
  );
}
