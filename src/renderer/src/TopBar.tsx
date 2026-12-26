import { Label } from "@myux/kit";
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";

// THE TOP BAR, in capsules: the mark; the places in a glass bar, each its icon
// and its name, the one you are in held by a glowing curve that hangs beneath
// it and glides to the next on a spring; the time; the API; the look; the home. And the
// head every page opens with: a large title, a line under it.

export type Tab = {
  id: string;
  name: string;
  current: boolean;
  open: () => void;
  count?: ReactNode;
  /** Its icon; a tab without one shows its first letter. */
  icon?: ReactNode;
};

/** The curve that holds the place you are in: its width, its depth — a dip, no wider than a place. */
const BUMP = { width: 92, depth: 16 };
const CURVE = `M0,1.5 C${BUMP.width * 0.2},1.5 ${BUMP.width * 0.2},${BUMP.depth} ${BUMP.width / 2},${BUMP.depth} C${BUMP.width * 0.8},${BUMP.depth} ${BUMP.width * 0.8},1.5 ${BUMP.width},1.5`;

/** The places, in a glass bar; the curve under the one you are in follows it. */
function Places({ tabs }: { tabs: Tab[] }) {
  const bar = useRef<HTMLElement>(null);
  const [at, setAt] = useState<number | null>(null);
  const current = tabs.find((t) => t.current)?.id ?? null;
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new place, or a place more or fewer, moves the curve
  useLayoutEffect(() => {
    const place = () => {
      const tab = bar.current?.querySelector<HTMLElement>('[aria-current="page"]');
      setAt(tab ? tab.offsetLeft + tab.offsetWidth / 2 - BUMP.width / 2 : null);
    };
    place();
    const watch = new ResizeObserver(place);
    if (bar.current) watch.observe(bar.current);
    return () => watch.disconnect();
  }, [current, tabs.length]);
  return (
    <nav className="shell-bar" aria-label="MY.UX" ref={bar}>
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          className="shell-tab"
          aria-current={tab.current ? "page" : undefined}
          onClick={tab.open}
        >
          <span className="shell-tab-icon" aria-hidden="true">
            {tab.icon ?? <span className="shell-tab-letter">{tab.name.slice(0, 1)}</span>}
          </span>
          {tab.name}
          {tab.count}
        </button>
      ))}
      {at !== null && (
        <svg
          className="shell-bump"
          aria-hidden="true"
          width={BUMP.width}
          height={BUMP.depth + 2}
          viewBox={`0 0 ${BUMP.width} ${BUMP.depth + 2}`}
          style={{ transform: `translateX(${at}px)` }}
        >
          <path className="fill" d={`${CURVE} L${BUMP.width},0 L0,0 Z`} />
          <path key={current} className="edge" d={CURVE} />
        </svg>
      )}
    </nav>
  );
}

const pad = (n: number) => String(n).padStart(2, "0");

function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

/** Good morning, afternoon or evening, by the clock. */
export function useGreeting(): string {
  const hour = useNow().getHours();
  if (hour < 5 || hour >= 18) return "Good evening";
  return hour < 12 ? "Good morning" : "Good afternoon";
}

export function TopBar({
  home,
  tabs,
  api,
  look,
}: {
  home?: string;
  tabs?: Tab[];
  api?: ReactNode;
  look?: ReactNode;
}) {
  const now = useNow();
  return (
    <header className="shell-top">
      <div className="shell-cap shell-brand">
        <span className="shell-logo" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M6.5 16.5v-9l5.5 5.5 5.5-5.5v9"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
        <b>MY.UX</b>
      </div>
      {tabs && <Places tabs={tabs} />}
      <div className="shell-cap shell-clock">
        <b>{`${pad(now.getHours())}:${pad(now.getMinutes())}`}</b>
        <small>
          {now.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}
        </small>
      </div>
      {api}
      {look}
      {home && (
        <div className="shell-cap shell-home">
          <span className="shell-home-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <b>{home}</b>
        </div>
      )}
    </header>
  );
}

export function PageHead({
  label,
  live,
  title,
  children,
}: {
  label?: string;
  live?: boolean;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="shell-head">
      {label && <Label live={live}>{label}</Label>}
      <h1>{title}</h1>
      {children && <p>{children}</p>}
    </div>
  );
}
