import { useMemo } from "react";
import { useLogs } from "./library";
import { infoOf, parseLog } from "./read";

/** The log's series, title, state: from its text, and from the shelf what only its folder tells. */
export function useInfo(path: string, text: string) {
  const library = useLogs();
  return useMemo(() => {
    const onShelf = library?.logs.find((l) => l.path === path);
    const info = infoOf({ path, kind: "note" }, parseLog(text), []);
    return { ...info, finished: info.stated ? info.finished : (onShelf?.finished ?? false) };
  }, [library, path, text]);
}
