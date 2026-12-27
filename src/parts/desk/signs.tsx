// The Desk's small signs, 24 by 24, drawn in the colour of what they stand in.

const line = {
  stroke: "currentColor",
  strokeWidth: 1.9,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};
/** Folds a side away, or brings it back. */
export const toward = (side: "left" | "right") => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d={side === "left" ? "m15 6-6 6 6 6" : "m9 6 6 6-6 6"} {...line} />
  </svg>
);
export const LOOKING = (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="11" cy="11" r="6.5" {...line} />
    <path d="m20 20-4.2-4.2" {...line} />
  </svg>
);
export const NOTE_SIGN = (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M7 3h7l4 4v14H7z" {...line} />
    <path d="M14 3v4h4M12.5 11v6M9.5 14h6" {...line} />
  </svg>
);
export const MORE_SIGN = (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <circle cx="6" cy="12" r="1.7" />
    <circle cx="12" cy="12" r="1.7" />
    <circle cx="18" cy="12" r="1.7" />
  </svg>
);
export const FOLDER_SIGN = (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" {...line} />
    <path d="M12 10.5v5M9.5 13h5" {...line} />
  </svg>
);

/** Two points toward a line, or away from it. */
export const CLOSE_SIGN = (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="m8 4 4 4 4-4M8 20l4-4 4 4M5 12h14" {...line} />
  </svg>
);
export const OPEN_SIGN = (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="m8 8 4-4 4 4M8 16l4 4 4-4M5 12h14" {...line} />
  </svg>
);
