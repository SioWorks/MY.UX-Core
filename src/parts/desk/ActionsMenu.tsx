import {
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";

// THE ACTIONS of a note, a folder or a brain, where they were asked for: right-click, or its ⋯.
// Up and down go from one to the next; a row of choices — a file's colours — is one stop, and
// left and right go along it.

/** How near the menu comes to the window's edge. */
const EDGE = 8;

export function ActionsMenu<A extends string>({
  of,
  at,
  items = [],
  close,
  act,
  children,
}: {
  /** The name of what they act on. */
  of: string;
  at: { x: number; y: number };
  items?: { act: A; name: string }[];
  close: () => void;
  act?: (what: A) => void;
  /** Rows of choices, before the last action. */
  children?: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  // the first action has the keys once the menu opens, and only then
  useEffect(() => box.current?.querySelector("button")?.focus({ preventScroll: true }), []);
  useEffect(() => {
    const away = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) close();
    };
    window.addEventListener("mousedown", away);
    return () => window.removeEventListener("mousedown", away);
  }, [close]);

  // asked for near the window's edge, it opens as far inside as it needs
  const [place, setPlace] = useState({ left: at.x, top: at.y });
  useLayoutEffect(() => {
    const menu = box.current;
    if (!menu) return;
    const inside = (from: number, size: number, room: number) =>
      Math.max(EDGE, Math.min(from, room - size - EDGE));
    setPlace({
      left: inside(at.x, menu.offsetWidth, window.innerWidth),
      top: inside(at.y, menu.offsetHeight, window.innerHeight),
    });
  }, [at.x, at.y]);

  function keys(event: KeyboardEvent) {
    const buttons = [...(box.current?.querySelectorAll("button") ?? [])];
    const now = document.activeElement as HTMLButtonElement;
    const rowOf = (b: Element) => b.closest('[role="group"]');
    if (event.key === "Escape" || event.key === "Tab") {
      event.preventDefault();
      close();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      // one stop for each action, and one for each row: at what is chosen in it
      const stops = buttons.filter((b) => {
        const row = rowOf(b);
        return (
          !row || b === (row.querySelector('[aria-checked="true"]') ?? row.querySelector("button"))
        );
      });
      const row = rowOf(now);
      const from = stops.findIndex((b) => b === now || (row !== null && rowOf(b) === row));
      const step = event.key === "ArrowDown" ? 1 : -1;
      stops[(from + step + stops.length) % stops.length]?.focus();
    } else if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      const along = buttons.filter((b) => rowOf(b) !== null && rowOf(b) === rowOf(now));
      if (!along.length) return;
      event.preventDefault();
      const step = event.key === "ArrowRight" ? 1 : -1;
      along[(along.indexOf(now) + step + along.length) % along.length]?.focus();
    }
  }

  const button = (item: { act: A; name: string }) => (
    <button
      key={item.act}
      type="button"
      role="menuitem"
      className="desk-menu-item"
      onClick={() => act?.(item.act)}
    >
      {item.name}
    </button>
  );
  const last = children ? items.slice(-1) : [];

  // drawn at the page's top: a panel that moves in would otherwise carry it off the pointer
  return createPortal(
    <div
      ref={box}
      className="desk-menu"
      role="menu"
      aria-label={`Actions for ${of}`}
      style={place}
      onKeyDown={keys}
      onContextMenu={(e) => e.preventDefault()}
      tabIndex={-1}
    >
      {items.slice(0, items.length - last.length).map(button)}
      {children && <div className={items.length ? "desk-menu-rows" : undefined}>{children}</div>}
      {last.map(button)}
    </div>,
    document.body,
  );
}
