import { Button, Heading, PICTURE_REFUSED } from "@myux/kit";
import { useEffect, useRef, useState } from "react";
import { MARK } from "../bar/TopBar";
import { myux } from "../myux";

// YOUR PICTURE, at the bar's beginning: chosen from the computer, or one chosen before, or MY.UX's
// own mark. It is kept in the home's `look/profile/`, and travels with it.

/** How many of those kept are shown. */
const MOST = 8;

export function YouMenu({
  chosen,
  onChoose,
}: {
  /** Home-relative; null, MY.UX's own mark. */
  chosen: string | null;
  /** Answers with why it was refused, in words. */
  onChoose: (picture: string | null) => Promise<string | null>;
}) {
  const [kept, setKept] = useState<{ path: string; url: string }[]>([]);
  const [no, setNo] = useState<string | null>(null);
  /** Every one there was at the last look: they are read again only for one that is new. */
  const known = useRef<string[] | null>(null);
  useEffect(() => {
    if (known.current && (chosen === null || known.current.includes(chosen))) return;
    let gone = false;
    void (async () => {
      const all = await myux.look.profiles();
      if (!all.ok) return;
      const read = await Promise.all(
        all.value.slice(0, MOST).map(async (path) => {
          const r = await myux.look.picture(path);
          return r.ok ? [{ path, url: r.value }] : [];
        }),
      );
      if (gone) return;
      known.current = all.value;
      setKept(read.flat());
    })();
    return () => {
      gone = true;
    };
  }, [chosen]);

  async function choose(picture: string | null) {
    setNo(null);
    setNo(await onChoose(picture));
  }
  async function chooseNew() {
    setNo(null);
    const r = await myux.look.chooseProfile();
    if (!r.ok) setNo(PICTURE_REFUSED[r.reason]);
    else if (r.value) await choose(r.value);
  }

  const one = (path: string | null, name: string, url?: string) => (
    <label key={path ?? ""} className="shell-you-one" title={name}>
      <input
        type="radio"
        name="picture"
        className="mx-quiet"
        aria-label={name}
        checked={chosen === path}
        onChange={() => void choose(path)}
      />
      {url ? <img src={url} alt="" /> : MARK}
    </label>
  );
  return (
    <>
      <Heading action={<Button onClick={() => void chooseNew()}>Choose a picture…</Button>}>
        Your picture
      </Heading>
      <div className="shell-you-kept" role="radiogroup" aria-label="Your picture">
        {one(null, "MY.UX's mark")}
        {kept.map(({ path, url }) => one(path, path.split("/").pop() ?? path, url))}
      </div>
      {no && (
        <p className="shell-menu-no" role="status">
          {no}
        </p>
      )}
    </>
  );
}
