import { useCallback, useEffect, useRef, useState } from "react";

/** Puts words on the clipboard, and says for a moment whether they are there: null, before and after. */
export function useCopied(): [copied: boolean | null, copy: (words: string) => void] {
  const [copied, setCopied] = useState<boolean | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = useCallback((words: string) => {
    const say = (done: boolean) => {
      setCopied(done);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(null), 1400);
    };
    void navigator.clipboard.writeText(words).then(
      () => say(true),
      () => say(false),
    );
  }, []);
  return [copied, copy];
}
