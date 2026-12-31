import {
  Button,
  Field,
  GITHUB_REFUSED,
  type GitHubRefusal,
  type Loose,
  Panel,
  Segments,
  usePart,
} from "@myux/kit";
import { type FormEvent, useEffect, useRef, useState } from "react";

const WHO = [
  { value: "private", name: "Private" },
  { value: "public", name: "Public" },
] as const;

/** A new repository on the person's GitHub: an empty one, or one for a folder that lies among the repositories already. */
export function New({
  who,
  onMade,
  onPut,
  onClose,
}: {
  /** Whose it will be. */
  who: string;
  onMade: () => void;
  /** Puts a folder on the page whose git leads to GitHub already. */
  onPut: (link: string) => Promise<GitHubRefusal | null>;
  onClose: () => void;
}) {
  const { github: asked } = usePart();
  const [name, setName] = useState("");
  const [words, setWords] = useState("");
  const [seen, setSeen] = useState<"private" | "public">("private");
  const [loose, setLoose] = useState<Loose[]>([]);
  const [folder, setFolder] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [no, setNo] = useState<GitHubRefusal | null>(null);
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    void asked?.loose().then((r) => here.current && r.ok && setLoose(r.value));
    return () => {
      here.current = false;
    };
  }, [asked]);
  if (!asked) return null;

  // a space becomes a stroke, as on GitHub: what will stand there is shown before it is made
  const will = name.trim().replace(/\s+/g, "-");
  const make = async () => {
    setBusy(true);
    setNo(null);
    const r = await asked.create({ name, words, isPublic: seen === "public", folder });
    // one that is fetched is seen coming, and this panel is gone by then
    if (!here.current) return;
    setBusy(false);
    if (r.ok) onMade();
    else setNo(r.reason);
  };
  const pick = async ({ name: its, link }: Loose) => {
    setNo(null);
    if (link) return setNo(await onPut(link));
    const next = folder === its ? null : its;
    setFolder(next);
    if (next && (!name.trim() || loose.some((l) => l.name === name))) setName(next);
  };
  return (
    <Panel as="div" className="github-add">
      <form
        className="github-new"
        aria-label="A new repository"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          if (will && !busy) void make();
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") onClose();
        }}
      >
        <Field
          autoFocus
          aria-label="Its name"
          placeholder="Its name"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setNo(null);
          }}
        />
        <Field
          aria-label="What it is, in a sentence"
          placeholder="What it is, in a sentence"
          value={words}
          onChange={(e) => setWords(e.target.value)}
        />
        <Segments label="Who can see it" options={WHO} value={seen} onChange={setSeen} />
        <Button main type="submit" disabled={busy || !will}>
          {busy ? "Making it" : "Make it"}
        </Button>
        <Button onClick={onClose}>Cancel</Button>
      </form>
      {loose.length > 0 && (
        <div className="github-loose">
          <span>For a folder that's already here</span>
          {loose.map((l) => (
            <Button
              key={l.name}
              aria-pressed={folder === l.name}
              title={l.link ? `Already ${l.link}. Adds it to the page` : `github/${l.name}`}
              onClick={() => void pick(l)}
            >
              {l.name}
            </Button>
          ))}
        </div>
      )}
      {will && !no && (
        <p>
          Goes to {who}/{will}.{" "}
          {seen === "private" ? "Only you can see it." : "Everybody can see it and copy it."}
          {folder && " Its files stay here until you commit and push them."}
        </p>
      )}
      {no && <p role="status">{GITHUB_REFUSED[no]}</p>}
    </Panel>
  );
}
