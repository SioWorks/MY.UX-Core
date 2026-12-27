import { Button, Heading, REFUSED } from "@myux/kit";
import { useEffect, useState } from "react";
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
  onChoose: (picture: string | null) => void;
}) {
  const [kept, setKept] = useState<{ path: string; url: string }[]>([]);
  const [no, setNo] = useState<string | null>(null);
  useEffect(() => {
    void chosen;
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
      if (!gone) setKept(read.flat());
    })();
    return () => {
      gone = true;
    };
  }, [chosen]);

  async function choose() {
    setNo(null);
    const r = await myux.look.chooseProfile();
    if (!r.ok) setNo(REFUSED[r.reason]);
    else if (r.value) onChoose(r.value);
  }

  const one = (path: string | null, name: string, url?: string) => (
    <label key={path ?? ""} className="shell-you-one" title={name}>
      <input
        type="radio"
        name="picture"
        className="mx-quiet"
        aria-label={name}
        checked={chosen === path}
        onChange={() => onChoose(path)}
      />
      {url ? <img src={url} alt="" /> : MARK}
    </label>
  );
  return (
    <>
      <Heading action={<Button onClick={() => void choose()}>Choose a picture…</Button>}>
        Your picture
      </Heading>
      <div className="shell-you-kept" role="radiogroup" aria-label="Your picture">
        {one(null, "MY.UX's mark")}
        {kept.map(({ path, url }) => one(path, path.split("/").pop() ?? path, url))}
      </div>
      {no && (
        <p className="shell-you-no" role="status">
          {no}
        </p>
      )}
    </>
  );
}
