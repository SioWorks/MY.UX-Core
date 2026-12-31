import {
  applyLook,
  hueOfPicture,
  LOOK_LAID,
  type Look,
  onSystemMode,
  PICTURE_REFUSED,
  REFUSED,
} from "@myux/kit";
import {
  type Dispatch,
  type SetStateAction,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { flushSync } from "react-dom";
import type { Choices } from "../../../shared/bridge";
import type { Pictured } from "../menus/LookMenu";
import { myux } from "../myux";
import { newestOnly } from "./newestOnly";
import { cameFromDisk } from "./useChoices";

// THE LOOK, laid on the page and kept in the home: the palette, light or dark, the picture behind it
// all, and the person's own picture in the bar.

/** Where the pointer last pressed: a new look washes out from there. */
const pointer = { x: 0, y: 0 };
window.addEventListener(
  "pointerdown",
  (e) => Object.assign(pointer, { x: e.clientX, y: e.clientY }),
  {
    capture: true,
  },
);
const washes = () =>
  Boolean(document.startViewTransition) && !matchMedia("(prefers-reduced-motion: reduce)").matches;

const hearLaid = (hear: () => void) => {
  window.addEventListener(LOOK_LAID, hear);
  return () => window.removeEventListener(LOOK_LAID, hear);
};
/** Light or dark, as it is laid now, chosen by the person or by the computer. */
export const useLaidMode = () =>
  useSyncExternalStore(hearLaid, () => document.documentElement.dataset.mode);

export function useLook(
  choices: Choices | null,
  setChoices: Dispatch<SetStateAction<Choices | null>>,
) {
  // The look is laid on the page as it is chosen; left to the computer, it follows the computer.
  const look = choices?.look;

  // The picture behind, read from the home; Auto takes its colour from it.
  const [pictured, setPictured] = useState<Pictured | null>(null);
  const picturePath = look?.picture ?? null;
  useEffect(() => {
    if (!picturePath) {
      setPictured(null);
      return;
    }
    let gone = false;
    void myux.look.picture(picturePath).then((r) => {
      if (!r.ok || gone) return;
      const image = new Image();
      image.onload = () =>
        !gone &&
        setPictured({
          path: picturePath,
          url: r.value,
          behind: `url("${r.value}")`,
          hue: hueOfPicture(image),
        });
      image.src = r.value;
    });
    return () => {
      gone = true;
    };
  }, [picturePath]);

  // The person's own picture, read from the home the same way.
  const profile = choices?.profile ?? null;
  const [you, setYou] = useState<string | null>(null);
  useEffect(() => {
    if (!profile) {
      setYou(null);
      return;
    }
    let gone = false;
    void myux.look.picture(profile).then((r) => !gone && setYou(r.ok ? r.value : null));
    return () => {
      gone = true;
    };
  }, [profile]);
  /** Shown at once; refused, what is kept stands again. Answers with why it was refused, in words. */
  const chooseYou = useCallback(
    async (picture: string | null): Promise<string | null> => {
      setChoices((c) => (c ? { ...c, profile: picture } : c));
      const r = await myux.choices.setProfile(picture);
      const kept = r.ok ? r : await myux.choices.read();
      if (kept.ok) setChoices((c) => (c ? { ...c, profile: kept.value.profile } : c));
      return r.ok ? null : PICTURE_REFUSED[r.reason];
    },
    [setChoices],
  );

  const hue = pictured?.path === picturePath ? (pictured?.hue ?? null) : null;
  const hueRef = useRef(hue);
  hueRef.current = hue;
  useEffect(() => {
    if (!look) return;
    applyLook(look, hue);
    return look.mode === "system" ? onSystemMode(() => applyLook(look, hue)) : undefined;
  }, [look, hue]);

  // Each choice builds on the one before it, even before that one is saved. A slider asks at every
  // step: one look at a time is written, and then the newest there is.
  const lookNow = useRef<Look | null>(null);
  lookNow.current ??= look ?? null;
  // one chosen on another computer, that git brought: the next choice builds on that
  useEffect(() => {
    if (look && cameFromDisk.has(look)) lookNow.current = look;
  }, [look]);
  const [writing] = useState(() => newestOnly((next: Look) => myux.choices.setLook(next)));
  useEffect(() => {
    window.addEventListener("pagehide", writing.hurry);
    return () => window.removeEventListener("pagehide", writing.hurry);
  }, [writing]);
  /** Shown at once; refused, what is kept stands again. Answers with why it was refused, in words. */
  const chooseLook = useCallback(
    async (change: Partial<Look>): Promise<string | null> => {
      if (!lookNow.current) return null;
      const next = { ...lookNow.current, ...change };
      lookNow.current = next;
      const show = () => setChoices((c) => (c ? { ...c, look: next } : c));
      // a new colour, or light and dark, washes across the window from where it was chosen
      if (("palette" in change || "mode" in change) && washes()) {
        const root = document.documentElement;
        root.style.setProperty("--mx-x", `${pointer.x}px`);
        root.style.setProperty("--mx-y", `${pointer.y}px`);
        root.classList.add("mx-reveal");
        const wash = document.startViewTransition(() => {
          flushSync(show);
          applyLook(next, hueRef.current);
        });
        void wash.finished.finally(() => root.classList.remove("mx-reveal"));
      } else {
        show();
      }
      const r = await writing.ask(next);
      // overtaken: the newer one has the answer
      if (!r) return null;
      if (r.ok) {
        // while it waited an older one may have been read from the disk: the next builds on this
        lookNow.current = next;
        setChoices(r.value);
        return null;
      }
      const back = await myux.choices.read();
      if (back.ok && lookNow.current === next) {
        const kept = back.value.look;
        lookNow.current = kept;
        setChoices((c) => (c ? { ...c, look: kept } : c));
      }
      return REFUSED[r.reason];
    },
    [setChoices, writing],
  );
  /** Asks for a picture behind, and lays it; answers with why there is none, in words. */
  const choosePicture = useCallback(async (): Promise<string | null> => {
    const r = await myux.look.choosePicture();
    if (!r.ok) return PICTURE_REFUSED[r.reason];
    return r.value ? chooseLook({ picture: r.value }) : null;
  }, [chooseLook]);

  return { pictured, chooseLook, choosePicture, you, chooseYou };
}
