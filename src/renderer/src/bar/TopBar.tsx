import { Label } from "@myux/kit";
import {
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { type Opened, useOverBar } from "./pointer";
import { usePour } from "./usePour";

// THE TOP BAR, one frame across the window. At its beginning the person's own picture — MY.UX's
// mark, until they choose one — in a ring that fills with the day; the name, and the arrow that
// folds the bar behind it. Then the places, the time, the API, the look, the home. Under the place
// you are in the frame dips; where the pointer rests on another, the dip glides there and pours
// down into its menu: one outline, never a card beside it (bar/). And the head a page opens with.

/** What stands in the pour when its place is open. */
export type MenuOf = {
  label: string;
  /** More room for it; `whole`, all the bar has. */
  wide?: boolean | "whole";
  content: ReactNode;
};

/** A place: pressed, it opens; the pointer resting on it opens its menu. */
export type Tab = {
  id: string;
  name: string;
  current: boolean;
  open: () => void;
  count?: ReactNode;
  /** Its icon; a tab without one shows its first letter. */
  icon?: ReactNode;
  menu?: MenuOf;
};

/** What stands at the bar's end: pressed, its menu opens and stays. */
export type End = {
  id: string;
  name: string;
  icon: ReactNode;
  /** A small sign after the name. */
  mark?: ReactNode;
  menu: MenuOf;
};

const WIDTH = 400;
const WIDE = 460;
/** More than any bar has: it is given what there is (`standAt`). */
const WHOLE = 9999;

/** The home's sign, a folder. */
export const HOME_SIGN = (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
  </svg>
);

/** MY.UX's own mark. */
export const MARK = (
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
);

const NAME = (
  <>
    <b>MY.UX</b>
    <span className="shell-workshop">Workshop</span>
  </>
);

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

/** Whether the bar is folded, kept on this computer. */
const FOLD_KEY = "myux.bar.folded";
const YOU = "you";
const ITSELF = "itself";
const HOME = "home";

export function TopBar({
  tabs,
  ends = [],
  you,
  itself,
  opened = null,
  onOpened = () => undefined,
}: {
  tabs?: Tab[];
  ends?: End[];
  /** The person's own picture, as the window shows it, and the menu where it is chosen. */
  you?: { picture: string | null; menu: MenuOf };
  /** MY.UX itself, at its name: its version, and whether a newer one is known. */
  itself?: { isNew: boolean; menu: MenuOf };
  opened?: Opened;
  onOpened?: (opened: Opened) => void;
}) {
  const now = useNow();
  const bar = useRef<HTMLElement>(null);
  const [folded, setFolded] = useState(
    () => Boolean(tabs) && localStorage.getItem(FOLD_KEY) === "true",
  );
  const [peeks, setPeeks] = useState(false);
  // a menu needs the bar it comes out of
  const shut = folded && !peeks && !opened;
  const { quiet } = useOverBar(bar, { opened, onOpened, folded, peeks, onPeeks: setPeeks });

  // the menu that closes stays in sight until it is gone
  const [last, setLast] = useState<string | null>(null);
  const openId = opened?.id ?? null;
  if (openId && openId !== last) setLast(openId);
  const shownId = openId ?? last;
  const shown =
    shownId === YOU
      ? you?.menu
      : shownId === ITSELF
        ? itself?.menu
        : [...(tabs ?? []), ...ends].find((s) => s.id === shownId)?.menu;
  const current = tabs?.find((t) => t.current)?.id ?? null;
  usePour(bar, {
    open: shown ? openId : null,
    current,
    folded: shut,
    onGone: useCallback(() => setLast(null), []),
  });

  const segment = useCallback(
    (id: string) => bar.current?.querySelector<HTMLElement>(`[data-segment="${id}"]`) ?? null,
    [],
  );
  const close = useCallback(() => {
    if (openId) quiet(segment(openId));
    onOpened(null);
  }, [openId, quiet, segment, onOpened]);

  // a press elsewhere, or Esc, closes it; asked for by the keys, the place it came from has them again
  useEffect(() => {
    if (!openId) return;
    const away = (e: globalThis.MouseEvent) => {
      const at = e.target instanceof Element ? e.target : null;
      if (!at || !bar.current?.contains(at) || !at.closest("[data-segment], .shell-pour"))
        onOpened(null);
    };
    const keys = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (bar.current?.querySelector(".shell-pour")?.contains(document.activeElement))
        segment(openId)?.focus();
      close();
    };
    window.addEventListener("mousedown", away);
    window.addEventListener("keydown", keys);
    return () => {
      window.removeEventListener("mousedown", away);
      window.removeEventListener("keydown", keys);
    };
  }, [openId, onOpened, close, segment]);

  /** Opened by the keys, the menu has them as soon as it is there. */
  const byKeys = useRef(false);
  useLayoutEffect(() => {
    if (openId && byKeys.current) bar.current?.querySelector<HTMLElement>(".shell-pour")?.focus();
    byKeys.current = false;
  }, [openId]);
  const press = (id: string) => (e: MouseEvent) => {
    if (openId === id && opened?.held) close();
    else {
      byKeys.current = e.detail === 0;
      onOpened({ id, held: true });
    }
  };
  const down = (id: string) => (e: KeyboardEvent) => {
    if (e.key !== "ArrowDown") return;
    e.preventDefault();
    byKeys.current = true;
    onOpened({ id, held: true });
  };
  const fold = () => {
    const next = !folded;
    localStorage.setItem(FOLD_KEY, String(next));
    onOpened(null);
    setPeeks(false);
    setFolded(next);
    // folded under the pointer it stays folded, until the pointer has been away
    quiet(next ? bar.current : null);
  };

  const minutes = now.getHours() * 60 + now.getMinutes();
  const picture = you?.picture ? <img src={you.picture} alt="" /> : MARK;
  const ring = { style: { "--day": `${(minutes / 14.4).toFixed(1)}%` } as React.CSSProperties };
  const opens = (id: string, menu: MenuOf | undefined) =>
    menu
      ? {
          "data-segment": id,
          "aria-haspopup": "dialog" as const,
          "aria-expanded": openId === id,
          onKeyDown: down(id),
        }
      : {};

  return (
    <header className="shell-top" ref={bar} data-folded={shut || undefined}>
      <svg className="shell-ground" aria-hidden="true">
        <path className="fill" />
        <path className="edge" />
        <path className="light" />
      </svg>
      <div className="shell-row">
        <div className="shell-name" data-unfolds="">
          {itself ? (
            <button
              type="button"
              className="shell-itself"
              {...opens(ITSELF, itself.menu)}
              onClick={press(ITSELF)}
            >
              {NAME}
              {itself.isNew && (
                <i className="shell-itself-new">
                  <span className="mx-quiet">a new version</span>
                </i>
              )}
            </button>
          ) : (
            NAME
          )}
          {tabs && (
            <button
              type="button"
              className="shell-fold"
              aria-expanded={!folded}
              aria-label={folded ? "Keep the bar open" : "Fold the bar"}
              title={folded ? "Keep the bar open" : "Fold the bar"}
              onClick={fold}
            >
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="m15 6-6 6 6 6"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          )}
        </div>
        {tabs && (
          <nav className="shell-bar" aria-label="MY.UX" inert={shut}>
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                className="shell-tab"
                data-place={tab.id}
                aria-current={tab.current ? "page" : undefined}
                {...opens(tab.id, tab.menu)}
                onClick={(e) => {
                  quiet(e.currentTarget);
                  onOpened(null);
                  tab.open();
                }}
              >
                <span className="shell-tab-icon" aria-hidden="true">
                  {tab.icon ?? <span className="shell-tab-letter">{tab.name.slice(0, 1)}</span>}
                </span>
                <span className="shell-word">{tab.name}</span>
                {tab.count}
              </button>
            ))}
          </nav>
        )}
        <div className="shell-ends" inert={shut}>
          <div className="shell-clock">
            <b>{`${pad(now.getHours())}:${pad(now.getMinutes())}`}</b>
            <small>
              {now.toLocaleDateString(undefined, {
                weekday: "short",
                day: "numeric",
                month: "short",
              })}
            </small>
          </div>
          {ends.map((end) => (
            <button
              key={end.id}
              type="button"
              className={`shell-end${end.id === HOME ? " home" : ""}`}
              {...opens(end.id, end.menu)}
              onClick={press(end.id)}
            >
              <span className="shell-end-icon" aria-hidden="true">
                {end.icon}
              </span>
              <span className="shell-word">{end.name}</span>
              {end.mark}
            </button>
          ))}
        </div>
      </div>
      {you ? (
        <button
          type="button"
          className="shell-you"
          aria-label="Your picture"
          data-unfolds=""
          {...opens(YOU, you.menu)}
          {...ring}
          onClick={press(YOU)}
        >
          <span>{picture}</span>
        </button>
      ) : (
        <div className="shell-you" {...ring}>
          <span>{picture}</span>
        </div>
      )}
      {shown && shownId && (
        <div
          className="shell-pour"
          data-wide={shown.wide === "whole" ? WHOLE : shown.wide ? WIDE : WIDTH}
          tabIndex={-1}
          inert={!openId}
          onPointerDown={() => openId && onOpened({ id: openId, held: true })}
        >
          <div
            key={`${shownId}/${shown.label}`}
            className={`shell-pour-in ${shownId}`}
            role="dialog"
            aria-label={shown.label}
          >
            {shown.content}
          </div>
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
