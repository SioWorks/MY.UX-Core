import {
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";

// THE MENU, where it was asked for: the actions of a note, a folder, a brain — right-click, or its
// ⋯ — and those of a text. Up and down go from one to the next; a row of choices — a file's colours
// — is one stop, and left and right go along it.

/** How near the menu comes to the window's edge. */
const EDGE = 8;

export type MenuItem<A extends string> = {
  act: A;
  name: string;
  /** Its sign, before the name. */
  icon?: ReactNode;
  /** What stands at its end: its keys, or who does it. */
  side?: string;
  disabled?: boolean;
};

export function Menu<A extends string>({
  of,
  at,
  items = [],
  close,
  act,
  children,
  quiet = false,
}: {
  /** The name of what they act on. */
  of: string;
  at: { x: number; y: number };
  items?: MenuItem<A>[];
  close: () => void;
  act?: (what: A) => void;
  /** Rows of choices, before the last action. */
  children?: ReactNode;
  /** The keys stay where they are, in the field the menu was asked for in: a name being typed is not left by asking. The menu hears them all the same. */
  quiet?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  // the first action has the keys once the menu opens, and only then; closed, what had them before
  // has them again, unless something else took them: a name to be typed, what was pressed beside it
  useEffect(() => {
    const menu = box.current;
    if (quiet || !menu) return;
    const had = document.activeElement;
    menu.querySelector("button")?.focus({ preventScroll: true });
    return () => {
      const now = document.activeElement;
      const isFree = !now || now === document.body || menu.contains(now);
      if (isFree && had instanceof HTMLElement && had.isConnected)
        had.focus({ preventScroll: true });
    };
  }, [quiet]);
  useEffect(() => {
    const menu = box.current;
    const away = (e: MouseEvent) => {
      if (!menu?.contains(e.target as Node)) close();
    };
    // a press in it is a press nowhere else: what it was asked for in stays open, and keeps the keys
    const inside = (e: MouseEvent) => {
      if (!quiet) return;
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener("mousedown", away);
    menu?.addEventListener("mousedown", inside);
    return () => {
      window.removeEventListener("mousedown", away);
      menu?.removeEventListener("mousedown", inside);
    };
  }, [close, quiet]);

  // quiet, it hears the keys before the field does; any other key goes on to the field, and the menu goes
  const [chosen, setChosen] = useState(-1);
  const chosenRef = useRef(chosen);
  chosenRef.current = chosen;
  useEffect(() => {
    if (!quiet) return;
    const hear = (e: globalThis.KeyboardEvent) => {
      const buttons = [...(box.current?.querySelectorAll("button") ?? [])];
      const can = buttons.map((b, i) => (b.disabled ? -1 : i)).filter((i) => i >= 0);
      const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (step) {
        const now = can.indexOf(chosenRef.current);
        const next = now < 0 ? (step > 0 ? 0 : can.length - 1) : now + step;
        setChosen(can[(next + can.length) % can.length] ?? -1);
      } else if (e.key === "Enter" && chosenRef.current >= 0) buttons[chosenRef.current]?.click();
      else {
        if (["Meta", "Control", "Alt", "Shift"].includes(e.key)) return;
        close();
        if (e.key !== "Escape") return;
      }
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener("keydown", hear, true);
    return () => window.removeEventListener("keydown", hear, true);
  }, [quiet, close]);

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

  const button = (item: MenuItem<A>, i: number) => (
    <button
      key={item.act}
      type="button"
      role="menuitem"
      className="mx-menu-item"
      disabled={item.disabled}
      data-chosen={(quiet && i === chosen) || undefined}
      onClick={() => act?.(item.act)}
    >
      {item.icon}
      {item.name}
      {item.side && <span className="mx-menu-side">{item.side}</span>}
    </button>
  );
  const last = children ? items.slice(-1) : [];

  // drawn at the page's top: a panel that moves in would otherwise carry it off the pointer
  return createPortal(
    <div
      ref={box}
      className="mx-menu"
      role="menu"
      aria-label={`Actions for ${of}`}
      style={place}
      onKeyDown={quiet ? undefined : keys}
      onContextMenu={(e) => e.preventDefault()}
      tabIndex={-1}
    >
      {items.slice(0, items.length - last.length).map(button)}
      {children && <div className={items.length ? "mx-menu-rows" : undefined}>{children}</div>}
      {last.map((item) => button(item, items.length - 1))}
    </div>,
    document.body,
  );
}
