import { useCallback, useEffect, useRef, useState } from "react";
import type { Here } from "../../../shared/update";
import type { Asked } from "../menus/NameMenu";
import { myux } from "../myux";

// MY.UX ITSELF: its version, and a newer one once it was asked for. After an update it says by itself
// what became of it: `onTold`, once, however many windows are opened after it.

export function useUpdate(onTold: () => void) {
  const [here, setHere] = useState<Here | null>(null);
  const [asked, setAsked] = useState<Asked>(null);
  const told = useRef(onTold);
  told.current = onTold;
  useEffect(() => {
    void myux.update.here().then((now) => {
      setHere(now);
      if (now.told && now.first) told.current();
    });
  }, []);
  const look = useCallback(async () => {
    setAsked("looking");
    setAsked(
      await myux.update.look().catch((error) => {
        console.error(error);
        return null;
      }),
    );
  }, []);
  return { here, asked, look, isNew: Boolean(asked && typeof asked === "object" && asked.isNew) };
}
