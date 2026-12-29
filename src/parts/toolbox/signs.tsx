// THE TOOLBOX'S SIGNS, line drawings of 24 by 24: what a thing is, beside its name.

const SIGNS = {
  skill: "M6 4.5h10a2 2 0 0 1 2 2v13H8a2 2 0 0 1-2-2zM6 17.5a2 2 0 0 1 2-2h10M9.5 8.5h5M9.5 11.5h3",
  box: "M12 3.5l8 4.2v8.6l-8 4.2-8-4.2V7.7zM4.2 7.8L12 12l7.8-4.2M12 12v8.3",
  plug: "M9 3.5v5M15 3.5v5M6.5 8.5h11v3a5.5 5.5 0 0 1-11 0zM12 17v3.5",
  file: "M7 3.5h7l4 4v13H7zM14 3.5v4h4",
  run: "M8 5.5l10 6.5-10 6.5z",
  program: "M4 5.5h16v13H4zM7.5 9.5l2.5 2.5-2.5 2.5M12.5 14.5h4",
  go: "M5 12h14M13 6l6 6-6 6",
  lock: "M7 11h10v8.5H7zM9 11V8a3 3 0 0 1 6 0v3",
  rules: "M5 6.5h14M5 12h14M5 17.5h9",
  again: "M19.5 12a7.5 7.5 0 1 1-2.3-5.4M19.5 3.8v4.4h-4.4",
};
export type SignOf = keyof typeof SIGNS;

export function Sign({ of, size = 18 }: { of: SignOf; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" aria-hidden="true">
      <path
        d={SIGNS[of]}
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
