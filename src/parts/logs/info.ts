import { useMemo } from "react";
import { useLogs } from "./library";
import { finishedNow, infoOf, parseLog } from "./read";

/** The log's series, title, state: from its text, and from its series' summaries whether it is finished — null until they were looked at. */
export function useInfo(path: string, text: string) {
  const library = useLogs();
  const info = useMemo(() => infoOf({ path, kind: "note" }, parseLog(text), []), [path, text]);
  return { ...info, finished: finishedNow(info, library?.summaries) };
}
