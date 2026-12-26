import { type ReactNode, useEffect, useRef } from "react";

// A DROPDOWN of the top bar: a capsule, and the menu that grows out of it. A press outside it, or
// Esc, closes it. The look and the API share it.

export function Dropdown({
  icon,
  name,
  mark,
  label,
  wide,
  open,
  onOpen,
  children,
}: {
  icon: ReactNode;
  name: string;
  /** A small sign after the name. */
  mark?: ReactNode;
  /** The menu's name, for a screen reader. */
  label: string;
  wide?: boolean;
  open: boolean;
  onOpen: (open: boolean) => void;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) onOpen(false);
    };
    const keys = (e: KeyboardEvent) => e.key === "Escape" && onOpen(false);
    window.addEventListener("mousedown", away);
    window.addEventListener("keydown", keys);
    return () => {
      window.removeEventListener("mousedown", away);
      window.removeEventListener("keydown", keys);
    };
  }, [open, onOpen]);

  return (
    <div className="shell-drop" ref={box}>
      <button
        type="button"
        className="shell-cap shell-drop-button"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => onOpen(!open)}
      >
        {icon}
        {name}
        {mark}
        <svg className="shell-chevron" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="m6 9 6 6 6-6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </button>
      {open && (
        <div className={`shell-drop-menu${wide ? " wide" : ""}`} role="dialog" aria-label={label}>
          {children}
        </div>
      )}
    </div>
  );
}
