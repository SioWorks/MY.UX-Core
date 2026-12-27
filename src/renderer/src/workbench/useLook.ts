import { applyLook, hueOfPicture, type Look, onSystemMode } from "@myux/kit";
import {
  type Dispatch,
  type SetStateAction,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import type { Choices } from "../../../shared/bridge";
import type { Pictured } from "../menus/LookMenu";
import { myux } from "../myux";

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
        !gone && setPictured({ path: picturePath, url: r.value, hue: hueOfPicture(image) });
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
  const chooseYou = useCallback(
    async (picture: string | null) => {
      setChoices((c) => (c ? { ...c, profile: picture } : c));
      const r = await myux.choices.setProfile(picture);
      if (r.ok) setChoices((c) => (c ? { ...c, profile: r.value.profile } : c));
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

  // Each choice builds on the one before it, even before that one is saved; only the last answer stands.
  const lookNow = useRef<Look | null>(null);
  lookNow.current ??= look ?? null;
  const asked = useRef(0);
  const chooseLook = useCallback(
    async (change: Partial<Look>) => {
      if (!lookNow.current) return;
      const next = { ...lookNow.current, ...change };
      lookNow.current = next;
      const mine = ++asked.current;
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
      const r = await myux.choices.setLook(next);
      if (r.ok && mine === asked.current) setChoices(r.value);
    },
    [setChoices],
  );

  return { pictured, chooseLook, you, chooseYou };
}
