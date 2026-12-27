import { LOOK_LAID, tokensNow, varsOf } from "@myux/kit";
import { useEffect, useMemo, useState } from "react";
import type { Mode } from "./editor/Editor";
import { type Page, SIZES } from "./editor/Toolbar";

// HOW THE DESK IS SHOWN on this computer, and kept here: a note live or as its source, the size of its
// words, its page, the sides folded, what is always read open or closed.

/** How a note is shown, kept on this computer: live or source, its size, its page, the sides folded. */
const MODE_KEY = "myux.desk.mode";
const SIZE_KEY = "myux.desk.size";
const PAGE_KEY = "myux.desk.page";
const FOLD_KEY = "myux.desk.folded";
const ALWAYS_KEY = "myux.desk.always";

function kept<T>(key: string, otherwise: T, ok: (v: unknown) => boolean): T {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? "null") as unknown;
    return ok(v) ? (v as T) : otherwise;
  } catch {
    return otherwise;
  }
}
const keep = (key: string, value: unknown) => localStorage.setItem(key, JSON.stringify(value));

export function useShownAs() {
  const [mode, setMode] = useState<Mode>(() =>
    localStorage.getItem(MODE_KEY) === "source" ? "source" : "live",
  );
  function pickMode(next: Mode) {
    setMode(next);
    localStorage.setItem(MODE_KEY, next);
  }
  const [folded, setFolded] = useState(() =>
    kept(FOLD_KEY, { left: false, right: false }, (v) => typeof v === "object" && v !== null),
  );
  const fold = (side: "left" | "right", to?: boolean) =>
    setFolded((f) => {
      const next = { ...f, [side]: to ?? !f[side] };
      keep(FOLD_KEY, next);
      return next;
    });
  const [size, setSizeState] = useState(() =>
    kept(
      SIZE_KEY,
      SIZES.first,
      (v) => typeof v === "number" && v >= SIZES.least && v <= SIZES.most,
    ),
  );
  const [page, setPageState] = useState<Page>(() =>
    kept<Page>(PAGE_KEY, "window", (v) => v === "window" || v === "paper" || v === "night"),
  );
  const setSize = (to: number) => {
    setSizeState(to);
    keep(SIZE_KEY, to);
  };
  const setPage = (to: Page) => {
    setPageState(to);
    keep(PAGE_KEY, to);
  };
  const [alwaysShown, setAlwaysShown] = useState(() =>
    kept(ALWAYS_KEY, true, (v) => typeof v === "boolean"),
  );
  const showAlways = (to: boolean) => {
    setAlwaysShown(to);
    keep(ALWAYS_KEY, to);
  };

  // a page shown as paper or night takes the look's own light or dark, and follows it when it changes
  const [laid, setLaid] = useState(0);
  useEffect(() => {
    const again = () => setLaid((n) => n + 1);
    window.addEventListener(LOOK_LAID, again);
    return () => window.removeEventListener(LOOK_LAID, again);
  }, []);
  // the three pages as swatches: the look's own light and dark, and the window's, half of each
  const swatches = useMemo(() => {
    void laid;
    const light = tokensNow("light").card;
    const dark = tokensNow("dark").card;
    return {
      window: `linear-gradient(90deg, ${light} 50%, ${dark} 50%)`,
      paper: light,
      night: dark,
    } satisfies Record<Page, string>;
  }, [laid]);
  const pageStyle = useMemo(
    () => (page === "window" ? undefined : varsOf(tokensNow(page === "paper" ? "light" : "dark"))),
    [page, laid],
  );

  return {
    mode,
    pickMode,
    size,
    setSize,
    page,
    setPage,
    pageStyle,
    swatches,
    folded,
    fold,
    alwaysShown,
    showAlways,
  };
}
