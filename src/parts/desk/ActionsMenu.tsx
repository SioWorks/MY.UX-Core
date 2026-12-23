import { type KeyboardEvent, useEffect, useRef } from "react";
import { createPortal } from "react-dom";

// THE ACTIONS of a note, a folder or a brain, where they were asked for: right-click, or its ⋯.

export function ActionsMenu<A extends string>({
  of,
  at,
  items,
  close,
  act,
}: {
  /** The name of what they act on. */
  of: string;
  at: { x: number; y: number };
  items: { act: A; name: string }[];
  close: () => void;
  act: (what: A) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  // the first action has the keys once the menu opens, and only then
  useEffect(() => box.current?.querySelector("button")?.focus(), []);
  useEffect(() => {
    const away = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) close();
    };
    window.addEventListener("mousedown", away);
    return () => window.removeEventListener("mousedown", away);
  }, [close]);

  function keys(event: KeyboardEvent) {
    const buttons = [...(box.current?.querySelectorAll("button") ?? [])];
    const now = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === "Escape" || event.key === "Tab") {
      event.preventDefault();
      close();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      buttons[(now + step + buttons.length) % buttons.length]?.focus();
    }
  }

  // drawn at the page's top: a panel that moves in would otherwise carry it off the pointer
  return createPortal(
    <div
      ref={box}
      className="desk-menu"
      role="menu"
      aria-label={`Actions for ${of}`}
      style={{ left: at.x, top: at.y }}
      onKeyDown={keys}
      tabIndex={-1}
    >
      {items.map((item) => (
        <button
          key={item.act}
          type="button"
          role="menuitem"
          className="desk-menu-item"
          onClick={() => act(item.act)}
        >
          {item.name}
        </button>
      ))}
    </div>,
    document.body,
  );
}
