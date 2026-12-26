import { Button, type Held } from "@myux/kit";

/** What holds a commit or a push back: where something looks like a key, and the two ways on. */
export function HeldBack({
  held,
  said,
  out,
  through,
}: {
  held: Held;
  /** What it means here. */
  said: string;
  /** The way without it. */
  out: { words: string; go: () => void };
  /** The way on, for one who has looked. */
  through: { words: string; go: () => void };
}) {
  const more = held.count - held.finds.length;
  return (
    <div className="github-held" role="alert">
      <b>This looks like a key or a password.</b>
      <ul className="github-into">
        {held.finds.map((f, i) => (
          <li key={i} title={f.path}>
            {f.path}
            {f.line !== null && `, line ${f.line.toLocaleString()}`}: {f.what}{" "}
            {f.shown && <code>{f.shown}</code>}
          </li>
        ))}
        {more > 0 && <li>and {more.toLocaleString()} more</li>}
      </ul>
      <p>{said}</p>
      <div className="github-do">
        <Button main onClick={out.go}>
          {out.words}
        </Button>
        <Button onClick={through.go}>{through.words}</Button>
      </div>
    </div>
  );
}
