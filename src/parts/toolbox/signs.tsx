// THE TOOLBOX'S SIGNS, line drawings of 24 by 24: what a thing is, beside its name.

const SIGNS = {
  skill: "M6 4.5h10a2 2 0 0 1 2 2v13H8a2 2 0 0 1-2-2zM6 17.5a2 2 0 0 1 2-2h10M9.5 8.5h5M9.5 11.5h3",
  box: "M12 3.5l8 4.2v8.6l-8 4.2-8-4.2V7.7zM4.2 7.8L12 12l7.8-4.2M12 12v8.3",
  connector: "M9 3.5v5M15 3.5v5M6.5 8.5h11v3a5.5 5.5 0 0 1-11 0zM12 17v3.5",
  file: "M7 3.5h7l4 4v13H7zM14 3.5v4h4",
  folder: "M3.5 7.5a2 2 0 0 1 2-2h3.7l2 2.2h7.3a2 2 0 0 1 2 2v7.3a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z",
  run: "M13 3.5L5.5 13.5h5.5l-1 7 8-10.5h-5.5z",
  helper: "M12 11.5a3.7 3.7 0 1 0 0-7.4 3.7 3.7 0 0 0 0 7.4zM5 19.5a7 7 0 0 1 14 0",
  eye: "M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6zM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
  pen: "M5 19l1-4L16 5l3 3L9 18z",
  program: "M4 5.5h16v13H4zM7.5 9.5l2.5 2.5-2.5 2.5M12.5 14.5h4",
  back: "M19 12H5M11 6l-6 6 6 6",
  find: "M11 17a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM15.5 15.5L20 20",
  pin: "M9 4h6l-1 6 3 3H7l3-3zM12 13v7",
  ok: "M5 12.5l4.5 4.5L19 7.5",
  paper: "M6 4.5h12v15H6zM9 9h6M9 12.5h6M9 16h3",
  go: "M5 12h14M13 6l6 6-6 6",
  lock: "M7 11h10v8.5H7zM9 11V8a3 3 0 0 1 6 0v3",
  rules: "M5 6.5h14M5 12h14M5 17.5h9",
  again: "M19.5 12a7.5 7.5 0 1 1-2.3-5.4M19.5 3.8v4.4h-4.4",
};
export type SignOf = keyof typeof SIGNS;

export function Sign({ of, size = 18 }: { of: SignOf; size?: number }) {
  return (
    <svg
      className="toolbox-svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      aria-hidden="true"
    >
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
