import type { PartAi } from "@myux/kit";
import { useCallback, useEffect, useMemo, useState } from "react";
import { type AiChoice, type AiId, type AiState, modelFor, USES } from "../../../shared/ai";
import { myux } from "../myux";

// THE PERSON'S OWN AIs: the keys on this computer, the model each use asks, and what a part may ask of them.

export function useKeys(chosen: AiChoice | undefined, setUp: () => void) {
  // The keys on this computer, read again after each use: what the AI said of one stands in the menu.
  const [keys, setKeys] = useState<AiState | null>(null);
  const readKeys = useCallback(() => void myux.ai.state().then(setKeys, () => undefined), []);
  useEffect(readKeys, [readKeys]);
  const partAi = useMemo<PartAi>(
    () => ({
      correct: async (text) => {
        const r = await myux.ai.correct(text);
        readKeys();
        return r;
      },
      describe: async (repository, files) => {
        const r = await myux.ai.describe(repository, files);
        readKeys();
        return r;
      },
      release: async (repository) => {
        const r = await myux.ai.release(repository);
        readKeys();
        return r;
      },
      opens: async (sentence) => {
        const r = await myux.ai.opens(sentence);
        readKeys();
        return r;
      },
      setUp,
    }),
    [readKeys, setUp],
  );
  const models = useMemo(() => {
    const keyed = Object.keys(keys?.keys ?? {}) as AiId[];
    return Object.fromEntries(USES.map((u) => [u.id, modelFor(chosen?.[u.id], keyed)]));
  }, [keys, chosen]);

  return { keys, setKeys, partAi, models };
}
